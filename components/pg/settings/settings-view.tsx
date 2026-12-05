'use client'

import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronRight,
  Database,
  Info,
  Languages,
  Lock,
  Monitor,
  Palette,
  Smartphone,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MotionMode, ThemeId } from '@/lib/pg/types'
import { people } from '@/lib/pg/data'
import { authClient } from '@/lib/auth/client'
import { useApp } from '../app-provider'
import { Avatar, GlassCard, IconButton, SectionLabel, Switch } from '../ui'

type SectionId = 'appearance' | 'account' | 'notifications' | 'privacy' | 'devices' | 'data' | 'language' | 'about'

const sections: { id: SectionId; title: string; icon: LucideIcon; hint: string }[] = [
  { id: 'appearance', title: 'Оформление', icon: Palette, hint: 'Темы, цвета, анимации' },
  { id: 'account', title: 'Аккаунт', icon: UserRound, hint: 'Имя, аватар, пароль' },
  { id: 'notifications', title: 'Уведомления', icon: Bell, hint: 'Звук, вибрация, «Не беспокоить»' },
  { id: 'privacy', title: 'Приватность', icon: Lock, hint: 'Кто видит и кто пишет' },
  { id: 'devices', title: 'Устройства', icon: Smartphone, hint: 'Активные сеансы' },
  { id: 'data', title: 'Данные и память', icon: Database, hint: 'Кэш и автозагрузка' },
  { id: 'language', title: 'Язык', icon: Languages, hint: 'Русский' },
  { id: 'about', title: 'О приложении', icon: Info, hint: 'Версия 1.0 · Этап 1' },
]

export function SettingsView() {
  const { data: session } = authClient.useSession()
  const [accountName, setAccountName] = useState(session?.user?.name || 'Профиль')
  const [active, setActive] = useState<SectionId | null>(null)
  const current = sections.find((s) => s.id === active)

  useEffect(() => {
    if (session?.user?.name) setAccountName(session.user.name)
    fetch('/api/profile').then((r) => r.ok ? r.json() : null).then((data) => {
      if (data?.profile?.display_name) setAccountName(data.profile.display_name)
    }).catch(() => undefined)
  }, [session?.user?.id, session?.user?.name])

  return (
    <div className="flex h-full">
      <aside
        className={cn(
          'no-scrollbar h-full w-full shrink-0 overflow-y-auto px-4 pt-[max(env(safe-area-inset-top),1.25rem)] pb-32 md:block md:w-80 md:border-r md:border-glass-border lg:w-96 lg:pb-10',
          active ? 'hidden' : 'block',
        )}
      >
        <h1 className="font-display px-1 pb-4 text-3xl font-bold tracking-tight">Настройки</h1>
        <GlassCard className="mb-4 flex items-center gap-3 p-4">
          <Avatar initials={(accountName || 'П').split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()} tone={people.me.tone} size={52} online />
          <div className="min-w-0">
            <p className="truncate font-semibold">{accountName}</p>
            <p className="text-sm text-muted-foreground">{session?.user?.email || 'Ваш аккаунт'}</p>
          </div>
        </GlassCard>
        <GlassCard className="overflow-hidden">
          <ul className="divide-y divide-border">
            {sections.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setActive(s.id)}
                  aria-current={active === s.id ? 'page' : undefined}
                  className={cn(
                    'flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-foreground/5',
                    active === s.id && 'bg-primary/10',
                  )}
                >
                  <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                    <s.icon aria-hidden className="size-4.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{s.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">{s.hint}</span>
                  </span>
                  <ChevronRight aria-hidden className="size-4.5 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        </GlassCard>
      </aside>

      <section
        aria-label={current?.title ?? 'Оформление'}
        className={cn(
          'no-scrollbar h-full min-w-0 flex-1 overflow-y-auto px-4 pt-[max(env(safe-area-inset-top),1.25rem)] pb-32 lg:px-10 lg:pb-10',
          active ? 'block' : 'hidden md:block',
        )}
      >
        <div key={active ?? 'appearance'} className="animate-rise mx-auto flex max-w-2xl flex-col gap-5">
          <header className="flex items-center gap-2">
            <IconButton label="Назад к настройкам" onClick={() => setActive(null)} className="glass md:hidden">
              <ArrowLeft className="size-5" />
            </IconButton>
            <h2 className="font-display text-2xl font-bold tracking-tight">{current?.title ?? 'Оформление'}</h2>
          </header>
          <SectionBody id={active ?? 'appearance'} />
        </div>
      </section>
    </div>
  )
}

function SectionBody({ id }: { id: SectionId }) {
  switch (id) {
    case 'appearance':
      return <AppearanceSettings />
    case 'account':
      return (
        <AccountSettings />
      )
    case 'notifications':
      return <NotificationSettings />
    case 'privacy':
      return <PrivacySettings />
    case 'devices':
      return <DevicesSettings />
    case 'data':
      return <DataSettings />
    case 'language':
      return (
        <Group>
          <ChoiceRow label="Русский" selected />
          <ChoiceRow label="Как на устройстве" />
          <li className="px-4 py-3 text-sm text-muted-foreground">Другие языки появятся позже</li>
        </Group>
      )
    case 'about':
      return <AboutSettings />

function AccountSettings() {
  const { data: session } = authClient.useSession()
  const [name, setName] = useState(session?.user?.name ?? '')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [repeatNewPassword, setRepeatNewPassword] = useState('')
  const [passwordMessage, setPasswordMessage] = useState('')

  useEffect(() => {
    if (session?.user?.name && !name) setName(session.user.name)
    fetch('/api/profile').then((r) => r.ok ? r.json() : null).then((data) => {
      if (data?.profile) {
        setName(data.profile.display_name || session?.user?.name || '')
        setDescription(data.profile.status_text || '')
      }
    }).catch(() => undefined)
  }, [session?.user?.id])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    setError('')
    try {
      const response = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: name, statusText: description }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось сохранить профиль')
      try { await authClient.updateUser({ name: name.trim() }) } catch { /* The profile record remains the display source. */ }
      setMessage('Изменения сохранены')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Ошибка сохранения')
    } finally {
      setBusy(false)
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPasswordMessage('')
    setError('')
    if (newPassword.length < 8) { setError('Новый пароль должен содержать не менее 8 символов'); return }
    if (newPassword !== repeatNewPassword) { setError('Новые пароли не совпадают'); return }
    setBusy(true)
    try {
      await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true })
      setCurrentPassword(''); setNewPassword(''); setRepeatNewPassword('')
      setPasswordMessage('Пароль изменён. Другие сеансы завершены.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось изменить пароль')
    } finally { setBusy(false) }
  }

  return (
    <>
      <Group label="Личные данные">
        <li className="px-4 py-4">
          <form onSubmit={save} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Имя и фамилия
              <input required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className="h-11 rounded-xl border border-border bg-background/60 px-3 outline-none focus:ring-2 focus:ring-ring" placeholder="Как вас показывать в мессенджере" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Описание профиля
              <textarea maxLength={240} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="resize-y rounded-xl border border-border bg-background/60 px-3 py-2 outline-none focus:ring-2 focus:ring-ring" placeholder="Расскажите немного о себе" />
              <span className="text-right text-xs text-muted-foreground">{description.length}/240</span>
            </label>
            <div className="text-xs text-muted-foreground">Электронная почта аккаунта: {session?.user?.email || 'Не указана'}</div>
            {message && <p role="status" className="rounded-xl bg-primary/10 px-3 py-2 text-sm text-primary">{message}</p>}
            {error && <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
            <button disabled={busy} className="h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:brightness-110 disabled:opacity-60">{busy ? 'Сохраняем…' : 'Сохранить изменения'}</button>
          </form>
        </li>
      </Group>
      <Group label="Изменить пароль">
        <li className="px-4 py-4">
          <form onSubmit={changePassword} className="flex flex-col gap-3">
            <input required type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Текущий пароль" className="h-11 rounded-xl border border-border bg-background/60 px-3 text-sm outline-none focus:ring-2 focus:ring-ring" />
            <input required minLength={8} maxLength={128} type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Новый пароль (от 8 символов)" className="h-11 rounded-xl border border-border bg-background/60 px-3 text-sm outline-none focus:ring-2 focus:ring-ring" />
            <input required minLength={8} maxLength={128} type="password" autoComplete="new-password" value={repeatNewPassword} onChange={(e) => setRepeatNewPassword(e.target.value)} placeholder="Повторите новый пароль" className="h-11 rounded-xl border border-border bg-background/60 px-3 text-sm outline-none focus:ring-2 focus:ring-ring" />
            {passwordMessage && <p role="status" className="rounded-xl bg-primary/10 px-3 py-2 text-sm text-primary">{passwordMessage}</p>}
            <button disabled={busy} className="h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? 'Сохраняем…' : 'Изменить пароль'}</button>
          </form>
        </li>
      </Group>
      <Group label="Безопасность">
        <li className="px-4 py-3 text-sm text-muted-foreground">Телефон можно будет добавить позже. При смене пароля остальные активные сеансы завершаются.</li>
        <li className="flex items-center justify-between gap-3 px-4 py-3">
          <span><span className="block font-medium">Управление аккаунтом</span><span className="text-xs text-muted-foreground">Завершить текущий вход</span></span>
          <button type="button" onClick={() => authClient.signOut()} className="rounded-full bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">Выйти</button>
        </li>
      </Group>
    </>
  )
}

function DevicesSettings() {
  const { data: session } = authClient.useSession()
  return (
    <>
      <Group label="Активный сеанс">
        <li className="flex items-center gap-3 px-4 py-4">
          <Smartphone className="size-5 text-primary" />
          <span className="min-w-0 flex-1">
            <span className="block font-medium">Это устройство</span>
            <span className="block truncate text-xs text-muted-foreground">{session?.user?.email || 'Текущий аккаунт'} · текущий сеанс</span>
          </span>
          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">Активен</span>
        </li>
      </Group>
      <GlassCard className="p-4 text-sm leading-relaxed text-muted-foreground">
        Здесь отображается только подтверждённый текущий сеанс. Список других устройств и удалённое завершение сеансов подключим через серверный API управления сессиями — вымышленные устройства не показываем.
      </GlassCard>
      <Group>
        <li className="flex items-center justify-between gap-3 px-4 py-3">
          <span className="font-medium">Завершить текущий сеанс</span>
          <button type="button" onClick={() => authClient.signOut()} className="rounded-full bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">Выйти</button>
        </li>
      </Group>
    </>
  )
}

function AboutSettings() {
  const [document, setDocument] = useState<'privacy' | 'rules' | null>(null)
  if (document === 'privacy') return (
    <div className="flex flex-col gap-4">
      <button type="button" onClick={() => setDocument(null)} className="self-start rounded-full px-3 py-2 text-sm text-primary hover:bg-primary/10">← Назад</button>
      <GlassCard className="space-y-4 p-5 text-sm leading-relaxed">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Первогорный · официальный документ</p>
          <h3 className="mt-2 font-display text-xl font-bold">Политика конфиденциальности</h3>
          <p className="mt-1 text-xs text-muted-foreground">Редакция от 5 декабря 2026 года</p>
        </div>
        <p><b>1. Общие положения.</b> Настоящая Политика описывает, какие данные обрабатывает мессенджер «Первогорный», для каких целей и какими способами они защищаются. Используя сервис, пользователь подтверждает, что ознакомился с документом. Политика применяется к сайту, приложениям и связанным функциям мессенджера.</p>
        <p><b>2. Какие данные обрабатываются.</b> Сервис может обрабатывать имя профиля, описание, адрес электронной почты, идентификатор аккаунта, аватар, настройки, сведения о сеансах, сообщения, вложения, реакции, данные чатов и технические журналы, необходимые для работы и защиты сервиса. Телефонный номер обрабатывается только после добровольного добавления соответствующей функции и подтверждения пользователем.</p>
        <p><b>3. Цели обработки.</b> Данные используются для регистрации и входа, отображения профиля, доставки сообщений, синхронизации чатов, настройки интерфейса, предотвращения злоупотреблений, восстановления доступа, обеспечения безопасности и улучшения стабильности сервиса.</p>
        <p><b>4. Сообщения и содержимое чатов.</b> Сообщения и файлы обрабатываются для передачи адресатам, хранения истории и отображения на устройствах участников. Пользователю следует учитывать, что участники чата могут сохранять, пересылать или делать копии полученного содержимого. Не отправляйте через сервис пароли, платёжные реквизиты и иные секреты.</p>
        <p><b>5. Основания и минимизация.</b> Сервис стремится собирать только сведения, необходимые для заявленных функций. Обязательные данные ограничиваются теми, без которых невозможно создать аккаунт или обеспечить выбранный способ входа. Дополнительные сведения профиля предоставляются добровольно.</p>
        <p><b>6. Хранение и защита.</b> Данные хранятся в инфраструктуре базы данных и серверных сервисов, используемых мессенджером. Применяются меры контроля доступа, защищённые соединения, разграничение серверных секретов и проверка прав пользователя. Ни одна система передачи или хранения данных не может гарантировать абсолютную безопасность.</p>
        <p><b>7. Передача поставщикам инфраструктуры.</b> Для работы сервиса могут привлекаться поставщики хостинга, базы данных, доставки электронной почты и защиты трафика. Им передаются только данные, необходимые для предоставления соответствующей технической услуги. Сервис не продаёт персональные данные пользователей.</p>
        <p><b>8. Доступ и исправление.</b> Пользователь может просматривать и изменять доступные сведения профиля в настройках. Запросы на исправление или удаление данных, которые нельзя изменить самостоятельно, направляются администрации через официальный канал поддержки.</p>
        <p><b>9. Сроки хранения.</b> Данные хранятся столько, сколько необходимо для работы аккаунта, выполнения функций сервиса, обеспечения безопасности и разрешения спорных ситуаций. После прекращения использования сервиса отдельные технические записи могут сохраняться ограниченное время, если это необходимо для защиты системы или исполнения обязательных требований.</p>
        <p><b>10. Несовершеннолетние пользователи.</b> Сервис предназначен для безопасного общения в рамках целей мессенджера. Не публикуйте чужие личные сведения без разрешения и сообщайте администрации о подозрительных запросах или попытках получить конфиденциальную информацию.</p>
        <p><b>11. Файлы cookie и технические данные.</b> Сервис может использовать cookie и аналогичные технологии для поддержания авторизованной сессии, защиты запросов и сохранения необходимых настроек. Технические журналы могут содержать время запроса, сведения об устройстве и диагностическую информацию.</p>
        <p><b>12. Изменения политики.</b> Актуальная редакция публикуется в разделе «О приложении». Существенные изменения могут сопровождаться уведомлением внутри сервиса. Дата редакции указывается в начале документа.</p>
        <p><b>13. Контакты.</b> По вопросам конфиденциальности, исправления данных и безопасности обращайтесь через официальный раздел поддержки мессенджера «Первогорный».</p>
        <p className="border-t border-border pt-3 text-xs text-muted-foreground">Это внутренняя политика сервиса. Перед публичным коммерческим запуском её необходимо проверить на соответствие законодательству страны оператора и фактическим процессам обработки данных. Указанные положения не заменяют юридическую проверку.</p>
      </GlassCard>
    </div>
  )
  if (document === 'rules') return (
    <div className="flex flex-col gap-4">
      <button type="button" onClick={() => setDocument(null)} className="self-start rounded-full px-3 py-2 text-sm text-primary hover:bg-primary/10">← Назад</button>
      <GlassCard className="space-y-3 p-5 text-sm leading-relaxed">
        <h3 className="font-display text-xl font-bold">Правила использования</h3>
        <p>Используйте мессенджер уважительно и по назначению. Запрещены угрозы, травля, публикация чужих персональных данных без разрешения, мошенничество, спам, вредоносные файлы и попытки получить чужой доступ.</p>
        <p>Уважайте приватность участников, проверяйте получателей перед отправкой материалов и сообщайте администрации о нарушениях. Администрация может ограничить доступ при подтверждённом нарушении правил.</p>
      </GlassCard>
    </div>
  )
  return (
    <Group label="Информация и документы">
      <li><button type="button" onClick={() => setDocument('rules')} className="flex w-full items-center px-4 py-3.5 text-left hover:bg-foreground/5"><span className="flex-1 font-medium">Правила использования</span><ChevronRight className="size-4.5 text-muted-foreground" /></button></li>
      <li><button type="button" onClick={() => setDocument('privacy')} className="flex w-full items-center px-4 py-3.5 text-left hover:bg-foreground/5"><span className="flex-1 font-medium">Политика конфиденциальности</span><ChevronRight className="size-4.5 text-muted-foreground" /></button></li>
      <li className="px-4 py-3.5 text-sm text-muted-foreground">Канал поддержки будет опубликован после подключения официального адреса.</li>
      <li className="px-4 py-3.5 text-sm text-muted-foreground">Форма обратной связи появится после подключения канала поддержки.</li>
      <li className="flex items-center justify-between px-4 py-3.5"><span className="font-medium">Версия</span><span className="text-sm text-muted-foreground">1.1.0</span></li>
    </Group>
  )
}


