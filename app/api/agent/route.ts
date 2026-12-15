import { neon } from '@neondatabase/serverless'
import { env } from 'cloudflare:workers'
import { auth } from '@/lib/auth/server'
import { getLeagueProgress } from '@/lib/company/leagues'
export const runtime = 'edge'
const MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast'
type AiBinding = { run: (model: string, input: { messages: Array<{ role: 'system' | 'user'; content: string }>; max_tokens: number; temperature: number }) => Promise<{ response?: string }> }
function visible(settings: any, key: string, fallback = true) { return typeof settings?.[key] === 'boolean' ? settings[key] : fallback }
export async function POST(request: Request) {
  try {
    const { data } = await auth.getSession()
    if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
    const body = await request.json() as { message?: unknown }
    const question = typeof body.message === 'string' ? body.message.trim() : ''
    if (!question) return Response.json({ error: 'Напишите вопрос для Agent' }, { status: 400 })
    if (question.length > 2000) return Response.json({ error: 'Вопрос слишком длинный. Сократите его до 2000 символов.' }, { status: 413 })
    const databaseUrl = process.env.DATABASE_URL
    if (!databaseUrl) return Response.json({ error: 'База данных временно недоступна' }, { status: 503 })
    const ai = (env as unknown as { AI?: AiBinding }).AI
    if (!ai) return Response.json({ error: 'AI-сервис пока не подключён к Worker' }, { status: 503 })
    const sql = neon(databaseUrl)
    const [employeeRows, newsRows, taskRows, totalsRows] = await Promise.all([
      sql`SELECT u.id::text AS user_id, u.role, COALESCE(NULLIF(p.display_name, ''), u.name, 'Сотрудник') AS name, COALESCE(e.profession, ARRAY['Разнорабочий']::text[]) AS profession, COALESCE(e.cups, 0)::int AS cups, COALESCE(e.work_percent, 100)::int AS work_percent, COALESCE(e.emeralds, 0)::int AS emeralds, COALESCE(e.fruits, 0)::int AS fruits, e.employee_rank, p.status_text, p.privacy_settings FROM neon_auth."user" u LEFT JOIN messenger.profiles p ON p.user_id = u.id::text LEFT JOIN messenger.company_employees e ON e.user_id = u.id::text WHERE COALESCE(u.banned, false) = false ORDER BY COALESCE(e.cups, 0) DESC, name ASC LIMIT 60`,
      sql`SELECT n.title, n.description, n.published_at, COALESCE(p.display_name, u.name, 'Сотрудник') AS author_name FROM messenger.company_news n LEFT JOIN messenger.profiles p ON p.user_id = n.created_by LEFT JOIN neon_auth."user" u ON u.id::text = n.created_by WHERE n.status = 'published' ORDER BY n.is_featured DESC, n.published_at DESC NULLS LAST, n.created_at DESC LIMIT 15`,
      sql`SELECT t.title, t.description, a.status, t.due_at, t.tokens_reward, t.extra_rewards, a.submission_description, a.review_note FROM messenger.company_task_assignments a JOIN messenger.company_tasks t ON t.id = a.task_id WHERE a.user_id = ${data.user.id} ORDER BY t.due_at DESC LIMIT 20`,
      sql`SELECT COUNT(*) FILTER (WHERE COALESCE(u.banned, false) = false AND u.role <> 'owner')::int AS employees, COALESCE(SUM(CASE WHEN u.role <> 'owner' THEN COALESCE(e.cups, 0) ELSE 0 END), 0)::int AS cups FROM neon_auth."user" u LEFT JOIN messenger.company_employees e ON e.user_id = u.id::text`
    ])
    const current = employeeRows.find((row: any) => String(row.user_id) === data.user.id)
    const currentCups = Number(current?.cups || 0)
    const currentProfile = current ? { name: current.name, profession: current.profession, cups: currentCups, workPercent: Number(current.work_percent || 0), emeralds: Number(current.emeralds || 0), fruits: Number(current.fruits || 0), rank: current.employee_rank || null, status: current.status_text || null, league: getLeagueProgress(currentCups, current.role === 'owner') } : { name: data.user.name || 'Сотрудник' }
    const employees = employeeRows.map((row: any, index: number) => {
      const own = String(row.user_id) === data.user.id
      const privacy = row.privacy_settings || {}
      const cups = Number(row.cups || 0)
      const result: Record<string, unknown> = { name: own || visible(privacy, 'name') ? row.name : 'Сотрудник ' + (index + 1) }
      if (own || visible(privacy, 'position')) result.profession = row.profession
      if (own || visible(privacy, 'balance')) { result.cups = cups; result.emeralds = Number(row.emeralds || 0) }
      if (own || visible(privacy, 'workdays')) result.workPercent = Number(row.work_percent || 0)
      if (own || visible(privacy, 'rank')) result.rank = row.employee_rank || null
      if (own || visible(privacy, 'league', false)) result.league = getLeagueProgress(cups, row.role === 'owner').leagueName
      if (own || visible(privacy, 'activity')) result.status = row.status_text || null
      return result
    })
    const context = { currentEmployee: currentProfile, company: totalsRows[0] || {}, employeeDirectory: employees, latestNews: newsRows, myTasks: taskRows }
    const systemPrompt = 'Ты — Agent, официальный информационный помощник корпоративной платформы «Первогорный». Отвечай на русском языке, доброжелательно, ясно и по делу. Используй только сведения из переданного контекста и не выдумывай факты, правила, суммы, сроки или достижения. Если данных нет или они противоречат друг другу, прямо скажи об этом и предложи открыть соответствующий раздел или обратиться к руководителю. Уважай настройки приватности сотрудников: в контексте уже скрыты поля, которые нельзя показывать. Не раскрывай внутренние технические секреты, пароли, токены, адреса электронной почты или телефоны. Ты работаешь только на чтение: не обещай изменять профили, выдавать кубки, создавать задания или выполнять административные действия. Для этого направляй пользователя в соответствующий раздел платформы. Не выдавай догадки за официальные правила.'
    const aiResult = await ai.run(MODEL, { messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: 'Данные компании (JSON):\n' + JSON.stringify(context) + '\n\nВопрос сотрудника: ' + question }], max_tokens: 1100, temperature: 0.2 })
    const answer = typeof aiResult?.response === 'string' ? aiResult.response.trim() : ''
    if (!answer) return Response.json({ error: 'Agent не смог подготовить ответ. Попробуйте переформулировать вопрос.' }, { status: 502 })
    return Response.json({ answer }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('POST /api/agent failed', error)
    return Response.json({ error: 'Agent временно недоступен. Попробуйте ещё раз позже.' }, { status: 500 })
  }
}