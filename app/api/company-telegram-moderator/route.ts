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
  const str = (key: string, fallback: string, max = 6000) => String(input[key] ?? fallback).slice(0, max)
  const choice = (key: string, fallback: string, allowed: string[]) => allowed.includes(String(input[key])) ? String(input[key]) : fallback
  const categories = input.friendly_reply_categories && typeof input.friendly_reply_categories === 'object' && !Array.isArray(input.friendly_reply_categories)
    ? input.friendly_reply_categories as Record<string, unknown> : {}
  return {
    profanity_enabled: bool('profanity_enabled', true),
    spam_enabled: bool('spam_enabled', true),
    advertising_enabled: bool('advertising_enabled', true),
    suspicious_links_enabled: bool('suspicious_links_enabled', true),
    repeated_messages_enabled: bool('repeated_messages_enabled', true),
    media_checks_enabled: bool('media_checks_enabled', true),
    ai_moderation_enabled: bool('ai_moderation_enabled', true),
    ai_answers_enabled: bool('ai_answers_enabled', true),
    ai_group_members_answers: bool('ai_group_members_answers', true),
    ai_group_owner_answers: bool('ai_group_owner_answers', true),
    ai_group_members_companion_mode: bool('ai_group_members_companion_mode', false),
    greeting_enabled: bool('greeting_enabled', true),
    rules_enabled: bool('rules_enabled', true),
    complaints_enabled: bool('complaints_enabled', true),
    night_mode_enabled: bool('night_mode_enabled', true),
    owner_suggestions: bool('owner_suggestions', true),
    warnings_before_mute: number('warnings_before_mute', 2, 1, 20),
    warnings_before_restriction: number('warnings_before_restriction', 2, 1, 20),
    warning_active_days: number('warning_active_days', 20, 1, 365),
    warning_history_days: number('warning_history_days', 60, 1, 730),
    mute_duration_minutes: number('mute_duration_minutes', 60, 1, 10080),
    restriction_duration_hours: number('restriction_duration_hours', 24, 1, 8760),
    answer_interval_seconds: number('answer_interval_seconds', 5, 5, 60),
    friendly_reply_interval_seconds: number('friendly_reply_interval_seconds', 30, 10, 600),
    night_start: /^([01]\\d|2[0-3]):[0-5]\\d$/.test(String(input.night_start || '')) ? String(input.night_start) : '23:00',
    night_end: /^([01]\\d|2[0-3]):[0-5]\\d$/.test(String(input.night_end || '')) ? String(input.night_end) : '07:00',
    global_tone: choice('global_tone', 'respectful', ['friendly','respectful','promotional','creative']),
    companion_tone: choice('companion_tone', 'friendly', ['friendly','respectful','promotional']),
    punishment_default: choice('punishment_default', 'warning', ['warning','mute','restriction']),
    punishment_profanity: choice('punishment_profanity', 'warning', ['warning','mute','restriction']),
    punishment_spam: choice('punishment_spam', 'warning', ['warning','mute','restriction']),
    punishment_advertising: choice('punishment_advertising', 'warning', ['warning','mute','restriction']),
    punishment_suspicious_links: choice('punishment_suspicious_links', 'warning', ['warning','mute','restriction']),
    punishment_repeated_messages: choice('punishment_repeated_messages', 'warning', ['warning','mute','restriction']),
    punishment_media: choice('punishment_media', 'warning', ['warning','mute','restriction']),
    warning_escalation_action: choice('warning_escalation_action', 'restriction', ['warning','mute','restriction']),
    friendly_reply_categories: Object.fromEntries(['compliments','gratitude','jokes','short_replies','emoji','photo_feedback'].map(k => [k, categories[k] !== false])),
    friendly_reply_custom_phrases: Array.isArray(input.friendly_reply_custom_phrases) ? [...new Set(input.friendly_reply_custom_phrases.map(x => String(x || '').trim().replace(/\\s+/g,' ').slice(0,80)).filter(Boolean))].slice(0,100) : [],
    rules_text: str('rules_text', 'Правила Первогорного: уважительное общение, без травли, оскорблений, спама, мошеннических ссылок и рекламы без разрешения. Решения руководства публикуются только официально.', 3000),
    greeting_text: str('greeting_text', 'Добро пожаловать в Первогорный, {name}! Рады видеть вас в нашей компании. Ознакомьтесь с правилами общения.', 3000),
    moderation_instructions: str('moderation_instructions', 'Вы — ИИ-модератор официальной группы Первогорного. Учитывайте контекст. Не наказывайте за дружеские шутки, цитаты и обычное несогласие. Жалоба не доказывает вину. При сомнении передавайте ситуацию руководителю. Не раскрывайте скрытое наблюдение.'),
    ai_instructions: str('ai_instructions', 'Вы — официальный ИИ-помощник компании Первогорный. Отвечайте только на вопросы о компании, её правилах, участниках, лигах, титулах, профессиях, мероприятиях и опубликованных новостях. Используйте только подтверждённые сведения и доступный контекст. Не придумывайте правила, решения руководства, даты и факты. Если ответа нет, честно сообщите об этом и передайте вопрос руководителю. Не отвечайте как помощник Агентства подарков.'),
    profanity_rules: str('profanity_rules', 'Проверяйте явную нецензурную лексику и адресные оскорбления. Не наказывайте за нейтральное цитирование.'),
    spam_rules: str('spam_rules', 'Считайте спамом массовые повторы и навязчивые сообщения, но не обычную активную беседу.'),
    advertising_rules: str('advertising_rules', 'Удаляйте явную рекламу без разрешения. Само упоминание другого проекта не является рекламой.'),
    links_rules: str('links_rules', 'Блокируйте фишинг, мошеннические и вредоносные ссылки. Обычные безопасные ссылки разрешены.'),
    repeated_rules: str('repeated_rules', 'Проверяйте одинаковые повторяющиеся сообщения, а не короткие ответы вроде «да» или «спасибо».'),
    media_rules: str('media_rules', 'Проверяйте только доступные Telegram данные. Если вложение нельзя проверить, уведомите руководителя и не назначайте автоматическое наказание.'),
    complaints_rules: str('complaints_rules', 'Жалоба — повод проверить ситуацию, а не доказательство вины. Фиксируйте контекст и не раскрывайте скрытое наблюдение.'),
    night_rules: str('night_rules', 'В ночные часы тщательнее проверяйте агрессивные сообщения и травлю, но не запрещайте спокойные разговоры.'),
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
