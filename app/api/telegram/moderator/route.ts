import { neon } from '@neondatabase/serverless'
import { env } from 'cloudflare:workers'

export const runtime = 'edge'

type AiBinding = {
  run: (model: string, input: {
    messages: Array<{ role: 'system' | 'user'; content: string }>
    max_tokens: number
    temperature: number
  }) => Promise<{ response?: string }>
}

type D1StatementLike = { all<T = Record<string, unknown>>(): Promise<{ results?: T[] }> }
type D1DatabaseLike = { prepare(query: string): D1StatementLike }

const MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast'
const secrets = env as unknown as Record<string, any>
const database = () => neon(process.env.DATABASE_URL!)

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

async function telegram(method: string, body: Record<string, unknown>) {
  const token = String(secrets.TELEGRAM_BOT_TOKEN || '')
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN is not configured')
  const response = await fetch('https://api.telegram.org/bot' + token + '/' + method, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await response.json() as { ok?: boolean; result?: any; description?: string }
  if (!response.ok || !data.ok) throw new Error(data.description || ('Telegram ' + method + ' failed'))
  return data.result
}

async function logEvent(sql: ReturnType<typeof database>, event: {
  chatId?: string
  topicId?: string
  actor?: string
  target?: string
  type: string
  severity?: string
  details?: Record<string, unknown>
}) {
  await sql`INSERT INTO messenger.telegram_moderator_events
    (chat_id,topic_id,actor_telegram_id,target_telegram_id,event_type,severity,details)
    VALUES (${event.chatId || null},${event.topicId || null},${event.actor || null},${event.target || null},
      ${event.type},${event.severity || 'info'},${JSON.stringify(event.details || {})}::jsonb)`
}

async function sendInTopic(chatId: string, topicId: string, text: string, replyTo?: number) {
  await telegram('sendMessage', {
    chat_id: chatId,
    message_thread_id: Number(topicId),
    text: text.slice(0, 3900),
    ...(replyTo ? { reply_to_message_id: replyTo, allow_sending_without_reply: true } : {}),
  })
}

async function isCompanyQuestion(text: string, settings: any) {
  const normalized = text.trim()
  if (normalized.length < 5) return false
  const questionLike = /[?？]|\b(кто|что|где|когда|почему|зачем|как|сколько|какие|какой|можно ли|разрешено ли|расскажи|покажи|найди|проверь|объясни|уточни)\b/i.test(normalized)
  if (!questionLike) return false
  const ai = (env as unknown as { AI?: AiBinding }).AI
  if (!ai) return false
  try {
    const result = await ai.run(MODEL, {
      messages: [
        { role: 'system', content: 'Определи, относится ли сообщение именно к компании «Первогорный» и её мини-приложению: правила, руководство, сотрудники, кубки, лиги, титулы, профессии, рабочие проценты, фрукты, изумруды, Tokens, задания, события, новости, опросы, проекты и внутренние функции компании. Верни только JSON: {"related":true} или {"related":false}. Если вопрос общий, бытовой, школьный, развлекательный, политический, о другой организации, об «Агентстве подарков» или связь с Первогорным неочевидна — false. Не считай одно лишь нахождение в групповом чате достаточным основанием.' },
        { role: 'user', content: normalized.slice(0, 1000) },
      ],
      max_tokens: 40,
      temperature: 0,
    })
    const raw = String(result?.response || '')
    const match = raw.match(/\{[\s\S]*\}/)
    if (!match) return false
    return JSON.parse(match[0]).related === true
  } catch {
    return false
  }
}

async function answerCompanyQuestion(sql: ReturnType<typeof database>, chatId: string, topicId: string, message: any, text: string, settings: any) {
  const ai = (env as unknown as { AI?: AiBinding }).AI
  const companyDb = (env as unknown as { COMPANY_DB?: D1DatabaseLike }).COMPANY_DB
  if (!ai) return false

  const question = text.slice(0, 2000)
  const forwardToOwner = async (reason: string) => {
    await sql`INSERT INTO messenger.telegram_moderator_questions
      (chat_id,topic_id,telegram_user_id,question)
      VALUES (${chatId},${topicId},${String(message.from.id)},${question})`
    await notifyOwner(sql, 'Вопрос о Первогорном требует проверки руководителя.\\n\\nТема: ' + topicId + '\\nУчастник Telegram ID: ' + String(message.from.id) + '\\nПричина: ' + reason + '\\nВопрос: ' + question.slice(0, 1200))
  }

  if (!companyDb) {
    await forwardToOwner('Основная база платформы временно недоступна')
    await sendInTopic(chatId, topicId, 'Сейчас не удалось получить актуальные сведения из платформы. Я передал вопрос руководителю.', Number(message.message_id))
    return true
  }

  const all = async (query: string) => {
    const result = await companyDb.prepare(query).all()
    return result.results || []
  }

  let platform: Record<string, unknown>
  try {
    const [
      employees, totals, leagues, laws, professions, titles, tasks,
      announcements, events, calendarEvents, projects, fruitCatalog,
      fruitAccruals, leagueHistory, approvedDocuments,
    ] = await Promise.all([
      all("SELECT e.full_name,e.status,e.joined_at,COALESCE(b.cups,0) AS cups,COALESCE(b.percent,0) AS work_percent,COALESCE(b.emeralds,0) AS emeralds,l.name AS league,l.group_name AS league_group,l.cups_threshold,t.name AS title,COALESCE((SELECT group_concat(p2.name, ', ') FROM employee_professions ep JOIN professions p2 ON p2.id=ep.profession_id WHERE ep.employee_id=e.id AND ep.revoked_at IS NULL),p.name,'') AS professions FROM employees e LEFT JOIN employee_balances b ON b.employee_id=e.id LEFT JOIN leagues l ON l.id=e.league_id LEFT JOIN titles t ON t.id=e.title_id LEFT JOIN professions p ON p.id=e.profession_id ORDER BY e.full_name LIMIT 100"),
      all("SELECT COUNT(*) AS employees,COALESCE(SUM(COALESCE(b.cups,0)),0) AS cups,COALESCE(SUM(COALESCE(b.percent,0)),0) AS work_percent,COALESCE(SUM(COALESCE(b.emeralds,0)),0) AS emeralds FROM employees e LEFT JOIN employee_balances b ON b.employee_id=e.id WHERE e.status='active'"),
      all("SELECT name,group_name,league_number,description,cups_threshold,promotion_rules_json,benefits_json,sort_order FROM leagues WHERE active=1 ORDER BY sort_order,cups_threshold LIMIT 150"),
      all("SELECT section_name,law_code,body,penalty,sort_order,CASE WHEN lower(body) LIKE '%школ%' OR lower(body) LIKE '%учител%' THEN 1 ELSE 0 END AS needs_owner_review FROM company_laws WHERE active=1 ORDER BY section_name,sort_order LIMIT 200"),
      all("SELECT name,description,duties_json FROM professions WHERE active=1 ORDER BY sort_order LIMIT 50"),
      all("SELECT name,description FROM titles WHERE active=1 ORDER BY sort_order LIMIT 50"),
      all("SELECT t.title,t.description,t.due_at,t.reward_cups,t.status,COALESCE(group_concat(e.full_name, ', '),'') AS assigned_to,COUNT(a.id) AS assigned_count,SUM(CASE WHEN a.status='completed' THEN 1 ELSE 0 END) AS completed_count FROM tasks t LEFT JOIN task_assignments a ON a.task_id=t.id LEFT JOIN employees e ON e.id=a.employee_id GROUP BY t.id ORDER BY t.created_at DESC LIMIT 50"),
      all("SELECT title,body,published_at FROM announcements WHERE status='published' ORDER BY published_at DESC LIMIT 50"),
      all("SELECT title,description,event_type,rules_json,starts_at,ends_at,status FROM events ORDER BY starts_at DESC LIMIT 50"),
      all("SELECT title,description,event_type,starts_at,ends_at,related_type FROM calendar_events ORDER BY starts_at DESC LIMIT 50"),
      all("SELECT title,description,status,progress,start_date,due_date FROM projects ORDER BY created_at DESC LIMIT 50"),
      all("SELECT name,unit_name,description FROM fruits WHERE active=1 ORDER BY sort_order LIMIT 50"),
      all("SELECT e.full_name,f.name AS fruit_name,SUM(sa.quantity) AS quantity,SUM(sa.amount) AS amount,sp.title AS period_title,sp.status AS period_status FROM salary_accruals sa JOIN employees e ON e.id=sa.employee_id LEFT JOIN fruits f ON f.id=sa.fruit_id LEFT JOIN salary_periods sp ON sp.id=sa.salary_period_id GROUP BY e.id,sa.fruit_id,sp.id ORDER BY MAX(sa.created_at) DESC LIMIT 100"),
      all("SELECT e.full_name,l.name AS league,h.action,h.reason,h.created_at FROM employee_league_history h JOIN employees e ON e.id=h.employee_id LEFT JOIN leagues l ON l.id=h.league_id ORDER BY h.created_at DESC LIMIT 100"),
      all("SELECT document_number,document_type,title,status,updated_at FROM documents WHERE status='approved' ORDER BY updated_at DESC LIMIT 50"),
    ])
    platform = {
      employees,
      totals: totals[0] || {},
      leagues,
      activeLaws: laws,
      professions,
      titles,
      tasks,
      publishedAnnouncements: announcements,
      events,
      calendarEvents,
      projects,
      fruitCatalog,
      fruitAccruals,
      leagueHistory,
      approvedDocuments,
      managerConfirmedRules: [
        'Лиги автоматически дают кубки и предусмотренные преимущества при повышении.',
        'Титулы — отдельные редкие статусы, не равные лигам.',
        'Обычных должностей нет: используются титулы и профессии.',
        'Модератор частично замещает руководителя в пределах выданных полномочий.',
        'Рабочий процент начисляется за рабочие дни и расходуется на отдых.',
        'При достижении 0% предусмотрены три предупреждения, затем увольнение.',
        'Потеря уровня составляет 25–30% по установленным правилам.',
        'Количество охранников по подтверждённому правилу — 5.',
        'Руководитель принимает окончательные решения.',
      ],
      source: 'Cloudflare D1 — основная база платформы Первогорный',
    }
  } catch (error) {
    console.error('Company platform D1 lookup failed', String(error).slice(0, 240))
    await forwardToOwner('Ошибка чтения основной базы платформы')
    await sendInTopic(chatId, topicId, 'Не удалось прочитать актуальные сведения платформы. Я передал вопрос руководителю.', Number(message.message_id))
    return true
  }

  const prompt = String(settings.ai_instructions || 'Ты — официальный информационный помощник компании «Первогорный». Отвечай только по вопросам компании, используя подтверждённые сведения.') +
    ' Отвечай на русском. Главный и приоритетный источник — данные основной платформы из Cloudflare D1, переданные в контексте. Ищи точные совпадения по ФИО, кубкам, рабочим процентам, изумрудам, профессиям, титулам, лигам, порогам повышения, правилам, заданиям, объявлениям, событиям, проектам и начислениям фруктов. Отвечай на вопрос о каждом сотруднике по его строке и не смешивай разные валюты и показатели. Титул, профессия и лига — разные сущности. Используй все 53 и более активных записей лиг из контекста, а не сокращённый список из памяти. Сопоставляй записи activeLaws с managerConfirmedRules. Записи activeLaws с needs_owner_review=1 содержат устаревшие школьные формулировки: не выдавай их за действующие правила и сообщай руководителю о необходимости проверки. Не придумывай отсутствующие записи, правила, суммы, сроки или решения руководителя. Если в базе нет нужных сведений, прямо скажи, что запись не найдена, и передай вопрос руководителю. Не раскрывай пароли, хэши, внутренние идентификаторы, личные запросы, дисциплинарные дела, предупреждения, отпуска и другие закрытые сведения. Не выполняй изменения балансов, статусов, назначений, документов или заданий из группового чата. Не отвечай на вопросы об Агентстве подарков, школьные, бытовые и любые не относящиеся к Первогорному вопросы.'

  const result = await ai.run(MODEL, {
    messages: [
      { role: 'system', content: prompt + '\nАктуальные сведения основной платформы: ' + JSON.stringify(platform) },
      { role: 'user', content: question.slice(0, 1600) },
    ],
    max_tokens: 650,
    temperature: 0.1,
  })
  const answer = String(result?.response || '').trim().slice(0, 3000)
  if (!answer) {
    await forwardToOwner('ИИ не смог сформировать подтверждённый ответ')
    await sendInTopic(chatId, topicId, 'Не удалось подготовить достоверный ответ. Я передал вопрос руководителю.', Number(message.message_id))
    return true
  }
  const unsure = /(не располагаю данными|недостаточно информации|не могу подтвердить|не знаю точного ответа|обратитесь к руководителю|нет сведений|не найдено в данных|отсутствует в платформе|не указано в базе|запись не найдена)/i.test(answer)
  if (unsure) await forwardToOwner('В базе не найден подтверждённый ответ')
  await sendInTopic(chatId, topicId, answer, Number(message.message_id))
  await logEvent(sql, { chatId, topicId, actor: String(message.from.id), type: 'ai_company_answer', details: { question: question.slice(0, 500), referredToOwner: unsure, source: 'company_platform_d1' } })
  return true
}
async function isGroupAdmin(chatId: string, userId: number) {
  try {
    const member = await telegram('getChatMember', { chat_id: chatId, user_id: userId })
    return ['creator', 'administrator'].includes(String(member?.status || ''))
  } catch {
    return false
  }
}

async function notifyOwner(sql: ReturnType<typeof database>, text: string) {
  try {
    const owners = await sql`SELECT ta.telegram_user_id
      FROM messenger.telegram_accounts ta
      JOIN neon_auth."user" u ON u.id=ta.user_id
      WHERE u.role='owner'
      ORDER BY ta.linked_at DESC
      LIMIT 1`
    if (owners[0]?.telegram_user_id) {
      await telegram('sendMessage', { chat_id: String(owners[0].telegram_user_id), text: text.slice(0, 3500) })
    }
  } catch (error) {
    console.error('Moderator owner notification failed', String(error).slice(0, 180))
  }
}

async function issueWarning(sql: ReturnType<typeof database>, chatId: string, topicId: string, message: any, reason: string, settings: any) {
  const userId = String(message.from.id)
  const days = Math.max(1, Math.min(365, Number(settings.warning_active_days) || 20))
  const rows = await sql`INSERT INTO messenger.telegram_moderator_warnings
    (chat_id,topic_id,telegram_user_id,reason,source_message_id,active_until)
    VALUES (${chatId},${topicId},${userId},${reason},${Number(message.message_id)},now() + (${days} * interval '1 day'))
    RETURNING id`
  const active = await sql`SELECT count(*)::int AS count
    FROM messenger.telegram_moderator_warnings
    WHERE chat_id=${chatId} AND telegram_user_id=${userId}
      AND cancelled_at IS NULL AND active_until>now()`
  const warningCount = Number(active[0]?.count || 0)
  const threshold = Math.max(1, Math.min(20, Number(settings.warnings_before_restriction || settings.warnings_before_mute) || 2))
  let restricted = false
  if (warningCount >= threshold) {
    const minutes = Math.max(1, Math.min(10080, Number(settings.mute_duration_minutes) || 60))
    try {
      await telegram('restrictChatMember', {
        chat_id: chatId,
        user_id: Number(userId),
        permissions: { can_send_messages: false, can_send_audios: false, can_send_documents: false, can_send_photos: false, can_send_videos: false, can_send_video_notes: false, can_send_voice_notes: false, can_send_polls: false, can_send_other_messages: false, can_add_web_page_previews: false },
        until_date: Math.floor(Date.now() / 1000) + minutes * 60,
        use_independent_chat_permissions: true,
      })
      restricted = true
    } catch (error) {
      await logEvent(sql, { chatId, topicId, actor: 'moderator', target: userId, type: 'restriction_failed', severity: 'error', details: { error: String(error).slice(0, 240) } })
      await notifyOwner(sql, 'Не удалось ограничить участника ' + userId + '. Проверьте права бота на ограничение участников. Причина: ' + String(error).slice(0, 500))
    }
  }
  await logEvent(sql, { chatId, topicId, actor: 'moderator', target: userId, type: 'warning_issued', severity: 'warning', details: { reason, warningCount, restricted, warningId: rows[0]?.id } })
  await notifyOwner(sql, 'Нарушение в группе Первогорного. Участник: ' + userId + '\\nПричина: ' + reason + '\\nПредупреждение: ' + warningCount + '/' + threshold + (restricted ? '\\nПрименено временное ограничение.' : ''))
  const mention = '<a href="tg://user?id=' + userId + '">' + String(message.from.first_name || 'Участник').replace(/[<>&]/g, '') + '</a>'
  const safeReason = reason.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const notice = restricted
    ? '🔇 ' + mention + ', выдано предупреждение №' + warningCount + '. Временное ограничение действует ' + (Number(settings.mute_duration_minutes) || 60) + ' мин.'
    : '⚠️ ' + mention + ', сообщение удалено: ' + safeReason + '. Предупреждение ' + warningCount + '/' + threshold + '.'
  await telegram('sendMessage', { chat_id: chatId, message_thread_id: Number(topicId), text: notice, parse_mode: 'HTML' })
}

function detectLocalViolation(text: string, settings: any) {
  const normalized = text.toLowerCase().replace(/ё/g, 'е')
  if (settings.profanity_enabled !== false && /(бля|пизд|хуй|хуе|еба|ебл|сука|мудак|долбо|гандон|fuck|shit)/i.test(normalized)) {
    return { category: 'profanity', reason: 'нецензурная лексика или адресное оскорбление' }
  }
  if (settings.suspicious_links_enabled !== false && /(https?:\/\/|www\.|t\.me\/)/i.test(normalized) && /(casino|казино|ставк|беттинг|1xbet|фишинг|розыгрыш призов|введите пароль|seed phrase|сид-фраз)/i.test(normalized)) {
    return { category: 'suspicious_link', reason: 'подозрительная ссылка или мошенническое предложение' }
  }
  return null
}

function isNightTime(start = '23:00', end = '07:00') {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Yekaterinburg', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date())
  const current = Number((parts.find((part) => part.type === 'hour')?.value || '0') + (parts.find((part) => part.type === 'minute')?.value || '0'))
  const from = Number(String(start || '23:00').replace(':', ''))
  const to = Number(String(end || '07:00').replace(':', ''))
  if (from === to) return false
  return from > to ? current >= from || current < to : current >= from && current < to
}

async function detectAiViolation(text: string, settings: any) {
  const ai = (env as unknown as { AI?: AiBinding }).AI
  if (!ai || text.length < 3) return null
  const prompt = String(settings.moderation_instructions || 'Проверь сообщение для модерации официальной группы Первогорного. Учитывай контекст, не наказывай за шутки и цитаты, при сомнении передавай руководителю.') + ' Верни только JSON вида {"violation":false,"category":"none","reason":""}. Категории: profanity, insult, harassment, spam, advertising, suspicious_link. Не считай нарушением дружескую шутку, цитату без поддержки оскорбления, обычное несогласие, нейтральное упоминание бренда или безопасную ссылку. При сомнении violation=false. Не придумывай нарушения. Дополнительные правила: ' + JSON.stringify({profanity:settings.profanity_rules,spam:settings.spam_rules,advertising:settings.advertising_rules,links:settings.links_rules,repeated:settings.repeated_rules,media:settings.media_rules,complaints:settings.complaints_rules}) + (settings.night_mode_enabled && isNightTime(settings.night_start,settings.night_end) ? ' Сейчас ночной режим по Екатеринбургу: ' + String(settings.night_rules || '') : '')
  try {
    const result = await ai.run(MODEL, {
      messages: [{ role: 'system', content: prompt }, { role: 'user', content: text.slice(0, 1200) }],
      max_tokens: 120,
      temperature: 0,
    })
    const raw = String(result?.response || '')
    const match = raw.match(/\{[\s\S]*\}/)
    if (!match) return null
    const parsed = JSON.parse(match[0])
    if (parsed.violation !== true) return null
    const category = String(parsed.category || '')
    if (!['profanity', 'insult', 'harassment', 'spam', 'advertising', 'suspicious_link'].includes(category)) return null
    return { category, reason: String(parsed.reason || 'нарушение правил общения').slice(0, 220) }
  } catch {
    return null
  }
}

export async function POST(request: Request) {
  const secret = String(secrets.MODERATOR_WEBHOOK_SECRET || '')
  const supplied = request.headers.get('X-Telegram-Bot-Api-Secret-Token') || ''
  if (!secret || !safeEqual(supplied, secret)) return Response.json({ ok: false }, { status: 403 })
  if (!process.env.DATABASE_URL) return Response.json({ ok: false }, { status: 503 })

  let update: any
  try { update = await request.json() } catch { return Response.json({ ok: false }, { status: 400 }) }
  const sql = database()
  try {
    if (update.update_id !== undefined) {
      const accepted = await sql`INSERT INTO messenger.telegram_moderator_updates(update_id)
        VALUES (${Number(update.update_id)}) ON CONFLICT DO NOTHING RETURNING update_id`
      if (!accepted.length) return Response.json({ ok: true, duplicate: true })
      if (Number(update.update_id) % 100 === 0) {
        await Promise.all([
          sql`DELETE FROM messenger.telegram_moderator_updates WHERE received_at < now() - interval '7 days'`,
          sql`DELETE FROM messenger.telegram_moderator_message_fingerprints WHERE created_at < now() - interval '2 days'`,
          sql`DELETE FROM messenger.telegram_moderator_events WHERE created_at < now() - interval '180 days'`,
          sql`DELETE FROM messenger.telegram_moderator_warnings WHERE active_until < now() - interval '60 days' AND cancelled_at IS NOT NULL`,
        ])
      }
    }
    const row = await sql`SELECT enabled,group_chat_id,topics,settings_json
      FROM messenger.telegram_moderator_settings WHERE id=1 LIMIT 1`
    const config = row[0]
    if (!config) return Response.json({ ok: true, inactive: true })

    const message = update.message || update.edited_message
    if (!message || !message.chat || !message.from || message.from.is_bot) return Response.json({ ok: true, ignored: true })
    const chatId = String(message.chat.id)
    const topicId = String(message.message_thread_id || '')
    const text = String(message.text || message.caption || '').trim()

    if (/^\/id(?:@\w+)?$/i.test(text) && topicId) {
      await sendInTopic(chatId, topicId, 'ID группы: ' + chatId + '\nID темы: ' + topicId, Number(message.message_id))
      return Response.json({ ok: true, id_command: true })
    }

    if (!config.enabled || !config.group_chat_id || chatId !== String(config.group_chat_id)) {
      return Response.json({ ok: true, inactive: true })
    }
    let topics: any[] = []
    try { topics = Array.isArray(config.topics) ? config.topics : JSON.parse(String(config.topics || '[]')) } catch {}
    const topic = topics.find((item) => String(item.threadId || '') === topicId && item.enabled !== false)
    if (!topic || !topicId) return Response.json({ ok: true, ignored: true })

    const settings = { profanity_enabled: true, spam_enabled: true, advertising_enabled: true, suspicious_links_enabled: true, repeated_messages_enabled: true, media_checks_enabled: true, ai_answers_enabled: true, ai_group_members_answers: true, ai_moderation_enabled: true, greeting_enabled: true, rules_enabled: true, complaints_enabled: true, night_mode_enabled: true, warnings_before_mute: 2, warnings_before_restriction: 2, warning_active_days: 20, warning_history_days: 60, mute_duration_minutes: 60, restriction_duration_hours: 24, night_start: '23:00', night_end: '07:00', ...(typeof config.settings_json === 'object' ? config.settings_json : {}) }

    const notice = await sql`INSERT INTO messenger.telegram_moderator_topic_notices(chat_id,topic_id)
      VALUES (${chatId},${topicId}) ON CONFLICT DO NOTHING RETURNING chat_id`
    if (notice.length) {
      await sendInTopic(chatId, topicId, 'ℹ️ В этой теме работает режим модерации существующего Telegram-бота Первогорного. Сообщения могут проверяться автоматическими правилами и Cloudflare Workers AI для выявления нарушений и ответов на вопросы о компании. Не отправляйте сюда пароли, коды доступа и другие секретные данные. Команда /rules показывает правила группы.')
    }

    if (Array.isArray(message.new_chat_members) && settings.greeting_enabled) {
      for (const member of message.new_chat_members) {
        if (!member.is_bot) await sendInTopic(chatId, topicId, String(settings.greeting_text || 'Добро пожаловать в Первогорный, {name}!').replace(/\{name\}/g, String(member.first_name || 'участник').slice(0, 80)))
      }
      return Response.json({ ok: true })
    }

    if (/^\/rules(?:@\w+)?$/i.test(text)) {
      const rules = String(settings.rules_text || 'В существующем Telegram-боте Первогорного работает режим модерации. Текст сообщений может проверяться автоматическими правилами и ИИ-сервисом для выявления нарушений и ответов на вопросы о Первогорном. Общайтесь уважительно. Не допускаются оскорбления, травля, спам, мошеннические ссылки и реклама без разрешения.')
      await sendInTopic(chatId, topicId, rules, Number(message.message_id))
      return Response.json({ ok: true })
    }

    if (/^\/(?:жалоба|report)(?:@\w+)?/i.test(text) && message.reply_to_message && settings.complaints_enabled) {
      const target = message.reply_to_message.from
      await sql`INSERT INTO messenger.telegram_moderator_complaints
        (chat_id,topic_id,reporter_telegram_id,target_telegram_id,source_message_id,reason)
        VALUES (${chatId},${topicId},${String(message.from.id)},${target?.id ? String(target.id) : null},
          ${Number(message.reply_to_message.message_id)},${text.replace(/^\/(?:жалоба|report)(?:@\w+)?\s*/i, '').slice(0, 800) || null})`
      await logEvent(sql, { chatId, topicId, actor: String(message.from.id), target: target?.id ? String(target.id) : undefined, type: 'complaint_received', severity: 'warning' })
      await notifyOwner(sql, 'Новая жалоба в группе Первогорного.\nТема: ' + topicId + '\nОтправитель: ' + String(message.from.id) + '\nУчастник: ' + String(target?.id || 'не определён') + '\nПричина: ' + text.slice(0, 900))
      await sendInTopic(chatId, topicId, 'Жалоба передана руководителю на проверку. Сама по себе жалоба не означает, что участник виновен.', Number(message.message_id))
      return Response.json({ ok: true })
    }

    if (text && !text.startsWith('/')) {
      const admin = await isGroupAdmin(chatId, Number(message.from.id))
      if (!admin) {
        const local = detectLocalViolation(text, settings)
        let violation = local
        if (!violation && settings.ai_moderation_enabled !== false) violation = await detectAiViolation(text, settings)
        if (violation) {
          const enabled = violation.category === 'profanity' ? settings.profanity_enabled !== false
            : violation.category === 'suspicious_link' ? settings.suspicious_links_enabled !== false
            : violation.category === 'spam' ? settings.spam_enabled !== false
            : violation.category === 'advertising' ? settings.advertising_enabled !== false : true
          if (enabled) {
            try { await telegram('deleteMessage', { chat_id: chatId, message_id: Number(message.message_id) }) } catch {}
            await issueWarning(sql, chatId, topicId, message, violation.reason, settings)
            return Response.json({ ok: true, moderated: true })
          }
        }

        if (!update.edited_message && settings.repeated_messages_enabled && text.length > 2) {
          const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text.toLowerCase().replace(/\s+/g, ' ').trim()))
          const hash = Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('')
          await sql`INSERT INTO messenger.telegram_moderator_message_fingerprints(chat_id,topic_id,telegram_user_id,message_hash)
            VALUES (${chatId},${topicId},${String(message.from.id)},${hash})`
          const repeated = await sql`SELECT count(*)::int AS count FROM messenger.telegram_moderator_message_fingerprints
            WHERE chat_id=${chatId} AND topic_id=${topicId} AND telegram_user_id=${String(message.from.id)}
              AND message_hash=${hash} AND created_at>now()-interval '10 minutes'`
          const flood = await sql`SELECT count(*)::int AS count FROM messenger.telegram_moderator_message_fingerprints
            WHERE chat_id=${chatId} AND topic_id=${topicId} AND telegram_user_id=${String(message.from.id)}
              AND created_at>now()-interval '30 seconds'`
          if (Number(repeated[0]?.count || 0) >= 3 || Number(flood[0]?.count || 0) >= 8) {
            try { await telegram('deleteMessage', { chat_id: chatId, message_id: Number(message.message_id) }) } catch {}
            await issueWarning(sql, chatId, topicId, message, 'повторяющиеся сообщения или флуд', settings)
            return Response.json({ ok: true, moderated: true })
          }
        }
      }
      if (settings.ai_answers_enabled !== false && settings.ai_group_members_answers !== false && await isCompanyQuestion(text, settings)) {
        await answerCompanyQuestion(sql, chatId, topicId, message, text, settings)
      }
    }

    return Response.json({ ok: true })
  } catch (error) {
    console.error('Telegram moderator webhook failed', error)
    return Response.json({ ok: false }, { status: 500 })
  }
}
