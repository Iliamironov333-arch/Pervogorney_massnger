'use client'

import { useEffect, useState } from 'react'
import { Bot, CheckCircle2, CircleAlert, Loader2, MessageSquareWarning, Save, Send, ShieldCheck } from 'lucide-react'

type Topic = { name: string; threadId: string; enabled: boolean }
type ModeratorSettings = {
  profanity_enabled: boolean
  spam_enabled: boolean
  advertising_enabled: boolean
  suspicious_links_enabled: boolean
  repeated_messages_enabled: boolean
  ai_moderation_enabled: boolean
  ai_answers_enabled: boolean
  greeting_enabled: boolean
  complaints_enabled: boolean
  night_mode_enabled: boolean
  warnings_before_mute: number
  warning_active_days: number
  mute_duration_minutes: number
  rules_text: string
  greeting_text: string
  moderation_instructions: string
  ai_instructions: string
  profanity_rules: string
  spam_rules: string
  advertising_rules: string
  links_rules: string
  repeated_rules: string
  media_rules: string
  complaints_rules: string
  night_rules: string
  ai_group_members_answers: boolean
  ai_group_owner_answers: boolean
  ai_group_members_companion_mode: boolean
  rules_enabled: boolean
  media_checks_enabled: boolean
  owner_suggestions: boolean
  warnings_before_restriction: number
  warning_history_days: number
  restriction_duration_hours: number
  answer_interval_seconds: number
  friendly_reply_interval_seconds: number
  night_start: string
  night_end: string
  global_tone: string
  companion_tone: string
  punishment_default: string
  punishment_profanity: string
  punishment_spam: string
  punishment_advertising: string
  punishment_suspicious_links: string
  punishment_repeated_messages: string
  punishment_media: string
  warning_escalation_action: string
  friendly_reply_categories: Record<string, boolean>
  friendly_reply_custom_phrases: string[]
}
const defaultTopics: Topic[] = [1, 2, 3, 4].map((n) => ({ name: 'Тема ' + n, threadId: '', enabled: true }))
const defaultSettings: ModeratorSettings = {
  profanity_enabled: true, spam_enabled: true, advertising_enabled: true,
  suspicious_links_enabled: true, repeated_messages_enabled: true,
  ai_moderation_enabled: true, ai_answers_enabled: true, greeting_enabled: true,
  complaints_enabled: true, night_mode_enabled: true, warnings_before_mute: 2,
  warning_active_days: 20, mute_duration_minutes: 60,
  rules_text: 'В существующем Telegram-боте Первогорного работает режим модерации. Текст сообщений может проверяться автоматическими правилами и ИИ-сервисом для выявления нарушений и ответов на вопросы о Первогорном. Общайтесь уважительно. Оскорбления, травля, спам, мошеннические ссылки и реклама без разрешения запрещены.',
}
type EventItem = { id: number; event_type: string; severity: string; actor_telegram_id?: string; target_telegram_id?: string; created_at: string; details?: unknown }
type Complaint = { id: number; topic_id: string; reporter_telegram_id: string; target_telegram_id?: string; reason?: string; created_at: string }
type Question = { id: number; topic_id: string; telegram_user_id: string; question: string; created_at: string }

async function requestJson(url: string, init?: RequestInit) {
  const response = await fetch(url, { cache: 'no-store', ...init })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Не удалось выполнить запрос')
  return data
}

export function CompanyTelegramModeratorAdmin() {
  const [allowed, setAllowed] = useState(false)
  const [checked, setChecked] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const [groupChatId, setGroupChatId] = useState('')
  const [topics, setTopics] = useState<Topic[]>(defaultTopics)
  const [settings, setSettings] = useState<ModeratorSettings>(defaultSettings)
  const [events, setEvents] = useState<EventItem[]>([])
  const [complaints, setComplaints] = useState<Complaint[]>([])
  const [questions, setQuestions] = useState<Question[]>([])
  const [botConfigured, setBotConfigured] = useState(false)
  const [webhookSecretConfigured, setWebhookSecretConfigured] = useState(false)
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const [answers, setAnswers] = useState<Record<number, string>>({})

  async function load() {
    try {
      const data = await requestJson('/api/company-telegram-moderator')
      setAllowed(true)
      setEnabled(data.enabled === true)
      setGroupChatId(data.groupChatId || '')
      setTopics(Array.isArray(data.topics) && data.topics.length === 4 ? data.topics : defaultTopics)
      setSettings({ ...defaultSettings, ...(data.settings || {}) })
      setEvents(data.events || [])
      setComplaints(data.complaints || [])
      setQuestions(data.questions || [])
      setBotConfigured(data.botConfigured === true)
      setWebhookSecretConfigured(data.webhookSecretConfigured === true)
    } catch (error) {
      if (error instanceof Error && !/только руководителю|авторизац/i.test(error.message)) setNotice(error.message)
    } finally { setChecked(true) }
  }

  useEffect(() => { void load() }, [])

  function patchSettings(patch: Partial<ModeratorSettings>) {
    setSettings((current) => ({ ...current, ...patch }))
  }

  function patchTopic(index: number, patch: Partial<Topic>) {
    setTopics((current) => current.map((topic, i) => i === index ? { ...topic, ...patch } : topic))
  }

  async function save() {
    setBusy('save'); setNotice('')
    try {
      await requestJson('/api/company-telegram-moderator', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled, groupChatId, topics, settings }),
      })
      setNotice('Настройки сохранены.')
      await load()
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Не удалось сохранить настройки') }
    finally { setBusy('') }
  }

  async function runAction(action: 'checkBot' | 'setWebhook') {
    setBusy(action); setNotice('')
    try {
      const result = await requestJson('/api/company-telegram-moderator', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      setNotice(action === 'checkBot' ? 'Бот подключён: @' + result.username : 'Webhook модерации подключён к существующему боту.')
      await load()
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Не удалось выполнить действие') }
    finally { setBusy('') }
  }

  async function complaintAction(id: number, status: 'resolved' | 'dismissed') {
    try {
      await requestJson('/api/company-telegram-moderator', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'complaint', id, status }) })
      await load()
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Не удалось обновить жалобу') }
  }

  async function answerQuestion(id: number) {
    try {
      await requestJson('/api/company-telegram-moderator', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'answerQuestion', id, answer: answers[id] || '' }) })
      setAnswers((current) => ({ ...current, [id]: '' }))
      setNotice('Ответ отправлен в Telegram.')
      await load()
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Не удалось отправить ответ') }
  }

  if (!checked || !allowed) return null

  const toggleItems: Array<[keyof ModeratorSettings, string]> = [
    ['profanity_enabled', 'Нецензурная лексика и оскорбления'],
    ['spam_enabled', 'Спам и навязчивая реклама'],
    ['advertising_enabled', 'Реклама без разрешения'],
    ['suspicious_links_enabled', 'Подозрительные ссылки'],
    ['repeated_messages_enabled', 'Повторы и флуд'],
    ['ai_moderation_enabled', 'ИИ-проверка спорных сообщений'],
    ['ai_answers_enabled', 'Ответы ИИ на вопросы о компании'],
    ['greeting_enabled', 'Приветствие новых участников'],
    ['complaints_enabled', 'Приём жалоб'],
    ['night_mode_enabled', 'Ночной режим'],
    ['rules_enabled', 'Публикация правил новым участникам'],
    ['media_checks_enabled', 'Проверка изображений и вложений'],
    ['ai_group_members_answers', 'ИИ отвечает участникам о Первогорном'],
    ['ai_group_owner_answers', 'ИИ отвечает руководителю'],
    ['ai_group_members_companion_mode', 'Дружеский режим общения'],
    ['owner_suggestions', 'Предложения руководителю по итогам обсуждений'],
  ]

  return <section className="glass glass-sheen space-y-4 rounded-3xl border border-white/50 p-4 shadow-xl shadow-slate-900/10">
    <div className="flex items-center gap-3">
      <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Bot className="size-5" /></span>
      <div className="min-w-0 flex-1"><h3 className="font-bold">Telegram-модератор Первогорного</h3><p className="text-xs text-muted-foreground">Существующий Telegram-бот · четыре форумные темы</p></div>
      <span className={'rounded-full px-3 py-1 text-xs font-semibold ' + (enabled ? 'bg-emerald-500/10 text-emerald-600' : 'bg-foreground/5 text-muted-foreground')}>{enabled ? 'Включён' : 'Выключен'}</span>
    </div>

    <div className="rounded-2xl border border-border/70 bg-background/25 p-3 text-sm">
      <p className="font-semibold">Подключение существующего Telegram-бота</p>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">Используется уже существующий Telegram-бот, через который открывается Первогорный Mini App. Создавать второго бота и менять кнопку запуска Mini App не нужно. Для защиты входящих обновлений добавьте только MODERATOR_WEBHOOK_SECRET в Cloudflare Secrets.</p>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <span className={'flex items-center gap-1 rounded-full px-2.5 py-1 ' + (botConfigured ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-700')}><CircleAlert className="size-3.5" />Бот Mini App: {botConfigured ? 'подключён' : 'токен не настроен'}</span>
        <span className={'flex items-center gap-1 rounded-full px-2.5 py-1 ' + (webhookSecretConfigured ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-700')}>Секрет webhook: {webhookSecretConfigured ? 'добавлен' : 'не добавлен'}</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" disabled={!botConfigured || !!busy} onClick={() => void runAction('checkBot')} className="flex h-10 items-center justify-center gap-2 rounded-full border border-border text-xs font-semibold disabled:opacity-40">{busy === 'checkBot' ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}Проверить бота</button>
        <button type="button" disabled={!botConfigured || !webhookSecretConfigured || !!busy} onClick={() => void runAction('setWebhook')} className="flex h-10 items-center justify-center gap-2 rounded-full bg-primary text-xs font-semibold text-primary-foreground disabled:opacity-40">{busy === 'setWebhook' ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}Подключить webhook</button>
      </div>
    </div>

    <label className="block space-y-1.5"><span className="text-sm font-semibold">ID Telegram-группы</span><input value={groupChatId} onChange={(event) => setGroupChatId(event.target.value)} placeholder="-1001234567890" className="h-11 w-full rounded-xl border border-border bg-background/50 px-3 text-sm outline-none focus:border-primary" /></label>

    <div className="space-y-2">
      <div><h4 className="text-sm font-semibold">Четыре темы группы</h4><p className="text-xs text-muted-foreground">Для каждой темы укажите её ID из Telegram. Бот будет работать только в этих четырёх темах.</p></div>
      {topics.map((topic, index) => <div key={index} className="grid grid-cols-[minmax(0,1fr)_minmax(90px,0.8fr)] gap-2 rounded-xl border border-border/70 bg-background/25 p-2">
        <input value={topic.name} onChange={(event) => patchTopic(index, { name: event.target.value })} aria-label={'Название темы ' + (index + 1)} placeholder={'Название темы ' + (index + 1)} className="h-10 min-w-0 rounded-lg border border-border bg-background/60 px-3 text-sm outline-none focus:border-primary" />
        <input value={topic.threadId} onChange={(event) => patchTopic(index, { threadId: event.target.value.replace(/\D/g, '') })} aria-label={'ID темы ' + (index + 1)} placeholder="ID темы" inputMode="numeric" className="h-10 min-w-0 rounded-lg border border-border bg-background/60 px-3 text-sm outline-none focus:border-primary" />
      </div>)}
    </div>

    <div className="space-y-2">
      <h4 className="text-sm font-semibold">Функции модератора</h4>
      <div className="grid gap-2 sm:grid-cols-2">
        {toggleItems.map(([key, label]) => <label key={key} className="flex min-h-11 items-center gap-2 rounded-xl border border-border/60 bg-background/25 px-3 text-sm"><input type="checkbox" checked={Boolean(settings[key])} onChange={(event) => patchSettings({ [key]: event.target.checked } as Partial<ModeratorSettings>)} className="size-4 accent-primary" />{label}</label>)}
      </div>
    </div>

    <div className="grid grid-cols-3 gap-2">
      <label className="space-y-1 text-xs text-muted-foreground">Предупреждений до мута<input type="number" min={1} max={20} value={settings.warnings_before_mute} onChange={(event) => patchSettings({ warnings_before_mute: Number(event.target.value) })} className="h-10 w-full rounded-lg border border-border bg-background/50 px-2 text-sm text-foreground" /></label>
      <label className="space-y-1 text-xs text-muted-foreground">Действие, дней<input type="number" min={1} max={365} value={settings.warning_active_days} onChange={(event) => patchSettings({ warning_active_days: Number(event.target.value) })} className="h-10 w-full rounded-lg border border-border bg-background/50 px-2 text-sm text-foreground" /></label>
      <label className="space-y-1 text-xs text-muted-foreground">Мут, минут<input type="number" min={1} max={10080} value={settings.mute_duration_minutes} onChange={(event) => patchSettings({ mute_duration_minutes: Number(event.target.value) })} className="h-10 w-full rounded-lg border border-border bg-background/50 px-2 text-sm text-foreground" /></label>
    </div>

    <label className="block space-y-1.5"><span className="text-sm font-semibold">Правила группы</span><textarea rows={4} maxLength={3000} value={settings.rules_text} onChange={(event) => patchSettings({ rules_text: event.target.value })} className="w-full rounded-xl border border-border bg-background/50 p-3 text-sm outline-none focus:border-primary" /></label>
    <div className="space-y-3 border-t border-border/70 pt-4">
      <h4 className="font-semibold">Расширенные настройки — как в Агентстве подарков</h4>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="space-y-1 text-xs text-muted-foreground">Начало ночного режима<input type="time" value={settings.night_start} onChange={(e) => patchSettings({ night_start: e.target.value })} className="h-10 w-full rounded-lg border border-border bg-background/50 px-2 text-sm text-foreground" /></label>
        <label className="space-y-1 text-xs text-muted-foreground">Окончание ночного режима<input type="time" value={settings.night_end} onChange={(e) => patchSettings({ night_end: e.target.value })} className="h-10 w-full rounded-lg border border-border bg-background/50 px-2 text-sm text-foreground" /></label>
        <label className="space-y-1 text-xs text-muted-foreground">Предупреждений до ограничения<input type="number" min={1} max={20} value={settings.warnings_before_restriction} onChange={(e) => patchSettings({ warnings_before_restriction: Number(e.target.value) })} className="h-10 w-full rounded-lg border border-border bg-background/50 px-2 text-sm text-foreground" /></label>
        <label className="space-y-1 text-xs text-muted-foreground">Срок хранения истории, дней<input type="number" min={1} max={730} value={settings.warning_history_days} onChange={(e) => patchSettings({ warning_history_days: Number(e.target.value) })} className="h-10 w-full rounded-lg border border-border bg-background/50 px-2 text-sm text-foreground" /></label>
        <label className="space-y-1 text-xs text-muted-foreground">Длительность ограничения, часов<input type="number" min={1} max={8760} value={settings.restriction_duration_hours} onChange={(e) => patchSettings({ restriction_duration_hours: Number(e.target.value) })} className="h-10 w-full rounded-lg border border-border bg-background/50 px-2 text-sm text-foreground" /></label>
        <label className="space-y-1 text-xs text-muted-foreground">Интервал ответов ИИ, секунд<input type="number" min={5} max={60} value={settings.answer_interval_seconds} onChange={(e) => patchSettings({ answer_interval_seconds: Number(e.target.value) })} className="h-10 w-full rounded-lg border border-border bg-background/50 px-2 text-sm text-foreground" /></label>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {([
          ['punishment_default','Действие по умолчанию'],
          ['punishment_profanity','Нецензурная лексика'],
          ['punishment_spam','Спам'],
          ['punishment_advertising','Реклама'],
          ['punishment_suspicious_links','Подозрительные ссылки'],
          ['punishment_repeated_messages','Повторы'],
          ['punishment_media','Вложения'],
          ['warning_escalation_action','Действие после порога предупреждений'],
        ] as Array<[keyof ModeratorSettings,string]>).map(([key,label]) => <label key={key} className="space-y-1 text-xs text-muted-foreground">{label}<select value={String(settings[key])} onChange={(e) => patchSettings({ [key]: e.target.value } as Partial<ModeratorSettings>)} className="h-10 w-full rounded-lg border border-border bg-background/50 px-2 text-sm text-foreground"><option value="warning">Предупреждение</option><option value="mute">Мут</option><option value="restriction">Ограничение</option></select></label>)}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="space-y-1 text-xs text-muted-foreground">Общий стиль ответов ИИ<select value={settings.global_tone} onChange={(e) => patchSettings({ global_tone: e.target.value })} className="h-10 w-full rounded-lg border border-border bg-background/50 px-2 text-sm text-foreground"><option value="respectful">Официальный</option><option value="friendly">Дружелюбный</option><option value="creative">Креативный</option><option value="promotional">Информационный</option></select></label>
        <label className="space-y-1 text-xs text-muted-foreground">Стиль дружеского режима<select value={settings.companion_tone} onChange={(e) => patchSettings({ companion_tone: e.target.value })} className="h-10 w-full rounded-lg border border-border bg-background/50 px-2 text-sm text-foreground"><option value="friendly">Дружелюбный</option><option value="respectful">Официальный</option><option value="promotional">Информационный</option></select></label>
      </div>
      <div className="rounded-xl border border-border/70 bg-background/25 p-3">
        <p className="mb-2 text-sm font-semibold">Категории дружеских ответов</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {([['compliments','Комплименты'],['gratitude','Благодарность'],['jokes','Шутки'],['short_replies','Короткие ответы'],['emoji','Эмодзи'],['photo_feedback','Отзывы о фотографиях'] ] as Array<[string,string]>).map(([key,label]) => <label key={key} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.friendly_reply_categories[key] !== false} onChange={(e) => patchSettings({ friendly_reply_categories: { ...settings.friendly_reply_categories, [key]: e.target.checked } })} className="size-4 accent-primary" />{label}</label>)}
        </div>
        <label className="mt-3 block space-y-1 text-xs text-muted-foreground">Интервал дружеских ответов, секунд<input type="number" min={10} max={600} value={settings.friendly_reply_interval_seconds} onChange={(e) => patchSettings({ friendly_reply_interval_seconds: Number(e.target.value) })} className="h-10 w-full rounded-lg border border-border bg-background/50 px-2 text-sm text-foreground" /></label>
        <label className="mt-3 block space-y-1 text-xs text-muted-foreground">Свои фразы для дружеских ответов, каждая с новой строки<textarea rows={3} value={settings.friendly_reply_custom_phrases.join('\\n')} onChange={(e) => patchSettings({ friendly_reply_custom_phrases: e.target.value.split('\\n').map((x) => x.trim()).filter(Boolean).slice(0,100) })} className="w-full rounded-lg border border-border bg-background/50 p-2 text-sm text-foreground" /></label>
      </div>
      <div className="grid gap-2">
        <label className="space-y-1 text-sm font-semibold">Текст приветствия <textarea rows={2} value={settings.greeting_text} onChange={(e) => patchSettings({ greeting_text: e.target.value })} className="w-full rounded-xl border border-border bg-background/50 p-3 text-sm font-normal" /></label>
        <label className="space-y-1 text-sm font-semibold">Инструкция ИИ-модератора <textarea rows={4} value={settings.moderation_instructions} onChange={(e) => patchSettings({ moderation_instructions: e.target.value })} className="w-full rounded-xl border border-border bg-background/50 p-3 text-sm font-normal" /></label>
        <label className="space-y-1 text-sm font-semibold">Инструкция ИИ-помощника компании <textarea rows={4} value={settings.ai_instructions} onChange={(e) => patchSettings({ ai_instructions: e.target.value })} className="w-full rounded-xl border border-border bg-background/50 p-3 text-sm font-normal" /></label>
        {([
          ['profanity_rules','Правила проверки оскорблений'],
          ['spam_rules','Правила проверки спама'],
          ['advertising_rules','Правила проверки рекламы'],
          ['links_rules','Правила проверки ссылок'],
          ['repeated_rules','Правила проверки повторов'],
          ['media_rules','Правила проверки вложений'],
          ['complaints_rules','Правила обработки жалоб'],
          ['night_rules','Правила ночного режима'],
        ] as Array<[keyof ModeratorSettings,string]>).map(([key,label]) => <label key={key} className="space-y-1 text-sm font-semibold">{label}<textarea rows={2} value={String(settings[key])} onChange={(e) => patchSettings({ [key]: e.target.value } as Partial<ModeratorSettings>)} className="w-full rounded-xl border border-border bg-background/50 p-3 text-sm font-normal" /></label>)}
      </div>
      <p className="text-xs leading-5 text-muted-foreground">Ответы ИИ ограничены тематикой Первогорного: правила компании, новости, участники, лиги, титулы, профессии и мероприятия. Если подтверждённого ответа нет, вопрос передаётся руководителю.</p>
    </div>
    <label className="flex items-center gap-2 rounded-xl border border-border/70 bg-background/25 p-3 text-sm"><input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} className="size-4 accent-primary" />Включить модерацию после заполнения всех четырёх ID тем</label>
    {notice ? <p role="status" className="rounded-xl bg-primary/10 p-3 text-sm text-primary">{notice}</p> : null}
    <button type="button" disabled={!!busy} onClick={() => void save()} className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary font-semibold text-primary-foreground disabled:opacity-50">{busy === 'save' ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}Сохранить настройки</button>

    {complaints.length ? <div className="space-y-2 border-t border-border/70 pt-4"><h4 className="flex items-center gap-2 font-semibold"><MessageSquareWarning className="size-4" />Жалобы на рассмотрении · {complaints.length}</h4>{complaints.map((item) => <div key={item.id} className="space-y-2 rounded-xl border border-border/70 bg-background/25 p-3 text-sm"><p>Участник {item.reporter_telegram_id} пожаловался на {item.target_telegram_id || 'сообщение'} · тема {item.topic_id}</p>{item.reason ? <p className="text-xs text-muted-foreground">{item.reason}</p> : null}<div className="flex gap-2"><button type="button" onClick={() => void complaintAction(item.id, 'resolved')} className="rounded-full bg-primary/10 px-3 py-2 text-xs font-semibold text-primary">Рассмотрено</button><button type="button" onClick={() => void complaintAction(item.id, 'dismissed')} className="rounded-full bg-foreground/5 px-3 py-2 text-xs font-semibold">Отклонить</button></div></div>)}</div> : null}

    {questions.length ? <div className="space-y-2 border-t border-border/70 pt-4"><h4 className="font-semibold">Вопросы, переданные руководителю · {questions.length}</h4>{questions.map((item) => <div key={item.id} className="space-y-2 rounded-xl border border-border/70 bg-background/25 p-3"><p className="text-sm">{item.question}</p><p className="text-xs text-muted-foreground">Участник {item.telegram_user_id} · тема {item.topic_id}</p><textarea rows={2} value={answers[item.id] || ''} onChange={(event) => setAnswers((current) => ({ ...current, [item.id]: event.target.value }))} placeholder="Ответ руководителя" className="w-full rounded-lg border border-border bg-background/50 p-2 text-sm" /><button type="button" onClick={() => void answerQuestion(item.id)} className="flex h-9 items-center gap-2 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"><Send className="size-3.5" />Отправить ответ в тему</button></div>)}</div> : null}

    <div className="space-y-2 border-t border-border/70 pt-4"><h4 className="font-semibold">Последние события</h4>{events.length ? events.slice(0, 8).map((item) => <div key={item.id} className="flex items-center justify-between gap-3 rounded-lg bg-background/25 px-3 py-2 text-xs"><span className="min-w-0 truncate">{item.event_type} · {item.target_telegram_id || item.actor_telegram_id || 'система'}</span><span className="shrink-0 text-muted-foreground">{new Date(item.created_at).toLocaleString('ru-RU')}</span></div>) : <p className="text-xs text-muted-foreground">Событий пока нет.</p>}</div>
  </section>
}
