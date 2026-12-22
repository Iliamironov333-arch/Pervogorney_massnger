import { neon } from '@neondatabase/serverless'
import { env } from 'cloudflare:workers'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const secrets = env as unknown as Record<string, any>
const database = () => neon(process.env.DATABASE_URL!)

async function ownerSession() {
  const { data } = await auth.getSession()
  if (!data?.user) return { user: null, sql: null, response: Response.json({ error: 'Необходима авторизация' }, { status: 401 }) }
  const sql = database()
  const rows = await sql`SELECT role FROM neon_auth."user" WHERE id=${data.user.id}::uuid LIMIT 1`
  if (rows[0]?.role !== 'owner') return { user: null, sql: null, response: Response.json({ error: 'Настройки доступны только руководителю компании' }, { status: 403 }) }
  return { user: data.user, sql, response: null }
}

async function telegram(method: string, body: Record<string, unknown>) {
  const token = String(secrets.TELEGRAM_BOT_TOKEN || '')
  if (!token) throw new Error('Используется токен уже подключённого Telegram-бота мессенджера.')
  const response = await fetch('https://api.telegram.org/bot' + token + '/' + method, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await response.json() as { ok?: boolean; result?: any; description?: string }
  if (!response.ok || !data.ok) throw new Error(data.description || ('Telegram ' + method + ' failed'))
  return data.result
}

function normalizeTopics(value: unknown) {
  const source = Array.isArray(value) ? value : []
  return Array.from({ length: 4 }, (_, index) => {
    const item = source[index] && typeof source[index] === 'object' ? source[index] as Record<string, unknown> : {}
    const threadId = String(item.threadId || '').trim()
    const name = String(item.name || ('Тема ' + (index + 1))).trim().slice(0, 48)
    return { name: name || ('Тема ' + (index + 1)), threadId: /^\d{1,20}$/.test(threadId) && Number(threadId) > 0 ? threadId : '', enabled: item.enabled !== false }
  })
}

function normalizeSettings(value: unknown) {
  const input = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  const bool = (key: string, fallback: boolean) => typeof input[key] === 'boolean' ? input[key] as boolean : fallback
  const number = (key: string, fallback: number, min: number, max: number) => {
    const n = Number(input[key])
    return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback
  }
  return {
    profanity_enabled: bool('profanity_enabled', true),
    spam_enabled: bool('spam_enabled', true),
    advertising_enabled: bool('advertising_enabled', true),
    suspicious_links_enabled: bool('suspicious_links_enabled', true),
    repeated_messages_enabled: bool('repeated_messages_enabled', true),
    ai_moderation_enabled: bool('ai_moderation_enabled', true),
    ai_answers_enabled: bool('ai_answers_enabled', true),
    greeting_enabled: bool('greeting_enabled', true),
    complaints_enabled: bool('complaints_enabled', true),
    night_mode_enabled: bool('night_mode_enabled', true),
    warnings_before_mute: number('warnings_before_mute', 2, 1, 20),
    warning_active_days: number('warning_active_days', 20, 1, 365),
    mute_duration_minutes: number('mute_duration_minutes', 60, 1, 10080),
    rules_text: String(input.rules_text || 'В существующем Telegram-боте Первогорного работает режим модерации. Текст сообщений может проверяться автоматическими правилами и ИИ-сервисом для выявления нарушений и ответов на вопросы о Первогорном. Общайтесь уважительно. Оскорбления, травля, спам, мошеннические ссылки и реклама без разрешения запрещены.').slice(0, 3000),
  }
}

export async function GET() {
  try {
    const access = await ownerSession()
    if (access.response) return access.response
    const sql = access.sql!
    const rows = await sql`SELECT enabled,group_chat_id,topics,settings_json,updated_at
      FROM messenger.telegram_moderator_settings WHERE id=1 LIMIT 1`
    const config = rows[0] || {}
    const [events, complaints, questions] = await Promise.all([
      sql`SELECT id,event_type,severity,actor_telegram_id,target_telegram_id,details,created_at
        FROM messenger.telegram_moderator_events ORDER BY created_at DESC LIMIT 20`,
      sql`SELECT id,topic_id,reporter_telegram_id,target_telegram_id,reason,status,created_at
        FROM messenger.telegram_moderator_complaints WHERE status='review' ORDER BY created_at DESC LIMIT 20`,
      sql`SELECT id,topic_id,telegram_user_id,question,created_at
        FROM messenger.telegram_moderator_questions WHERE status='open' ORDER BY created_at DESC LIMIT 20`,
    ])
    let topics: unknown = config.topics
    let settings: unknown = config.settings_json
    if (typeof topics === 'string') { try { topics = JSON.parse(topics) } catch { topics = [] } }
    if (typeof settings === 'string') { try { settings = JSON.parse(settings) } catch { settings = {} } }
    return Response.json({
      enabled: config.enabled === true,
      groupChatId: config.group_chat_id || '',
      topics: normalizeTopics(topics),
      settings: normalizeSettings(settings),
      updatedAt: config.updated_at || null,
      botConfigured: !!secrets.TELEGRAM_BOT_TOKEN,
      webhookSecretConfigured: !!secrets.MODERATOR_WEBHOOK_SECRET,
      events, complaints, questions,
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('GET Telegram moderator settings failed', error)
    return Response.json({ error: 'Не удалось загрузить настройки Telegram-модератора. Проверьте применение миграции 036.' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const access = await ownerSession()
    if (access.response) return access.response
    const sql = access.sql!
    const body = await request.json() as Record<string, any>

    if (body.action === 'checkBot') {
      const me = await telegram('getMe', {})
      return Response.json({ ok: true, username: me.username, name: me.first_name })
    }

    if (body.action === 'setWebhook') {
      const secret = String(secrets.MODERATOR_WEBHOOK_SECRET || '')
      if (secret.length < 24) return Response.json({ error: 'Добавьте MODERATOR_WEBHOOK_SECRET длиной не менее 24 символов в секреты Cloudflare.' }, { status: 400 })
      const url = new URL('/api/telegram/moderator', request.url).toString()
      const current = await telegram('getWebhookInfo', {})
      const currentUrl = String(current?.url || '')
      if (currentUrl && currentUrl !== url) {
        return Response.json({
          error: 'У этого Telegram-бота уже настроен другой webhook. Я не стал его перезаписывать, чтобы не сломать существующие функции бота.',
          currentWebhookConfigured: true,
        }, { status: 409 })
      }
      const result = await telegram('setWebhook', {
        url,
        secret_token: secret,
        drop_pending_updates: false,
        max_connections: 20,
      })
      return Response.json({ ok: result === true, webhookUrl: url })
    }

    if (body.action === 'complaint' && Number.isInteger(Number(body.id))) {
      const status = body.status === 'dismissed' ? 'dismissed' : 'resolved'
      await sql`UPDATE messenger.telegram_moderator_complaints
        SET status=${status},resolved_at=now(),resolved_by=${access.user!.id}
        WHERE id=${Number(body.id)} AND status='review'`
      return Response.json({ ok: true })
    }

    if (body.action === 'answerQuestion' && Number.isInteger(Number(body.id))) {
      const answer = String(body.answer || '').trim().slice(0, 2500)
      if (!answer) return Response.json({ error: 'Введите ответ.' }, { status: 400 })
      const rows = await sql`SELECT chat_id,topic_id FROM messenger.telegram_moderator_questions
        WHERE id=${Number(body.id)} AND status='open' LIMIT 1`
      if (!rows.length) return Response.json({ error: 'Вопрос уже закрыт или не найден.' }, { status: 404 })
      const token = String(secrets.TELEGRAM_BOT_TOKEN || '')
      if (!token) return Response.json({ error: 'Бот ещё не подключён.' }, { status: 503 })
      const response = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: rows[0].chat_id, message_thread_id: Number(rows[0].topic_id), text: 'Ответ руководителя: ' + answer }),
      })
      const sent = await response.json() as { ok?: boolean; description?: string }
      if (!sent.ok) throw new Error(sent.description || 'Не удалось отправить ответ в Telegram')
      await sql`UPDATE messenger.telegram_moderator_questions
        SET status='answered',answer=${answer},answered_at=now()
        WHERE id=${Number(body.id)}`
      return Response.json({ ok: true })
    }

    const groupChatId = String(body.groupChatId || '').trim()
    if (groupChatId && !/^-?\d{5,20}$/.test(groupChatId)) return Response.json({ error: 'ID Telegram-группы должен быть числом, обычно начинаться с -100.' }, { status: 400 })
    const topics = normalizeTopics(body.topics)
    const settings = normalizeSettings(body.settings)
    const enabled = body.enabled === true
    if (enabled && (!groupChatId || topics.some((topic) => !topic.threadId) || new Set(topics.map((topic) => topic.threadId)).size !== 4)) {
      return Response.json({ error: 'Чтобы включить бота, укажите ID группы и четыре разных ID тем.' }, { status: 400 })
    }
    await sql`INSERT INTO messenger.telegram_moderator_settings
      (id,enabled,group_chat_id,topics,settings_json,updated_by,updated_at)
      VALUES (1,${enabled},${groupChatId || null},${JSON.stringify(topics)}::jsonb,${JSON.stringify(settings)}::jsonb,${access.user!.id},now())
      ON CONFLICT (id) DO UPDATE SET enabled=excluded.enabled,group_chat_id=excluded.group_chat_id,
        topics=excluded.topics,settings_json=excluded.settings_json,updated_by=excluded.updated_by,updated_at=now()`
    return Response.json({ ok: true, enabled, topics })
  } catch (error) {
    console.error('POST Telegram moderator settings failed', error)
    return Response.json({ error: error instanceof Error ? error.message : 'Не удалось сохранить настройки.' }, { status: 500 })
  }
}
