import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)

async function currentUser() {
  const { data } = await auth.getSession()
  return data?.user ?? null
}

async function canManage(userId: string) {
  const sql = db()
  const rows = await sql`SELECT role FROM neon_auth."user" WHERE id::text=${userId} LIMIT 1`
  return rows[0]?.role === 'owner' || rows[0]?.role === 'admin'
}

export async function GET() {
  const user = await currentUser()
  if (!user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  try {
    const sql = db()
    const rows = await sql`SELECT p.id::text, p.title, p.description, p.options, p.ends_at, p.created_at,
      COALESCE((SELECT json_agg(json_build_object('option_id',v.option_id,'votes',v.vote_count)) FROM
        (SELECT option_id,count(*)::int AS vote_count FROM messenger.company_poll_votes WHERE poll_id=p.id GROUP BY option_id) v),'[]'::json) AS results,
      (SELECT option_id FROM messenger.company_poll_votes WHERE poll_id=p.id AND user_id=${user.id} LIMIT 1) AS my_vote
      FROM messenger.company_polls p WHERE p.status='active' AND (p.ends_at IS NULL OR p.ends_at>now())
      ORDER BY p.created_at DESC LIMIT 1`
    return Response.json({ poll: rows[0] || null, canManage: await canManage(user.id) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('GET /api/company-polls failed', error)
    return Response.json({ error: 'Не удалось загрузить голосование' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const user = await currentUser()
  if (!user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  try {
    const body = await request.json() as { action?: string; title?: string; description?: string; options?: string[]; endsAt?: string; pollId?: string; optionId?: string }
    const sql = db()
    if (body.action === 'vote') {
      const pollId = String(body.pollId || '')
      const optionId = String(body.optionId || '')
      if (!/^[0-9a-f-]{36}$/i.test(pollId) || !/^[a-z0-9_-]{1,24}$/i.test(optionId)) {
        return Response.json({ error: 'Некорректный вариант ответа' }, { status: 400 })
      }
      const poll = await sql`SELECT options FROM messenger.company_polls WHERE id=${pollId}::uuid AND status='active' AND (ends_at IS NULL OR ends_at>now()) LIMIT 1`
      if (!poll.length || !(poll[0].options as Array<{id:string}>).some((item) => item.id === optionId)) {
        return Response.json({ error: 'Голосование уже завершено или вариант не найден' }, { status: 409 })
      }
      await sql`INSERT INTO messenger.company_poll_votes(poll_id,user_id,option_id) VALUES(${pollId}::uuid,${user.id},${optionId})
        ON CONFLICT(poll_id,user_id) DO UPDATE SET option_id=EXCLUDED.option_id,updated_at=now()`
      return Response.json({ ok: true })
    }

    if (body.action === 'create') {
      if (!await canManage(user.id)) return Response.json({ error: 'Создавать голосования может только руководство' }, { status: 403 })
      const title = String(body.title || '').trim().slice(0, 180)
      const description = String(body.description || '').trim().slice(0, 500)
      const labels = Array.isArray(body.options) ? body.options.map((x) => String(x).trim().slice(0, 80)).filter(Boolean) : []
      const unique = [...new Set(labels)]
      if (!title || unique.length < 2 || unique.length > 6) return Response.json({ error: 'Укажите вопрос и от 2 до 6 разных вариантов' }, { status: 400 })
      let endsAt: Date | null = null
      if (body.endsAt) {
        endsAt = new Date(body.endsAt)
        if (Number.isNaN(endsAt.getTime()) || endsAt.getTime() < Date.now() + 60_000 || endsAt.getTime() > Date.now() + 30 * 86400000) {
          return Response.json({ error: 'Дата завершения должна быть в пределах ближайших 30 дней' }, { status: 400 })
        }
      }
      const options = unique.map((label, index) => ({ id: `option_${index + 1}`, label }))
      await sql`UPDATE messenger.company_polls SET status='closed' WHERE status='active'`
      const rows = await sql`INSERT INTO messenger.company_polls(title,description,options,ends_at,created_by)
        VALUES(${title},${description},${JSON.stringify(options)}::jsonb,${endsAt?.toISOString() || null},${user.id})
        RETURNING id::text`
      return Response.json({ ok: true, id: rows[0].id }, { status: 201 })
    }
    return Response.json({ error: 'Неизвестное действие' }, { status: 400 })
  } catch (error) {
    console.error('POST /api/company-polls failed', error)
    return Response.json({ error: 'Не удалось сохранить голосование' }, { status: 500 })
  }
}
