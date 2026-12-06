'use client'

import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { QRCodeSVG } from 'qrcode.react'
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
import { SettingsSupport } from './settings-support'
import { Avatar, GlassCard, IconButton, SectionLabel, Switch } from '../ui'

type SectionId = 'appearance' | 'account' | 'notifications' | 'privacy' | 'devices' | 'data' | 'language' | 'about'

const sections: { id: SectionId; title: string; icon: LucideIcon; hint: string }[] = [
  { id: 'account', title: 'Аккаунт', icon: UserRound, hint: 'Имя, аватар, контакты, пароль' },
  { id: 'appearance', title: 'Оформление', icon: Palette, hint: 'Темы, цвета, анимации' },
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
  const [accountAvatar, setAccountAvatar] = useState<string | null>(null)
  const [active, setActive] = useState<SectionId | null>(null)
  const current = sections.find((s) => s.id === active)

  useEffect(() => {
    if (session?.user?.name) setAccountName(session.user.name)
    fetch('/api/profile').then((r) => r.ok ? r.json() : null).then((data) => { if (data?.profile?.display_name) setAccountName(data.profile.display_name); setAccountAvatar(data?.profile?.avatar_url || null) }).catch(() => undefined)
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
          <Avatar initials={(accountName || 'П').split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()} tone={people.me.tone} size={52} online src={accountAvatar} />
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
    case 'appearance': return <AppearanceSettings />
    case 'account': return <AccountSettings />
    case 'notifications': return <NotificationSettings />
    case 'privacy': return <PrivacySettings />
    case 'devices': return <DevicesSettings />
    case 'data': return <DataSettings />
    case 'language':
      return <LanguageSettings />
    case 'about':
      return <>
        <Group>
          <li className="flex items-center justify-between px-4 py-3"><span className="font-medium">Версия</span><span className="text-sm text-muted-foreground">1.4.0</span></li>
          <li><a href="/terms" className="flex items-center px-4 py-3.5 hover:bg-foreground/5"><span className="flex-1 font-medium">Правила использования</span><ChevronRight className="size-4.5 text-muted-foreground" /></a></li>
          <li><a href="/privacy" className="flex items-center px-4 py-3.5 hover:bg-foreground/5"><span className="flex-1 font-medium">Политика конфиденциальности</span><ChevronRight className="size-4.5 text-muted-foreground" /></a></li>
          <li><a href="/updates" className="flex items-center px-4 py-3.5 hover:bg-foreground/5"><span className="flex-1 font-medium">История обновлений</span><ChevronRight className="size-4.5 text-muted-foreground" /></a></li>
        </Group>
        <SettingsSupport />
      </>
  }
}

function LanguageSettings() {
  const [language, setLanguage] = useState('ru')
  useEffect(() => {
    try { setLanguage(localStorage.getItem('pervogorny:language') || 'ru') } catch {}
  }, [])
  function choose(value: string) {
    setLanguage(value)
    try { localStorage.setItem('pervogorny:language', value) } catch {}
  }
  return <Group label="Язык интерфейса">
    <li><button type="button" onClick={() => choose('ru')} className="flex w-full items-center justify-between px-4 py-4 text-left"><span><b>Русский</b><span className="block text-xs text-muted-foreground">Основной язык</span></span>{language === 'ru' ? <Check className="size-5 text-primary"/> : null}</button></li>
    <li><button type="button" onClick={() => choose('en')} className="flex w-full items-center justify-between px-4 py-4 text-left"><span><b>English</b><span className="block text-xs text-muted-foreground">English language preference</span></span>{language === 'en' ? <Check className="size-5 text-primary"/> : null}</button></li>
    {language === 'en' ? <li className="px-4 py-3 text-xs text-muted-foreground">English selected. Full translation of all application sections is being completed.</li> : null}
  </Group>
}

function DevicesSettings() {
  const { data: session } = authClient.useSession()
  return <>
    <Group label="Активный сеанс">
      <li className="flex items-center gap-3 px-4 py-4">
        <Smartphone className="size-5 text-primary" />
        <span className="min-w-0 flex-1"><span className="block font-medium">Это устройство</span><span className="block truncate text-xs text-muted-foreground">{session?.user?.email || 'Текущий аккаунт'} · текущий сеанс</span></span>
        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">Активен</span>
      </li>
    </Group>
    <Group><li className="flex items-center justify-between gap-3 px-4 py-3"><span className="font-medium">Завершить текущий сеанс</span><button type="button" onClick={() => authClient.signOut()} className="rounded-full bg-destructive/10 px-3 py-2 text-sm text-destructive">Выйти</button></li></Group>
    <GlassCard className="p-4 text-sm leading-relaxed text-muted-foreground">Смена пароля в разделе «Аккаунт» завершает остальные сеансы.</GlassCard>
  </>
}

async function uploadProfileAvatar(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Выберите файл изображения')
  if (file.size > 5 * 1024 * 1024) throw new Error('Размер аватара не должен превышать 5 МБ')
  const signatureResponse = await fetch('/api/uploads/signature', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resourceType: 'image', purpose: 'avatar' }), cache: 'no-store',
  })
  const signature = await signatureResponse.json()
  if (!signatureResponse.ok) throw new Error(signature.error || 'Не удалось подготовить загрузку')
  const form = new FormData()
  form.append('file', file)
  form.append('backup', 'false')
  form.append('api_key', signature.apiKey)
  form.append('timestamp', String(signature.timestamp))
  form.append('folder', signature.folder)
  form.append('tags', signature.tags)
  form.append('signature', signature.signature)
  const response = await fetch(`https://api.cloudinary.com/v1_1/${signature.cloudName}/image/upload`, { method: 'POST', body: form })
  const uploaded = await response.json()
  if (!response.ok || !uploaded.secure_url) throw new Error(uploaded.error?.message || 'Не удалось загрузить аватар')
  return uploaded.secure_url as string
}

function AccountSettings() {
  const { data: session } = authClient.useSession()
  const [name, setName] = useState(session?.user?.name || '')
  const [description, setDescription] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [contactEmail, setContactEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [username, setUsername] = useState('user')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [repeatPassword, setRepeatPassword] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetch('/api/profile').then((r) => r.ok ? r.json() : null).then((data) => {
      if (data?.profile) {
        setName(data.profile.display_name || session?.user?.name || '')
        setDescription(data.profile.status_text || '')
        setAvatarUrl(data.profile.avatar_url || null)
        setContactEmail(data.profile.contact_email || '')
        setPhone(data.profile.phone || '')
        setUsername(String(data.profile.username || 'user').replace(/^@/, ''))
      }
    }).catch(() => undefined)
  }, [session?.user?.id])

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setStatus('')
    try {
      const r = await fetch('/api/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ displayName: name, statusText: description, avatarUrl, contactEmail, phone }) })
      const data = await r.json()
      if (!r.ok) throw new Error(data.error || 'Не удалось сохранить')
      try { await authClient.updateUser({ name: name.trim() }) } catch {}
      setStatus('Профиль сохранён')
    } catch (e) { setStatus(e instanceof Error ? e.message : 'Ошибка сохранения') }
    finally { setBusy(false) }
  }

  async function changePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setStatus('')
    if (newPassword.length < 8 || newPassword !== repeatPassword) {
      setStatus(newPassword.length < 8 ? 'Пароль должен содержать не менее 8 символов' : 'Пароли не совпадают')
      setBusy(false); return
    }
    try {
      await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true })
      setCurrentPassword(''); setNewPassword(''); setRepeatPassword('')
      setStatus('Пароль изменён, другие сеансы завершены')
    } catch (e) { setStatus(e instanceof Error ? e.message : 'Не удалось изменить пароль') }
    finally { setBusy(false) }
  }

  return <>
    <Group label="Личные данные"><li className="p-4"><form onSubmit={saveProfile} className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Avatar initials={(name || 'П').split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()} tone={people.me.tone} size={64} src={avatarUrl} />
        <label className="flex-1 cursor-pointer rounded-2xl border border-border bg-background/50 px-4 py-3 text-sm font-semibold transition hover:bg-foreground/5">
          Изменить фотографию профиля
          <input type="file" accept="image/*" className="sr-only" onChange={async (event) => {
            const file = event.target.files?.[0]
            if (!file) return
            setBusy(true); setStatus('')
            try { setAvatarUrl(await uploadProfileAvatar(file)); setStatus('Фото загружено. Нажмите «Сохранить профиль», чтобы применить его.') }
            catch (error) { setStatus(error instanceof Error ? error.message : 'Не удалось загрузить фото') }
            finally { setBusy(false); event.target.value = '' }
          }} />
        </label>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-medium">Имя и фамилия<input required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className="h-11 rounded-xl border border-border bg-background/60 px-3" /></label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">Описание<textarea maxLength={240} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="rounded-xl border border-border bg-background/60 px-3 py-2" /></label>
      <p className="text-xs text-muted-foreground">Почта для входа: {session?.user?.email || 'Не указана'} · изменение адреса входа пока не поддерживается текущей интеграцией Neon Auth.</p>
      <label className="flex flex-col gap-1.5 text-sm font-medium">Почта для связи<input type="email" maxLength={254} value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="name@example.com" className="h-11 rounded-xl border border-border bg-background/60 px-3" /></label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">Телефон для связи<input type="tel" maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+7…" className="h-11 rounded-xl border border-border bg-background/60 px-3" /></label>
      <button disabled={busy} className="h-11 rounded-full bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? 'Сохраняем…' : 'Сохранить профиль'}</button>
    </form></li></Group>
    <Group label="QR-код профиля"><li className="flex flex-col items-center gap-3 p-5 text-center">
      <div className="rounded-2xl bg-background p-3"><QRCodeSVG value={`https://pervogorny.app/u/${username}`} size={164} /></div>
      <div><p className="font-semibold">Ваш QR-код</p><p className="text-xs text-muted-foreground">Его можно показать, чтобы другие сотрудники открыли ваш профиль</p></div>
    </li></Group>
    <Group label="Изменить пароль"><li className="p-4"><form onSubmit={changePassword} className="flex flex-col gap-3">
      <input required type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Текущий пароль" className="h-11 rounded-xl border border-border bg-background/60 px-3 text-sm" />
      <input required minLength={8} maxLength={128} type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Новый пароль" className="h-11 rounded-xl border border-border bg-background/60 px-3 text-sm" />
      <input required minLength={8} maxLength={128} type="password" autoComplete="new-password" value={repeatPassword} onChange={(e) => setRepeatPassword(e.target.value)} placeholder="Повторите новый пароль" className="h-11 rounded-xl border border-border bg-background/60 px-3 text-sm" />
      <button disabled={busy} className="h-11 rounded-full bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? 'Сохраняем…' : 'Изменить пароль и завершить другие сеансы'}</button>
    </form></li></Group>
    {status && <p role="status" className={cn("rounded-2xl border px-4 py-3 text-sm font-medium", status.includes("Не удалось") || status.includes("Ошибка") || status.includes("не совпадают") || status.includes("должен") ? "border-destructive/25 bg-destructive/10 text-destructive" : "border-emerald-500/25 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200")}>{status}</p>}
    <Group label="Аккаунт"><li className="flex items-center justify-between px-4 py-3"><span className="font-medium">Выйти на этом устройстве</span><button type="button" onClick={() => authClient.signOut()} className="rounded-full bg-destructive/10 px-3 py-2 text-sm text-destructive">Выйти</button></li></Group>
  </>
}

const themes: { id: ThemeId; label: string; swatch: string }[] = [
  { id: 'light', label: 'Светлая', swatch: 'bg-[url(/images/wall-day.png)]' },
  { id: 'dark', label: 'Тёмная', swatch: 'bg-[url(/images/wall-night.png)]' },
  { id: 'auto', label: 'Авто', swatch: 'bg-[linear-gradient(135deg,var(--background)_50%,var(--foreground)_50%)]' },
  { id: 'brand', label: 'Фирменная', swatch: 'bg-[url(/images/wall-day.png)]' },
  { id: 'winter', label: 'Зимняя', swatch: 'bg-[url(/images/wall-winter.png)]' },
  { id: 'newyear', label: 'Новогодняя', swatch: 'bg-[url(/images/wall-newyear.png)]' },
]

const accents: { label: string; value: string | null }[] = [
  { label: 'Ледниковый', value: null },
  { label: 'Хвоя', value: 'oklch(0.58 0.13 160)' },
  { label: 'Закат', value: 'oklch(0.66 0.17 45)' },
  { label: 'Брусника', value: 'oklch(0.56 0.19 15)' },
  { label: 'Графит', value: 'oklch(0.4 0.02 260)' },
]

const motions: { id: MotionMode; label: string }[] = [
  { id: 'full', label: 'Полные' },
  { id: 'moderate', label: 'Умеренные' },
  { id: 'minimal', label: 'Минимальные' },
]

function AppearanceSettings() {
  const { appearance, setAppearance } = useApp()
  return (
    <>
      <div>
        <SectionLabel>Тема</SectionLabel>
        <div role="radiogroup" aria-label="Тема" className="grid grid-cols-3 gap-3">
          {themes.map((t) => {
            const selected = appearance.theme === t.id
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setAppearance({ theme: t.id })}
                className={cn(
                  'glass flex flex-col gap-2 rounded-3xl p-2 text-sm font-medium transition active:scale-95',
                  selected && 'ring-2 ring-primary',
                )}
              >
                <span className={cn('relative aspect-[4/3] w-full rounded-2xl bg-cover bg-center', t.swatch)}>
                  {selected ? (
                    <span className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check aria-hidden className="size-3.5" strokeWidth={3} />
                    </span>
                  ) : null}
                </span>
                {t.label}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <SectionLabel>Акцентный цвет</SectionLabel>
        <GlassCard className="flex flex-wrap gap-3 p-4">
          {accents.map((a) => {
            const selected = appearance.accent === a.value
            return (
              <button
                key={a.label}
                type="button"
                aria-pressed={selected}
                aria-label={a.label}
                title={a.label}
                onClick={() => setAppearance({ accent: a.value, theme: a.value && appearance.theme === 'auto' ? 'custom' : appearance.theme })}
                className={cn(
                  'flex size-11 items-center justify-center rounded-full shadow-md ring-offset-2 ring-offset-background transition active:scale-90',
                  selected && 'ring-2 ring-foreground',
                  a.value ? '' : 'bg-[oklch(0.6_0.15_235)]',
                )}
                style={a.value ? { background: a.value } : undefined}
              >
                {selected ? <Check aria-hidden className="size-5 text-primary-foreground" strokeWidth={3} /> : null}
              </button>
            )
          })}
        </GlassCard>
      </div>

      <div>
        <SectionLabel>Анимации</SectionLabel>
        <div role="radiogroup" aria-label="Анимации" className="glass flex rounded-full p-1">
          {motions.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={appearance.motion === m.id}
              onClick={() => setAppearance({ motion: m.id })}
              className={cn(
                'h-10 flex-1 rounded-full text-sm font-semibold transition',
                appearance.motion === m.id ? 'bg-primary text-primary-foreground shadow-md' : 'text-muted-foreground',
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <SectionLabel>Обои</SectionLabel>
        <GlassCard className="flex flex-col gap-5 p-5">
          <Slider label="Затемнение" value={appearance.wallpaperDim} max={60} onChange={(v) => setAppearance({ wallpaperDim: v })} />
          <Slider label="Размытие" value={appearance.wallpaperBlur} max={24} onChange={(v) => setAppearance({ wallpaperBlur: v })} />
        </GlassCard>
      </div>
    </>
  )
}

function Slider({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (v: number) => void }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="flex justify-between text-sm font-medium">
        {label}
        <span className="tabular-nums text-muted-foreground">{value}</span>
      </span>
      <input
        type="range"
        min={0}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-primary"
      />
    </label>
  )
}

function NotificationSettings() {
  const groups = ['Личные сообщения', 'Группы', 'Каналы', 'Упоминания', 'Ответы', 'Реакции', 'Истории', 'Звонки', 'Задачи', 'Мероприятия', 'Объявления компании', 'Административные уведомления']
  const defaults = Object.fromEntries([...groups, 'Звук', 'Вибрация', 'Предпросмотр'].map((g) => [g, g !== 'Реакции']))
  const [on, setOn] = useState<Record<string, boolean>>(defaults)
  const [dnd, setDnd] = useState(false)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    try {
      const saved = localStorage.getItem('pervogorny:notifications')
      if (saved) {
        const value = JSON.parse(saved)
        setOn({ ...defaults, ...(value.on || {}) })
        setDnd(!!value.dnd)
      }
    } catch {}
    setReady(true)
  }, [])
  useEffect(() => {
    if (!ready) return
    try { localStorage.setItem('pervogorny:notifications', JSON.stringify({ on, dnd })) } catch {}
  }, [on, dnd, ready])
  const toggle = (k: string) => (v: boolean) => setOn((p) => ({ ...p, [k]: v }))
  return <>
    <Group>
      <ToggleRow label="Не беспокоить" checked={dnd} onChange={setDnd} />
      {['Звук', 'Вибрация', 'Предпросмотр'].map((k) => <ToggleRow key={k} label={k} checked={on[k]} onChange={toggle(k)} />)}
    </Group>
    <Group label="Источники">
      {groups.map((k) => <ToggleRow key={k} label={k} checked={on[k]} onChange={toggle(k)} />)}
    </Group>
  </>
}
const audiences = ['Все', 'Сотрудники', 'Мои контакты', 'Никто']

function PrivacySettings() {
  const fields = [
    ['name','Имя и фамилия'],['avatar','Аватар'],['description','Описание'],['position','Должность и профессия'],
    ['rank','Ранг'],['league','Лига'],['status','Статус сотрудника'],['balance','Баланс: проценты, кубки, изумруды'],
    ['tasks','Задачи и результаты'],['workdays','Рабочие и нерабочие дни'],['fines','Штрафы'],['history','История баланса'],['phone','Номер телефона']
  ] as const
  type Key = typeof fields[number][0]
  const [values,setValues] = useState<Record<Key,boolean>>({
    name:true,avatar:true,description:true,position:true,rank:true,league:true,status:true,balance:true,tasks:true,workdays:true,fines:true,history:true,phone:true
  })
  const [loading,setLoading] = useState(true)
  const [saving,setSaving] = useState(false)
  const [message,setMessage] = useState('')
  useEffect(() => {
    fetch('/api/profile').then(r=>r.ok?r.json():null).then(data=>{
      const saved=data?.profile?.privacy_settings
      if(saved) setValues(p=>({...p,...saved}))
    }).catch(()=>setMessage('Не удалось загрузить параметры')).finally(()=>setLoading(false))
  },[])
  async function change(key:Key,value:boolean) {
    const next={...values,[key]:value}
    setValues(next);setSaving(true);setMessage('')
    try {
      const r=await fetch('/api/profile',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({privacySettings:next})})
      const data=await r.json()
      if(!r.ok) throw new Error(data.error||'Не удалось сохранить')
      setMessage('Настройки видимости сохранены')
    } catch(e) { setValues(values);setMessage(e instanceof Error?e.message:'Ошибка сохранения') }
    finally { setSaving(false) }
  }
  return <>
    <GlassCard className="p-4 text-sm leading-relaxed text-muted-foreground">
      Здесь сохраняются параметры публичного профиля. Выключенные пункты не будут показываться другим сотрудникам. В собственном профиле все данные остаются доступны тебе.
    </GlassCard>
    <Group label="Что видят другие сотрудники">
      {fields.map(([key,label])=><ToggleRow key={key} label={label} checked={values[key]} onChange={v=>void change(key,v)} />)}
    </Group>
    {(loading||saving||message) && <p role="status" className="px-1 text-xs text-muted-foreground">{loading?'Загружаем настройки…':saving?'Сохраняем…':message}</p>}
    <Group label="Дополнительная приватность">
      {rules.map((r) => (
        <li key={r} className="flex items-center gap-3 px-4 py-3">
          <label htmlFor={`pv-${r}`} className="flex-1 text-sm font-medium">{r}</label>
          <select id={`pv-${r}`} defaultValue="Сотрудники" className="rounded-full border border-border bg-background/60 px-3 py-1.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring">
            {audiences.map((a) => <option key={a}>{a}</option>)}
          </select>
        </li>
      ))}
    </Group>
    <Group><NavRow label="Заблокированные пользователи" value="0" /></Group>
  </>
}
const rules = ['Кто видит профиль','Кто видит аватар','Кто видит статус','Кто видит последнее посещение','Кто может отправлять сообщения','Кто может звонить','Кто может добавлять в группы']

function DataSettings() {
  const [cache, setCache] = useState(0)
  const [auto, setAuto] = useState({ photo: true, video: false, docs: true })
  const [clearing, setClearing] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => {
    if ('caches' in window) caches.keys().then((keys) => setCache(keys.length)).catch(() => undefined)
    try {
      const saved = localStorage.getItem('pervogorny:autodownload')
      if (saved) setAuto({ photo: true, video: false, docs: true, ...JSON.parse(saved) })
    } catch {}
  }, [])
  function updateAuto(key: 'photo' | 'video' | 'docs', value: boolean) {
    setAuto((prev) => {
      const next = { ...prev, [key]: value }
      try { localStorage.setItem('pervogorny:autodownload', JSON.stringify(next)) } catch {}
      return next
    })
  }
  async function clearCache() {
    setClearing(true)
    setMessage('')
    try {
      if ('caches' in window) {
        const keys = await caches.keys()
        await Promise.all(keys.map((key) => caches.delete(key)))
      }
      if ('indexedDB' in window && 'databases' in indexedDB) {
        const databases = await indexedDB.databases()
        await Promise.all(databases.filter((db) => db.name && /pervogorny.*cache|messenger.*cache/i.test(db.name)).map((db) => new Promise<void>((resolve) => {
          const request = indexedDB.deleteDatabase(db.name!)
          request.onsuccess = request.onerror = request.onblocked = () => resolve()
        })))
      }
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i)
        if (key && key.startsWith('pervogorny:cache:')) localStorage.removeItem(key)
      }
      setCache(0)
      setMessage('Кэш браузерного хранилища приложения и временные данные очищены.')
    } catch {
      setMessage('Не удалось очистить кэш. Попробуйте ещё раз.')
    } finally { setClearing(false) }
  }
  return (
    <>
      <GlassCard className="flex flex-col gap-3 p-5">
        <div className="flex items-baseline justify-between">
          <span className="font-semibold">Кэш приложения</span>
          <span className="text-sm text-muted-foreground tabular-nums">{cache.toLocaleString('ru-RU')} хранилищ</span>
        </div>
        <div className="flex h-3 overflow-hidden rounded-full bg-foreground/10" aria-hidden>
          <div className="bg-primary" style={{ width: '48%' }} />
          <div className="bg-accent transition-all" style={{ width: `${Math.min(cache * 20, 52)}%` }} />
        </div>
        <div className="flex gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-primary" />Данные аккаунта</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-accent" />Хранилища кэша: {cache}</span>
        </div>
        <button type="button" disabled={clearing} onClick={() => void clearCache()} className="mt-1 h-11 rounded-full bg-primary text-sm font-semibold text-primary-foreground transition active:scale-[0.98] disabled:opacity-50">
          {clearing ? 'Очищаем…' : 'Очистить кэш'}
        </button>
      </GlassCard>
      {message ? <p role="status" className="rounded-xl bg-primary/10 px-3 py-2 text-sm text-foreground">{message}</p> : null}
      <Group label="Автозагрузка">
        <ToggleRow label="Фотографии" checked={auto.photo} onChange={(v) => updateAuto('photo', v)} />
        <ToggleRow label="Видео" checked={auto.video} onChange={(v) => updateAuto('video', v)} />
        <ToggleRow label="Документы" checked={auto.docs} onChange={(v) => updateAuto('docs', v)} />
      </Group>
      <Group><NavRow label="Настройки хранения" /></Group>
    </>
  )
}
function Group({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div>
      {label ? <SectionLabel>{label}</SectionLabel> : null}
      <GlassCard className="overflow-hidden">
        <ul className="divide-y divide-border">{children}</ul>
      </GlassCard>
    </div>
  )
}

function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-3">
      <span className="font-medium">{label}</span>
      <Switch label={label} checked={checked} onChange={onChange} />
    </li>
  )
}

function NavRow({ label, value }: { label: string; value?: string }) {
  const [expanded, setExpanded] = useState(false)
  const detail = label === 'Заблокированные пользователи'
    ? 'Список заблокированных пользователей пока пуст.'
    : label === 'Настройки хранения'
      ? 'Автозагрузка файлов настраивается выше. Очистка кэша доступна в этом разделе.'
      : 'Дополнительные параметры появятся здесь после подключения серверной функции.'
  return (
    <li className="px-4 py-3.5">
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)} className="flex w-full items-center gap-3 text-left">
        <span className="flex-1 font-medium">{label}</span>
        {value ? <span className="text-sm text-muted-foreground">{value}</span> : null}
        <ChevronRight aria-hidden className={cn("size-4.5 text-muted-foreground transition-transform duration-300", expanded && "rotate-90")} />
      </button>
      {expanded && <p className="mt-3 rounded-xl bg-foreground/5 px-3 py-2 text-sm leading-relaxed text-muted-foreground animate-rise">{detail}</p>}
    </li>
  )
}

function ChoiceRow({ label, selected }: { label: string; selected?: boolean }) {
  return (
    <li className="flex items-center justify-between px-4 py-3.5">
      <span className="font-medium">{label}</span>
      {selected ? <Check aria-label="Выбрано" className="size-5 text-primary" /> : null}
    </li>
  )
}
