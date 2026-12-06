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
    fetch('/api/profile').then((r) => r.ok ? r.json() : null).then((data) => { if (data?.profile?.display_name) setAccountName(data.profile.display_name) }).catch(() => undefined)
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
    case 'appearance': return <AppearanceSettings />
    case 'account': return <AccountSettings />
    case 'notifications': return <NotificationSettings />
    case 'privacy': return <PrivacySettings />
    case 'devices': return <DevicesSettings />
    case 'data': return <DataSettings />
    case 'language':
      return <Group><ChoiceRow label="Русский" selected /><ChoiceRow label="Как на устройстве" /><li className="px-4 py-3 text-sm text-muted-foreground">Другие языки появятся позже</li></Group>
    case 'about':
      return <Group>
        <li className="flex items-center justify-between px-4 py-3"><span className="font-medium">Версия</span><span className="text-sm text-muted-foreground">1.2.0</span></li>
        <NavRow label="Правила использования" />
        <li><a href="/privacy" className="flex items-center px-4 py-3.5 hover:bg-foreground/5"><span className="flex-1 font-medium">Политика конфиденциальности</span><ChevronRight className="size-4.5 text-muted-foreground" /></a></li>
        <NavRow label="Поддержка" />
        <NavRow label="Сообщить об ошибке" />
        <li><a href="/updates" className="flex items-center px-4 py-3.5 hover:bg-foreground/5"><span className="flex-1 font-medium">История обновлений</span><ChevronRight className="size-4.5 text-muted-foreground" /></a></li>
      </Group>
  }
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
    <GlassCard className="p-4 text-sm leading-relaxed text-muted-foreground">Смена пароля в разделе «Аккаунт» завершает остальные сеансы. Здесь не показываются неподтверждённые или вымышленные устройства.</GlassCard>
    <Group><li className="flex items-center justify-between gap-3 px-4 py-3"><span className="font-medium">Завершить текущий сеанс</span><button type="button" onClick={() => authClient.signOut()} className="rounded-full bg-destructive/10 px-3 py-2 text-sm text-destructive">Выйти</button></li></Group>
  </>
}

function AccountSettings() {
  const { data: session } = authClient.useSession()
  const [name, setName] = useState(session?.user?.name || '')
  const [description, setDescription] = useState('')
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
        setUsername(String(data.profile.username || 'user').replace(/^@/, ''))
      }
    }).catch(() => undefined)
  }, [session?.user?.id])

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setStatus('')
    try {
      const r = await fetch('/api/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ displayName: name, statusText: description }) })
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
      <label className="flex flex-col gap-1.5 text-sm font-medium">Имя и фамилия<input required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className="h-11 rounded-xl border border-border bg-background/60 px-3" /></label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">Описание<textarea maxLength={240} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="rounded-xl border border-border bg-background/60 px-3 py-2" /></label>
      <p className="text-xs text-muted-foreground">Почта аккаунта: {session?.user?.email || 'Не указана'}</p>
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
    {status && <p role="status" className="rounded-2xl bg-primary/10 px-4 py-3 text-sm">{status}</p>}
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
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries([...groups, 'Звук', 'Вибрация', 'Предпросмотр'].map((g) => [g, g !== 'Реакции'])))
  const [dnd, setDnd] = useState(false)
  const toggle = (k: string) => (v: boolean) => setOn((p) => ({ ...p, [k]: v }))

  return (
    <>
      <Group>
        <ToggleRow label="Не беспокоить" checked={dnd} onChange={setDnd} />
        {['Звук', 'Вибрация', 'Предпросмотр'].map((k) => (
          <ToggleRow key={k} label={k} checked={on[k]} onChange={toggle(k)} />
        ))}
      </Group>
      <Group label="Источники">
        {groups.map((k) => (
          <ToggleRow key={k} label={k} checked={on[k]} onChange={toggle(k)} />
        ))}
      </Group>
    </>
  )
}

function PrivacySettings() {
  const fields = [
    ['name','Имя и фамилия'],['avatar','Аватар'],['description','Описание'],['position','Должность и профессия'],
    ['rank','Ранг'],['league','Лига'],['status','Статус сотрудника'],['balance','Баланс: проценты, кубки, изумруды'],
    ['tasks','Список задач и результаты'],['workdays','Рабочие и нерабочие дни'],['leaves','Список отпусков и действующий отпуск'],
    ['fines','Штрафы'],['activity','Моя активность'],['history','История баланса']
  ] as const
  type Key = typeof fields[number][0]
  type Audience = 'employees' | 'boss'
  const [values,setValues] = useState<Record<Key,boolean>>({
    name:true,avatar:true,description:true,position:true,rank:true,league:true,status:true,balance:true,tasks:true,workdays:true,leaves:true,fines:true,activity:true,history:true
  })
  const [audiences,setAudiences] = useState<Record<Key,Audience>>({
    name:'employees',avatar:'employees',description:'employees',position:'employees',rank:'employees',league:'employees',status:'employees',balance:'employees',tasks:'employees',workdays:'employees',leaves:'employees',fines:'employees',activity:'employees',history:'employees'
  })
  const [loading,setLoading] = useState(true)
  const [saving,setSaving] = useState(false)
  const [message,setMessage] = useState('')
  useEffect(() => {
    fetch('/api/profile').then(r=>r.ok?r.json():null).then(data=>{
      const saved=data?.profile?.privacy_settings
      const savedAudiences=data?.profile?.privacy_audiences
      if(saved) setValues(p=>({...p,...saved}))
      if(savedAudiences) setAudiences(p=>({...p,...savedAudiences}))
    }).catch(()=>setMessage('Не удалось загрузить параметры')).finally(()=>setLoading(false))
  },[])
  async function save(nextValues:Record<Key,boolean>, nextAudiences:Record<Key,Audience>) {
    setSaving(true);setMessage('')
    try {
      const r=await fetch('/api/profile',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({privacySettings:nextValues,privacyAudiences:nextAudiences})})
      const data=await r.json()
      if(!r.ok) throw new Error(data.error||'Не удалось сохранить')
      setMessage('Настройки видимости сохранены')
    } catch(e) { setValues(values);setAudiences(audiences);setMessage(e instanceof Error?e.message:'Ошибка сохранения') }
    finally { setSaving(false) }
  }
  function change(key:Key,value:boolean) {
    const next={...values,[key]:value};setValues(next);void save(next,audiences)
  }
  function changeAudience(key:Key,value:Audience) {
    const next={...audiences,[key]:value};setAudiences(next);void save(values,next)
  }
  return <>
    <GlassCard className="p-4 text-sm leading-relaxed text-muted-foreground">
      Для каждого пункта отдельно выбери, показывать ли его, и кому: всем сотрудникам или только боссу команды. Выключенный переключатель скрывает пункт от остальных. В собственном профиле все данные остаются доступны тебе.
    </GlassCard>
    <Group label="Видимость данных профиля">
      {fields.map(([key,label])=><li key={key} className="flex flex-wrap items-center gap-3 px-4 py-3">
        <span className="min-w-0 flex-1 font-medium">{label}</span>
        <Switch label={label} checked={values[key]} onChange={v=>change(key,v)} />
        <select aria-label={`Кто видит: ${label}`} value={audiences[key]} onChange={e=>changeAudience(key,e.target.value as Audience)} disabled={!values[key]} className="w-full rounded-xl border border-border bg-background/60 px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring disabled:opacity-40 sm:w-auto">
          <option value="employees">Сотрудники</option>
          <option value="boss">Босс команды</option>
        </select>
      </li>)}
    </Group>
    {(loading||saving||message) && <p role="status" className="px-1 text-xs text-muted-foreground">{loading?'Загружаем настройки…':saving?'Сохраняем…':message}</p>}
    <GlassCard className="p-4 text-xs leading-relaxed text-muted-foreground">Изменения сохраняются автоматически. Настройка аудитории применяется к профилям сотрудников при следующем открытии или обновлении профиля.</GlassCard>
  </>
}

function DataSettings() {
  const [cache, setCache] = useState(412)
  const [auto, setAuto] = useState({ photo: true, video: false, docs: true })
  return (
    <>
      <GlassCard className="flex flex-col gap-3 p-5">
        <div className="flex items-baseline justify-between">
          <span className="font-semibold">Использование памяти</span>
          <span className="text-sm text-muted-foreground tabular-nums">{(cache + 1240).toLocaleString('ru-RU')} МБ</span>
        </div>
        <div className="flex h-3 overflow-hidden rounded-full bg-foreground/10" aria-hidden>
          <div className="bg-primary" style={{ width: '48%' }} />
          <div className="bg-accent transition-all" style={{ width: `${(cache / 1652) * 100}%` }} />
        </div>
        <div className="flex gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-primary" />Загруженные файлы</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-accent" />Кэш {cache} МБ</span>
        </div>
        <button
          type="button"
          disabled={cache === 0}
          onClick={() => setCache(0)}
          className="mt-1 h-11 rounded-full bg-primary text-sm font-semibold text-primary-foreground transition active:scale-[0.98] disabled:opacity-50"
        >
          {cache === 0 ? 'Кэш очищен' : 'Очистить кэш'}
        </button>
      </GlassCard>
      <Group label="Автозагрузка">
        <ToggleRow label="Фотографии" checked={auto.photo} onChange={(v) => setAuto((p) => ({ ...p, photo: v }))} />
        <ToggleRow label="Видео" checked={auto.video} onChange={(v) => setAuto((p) => ({ ...p, video: v }))} />
        <ToggleRow label="Документы" checked={auto.docs} onChange={(v) => setAuto((p) => ({ ...p, docs: v }))} />
      </Group>
      <Group>
        <NavRow label="Настройки хранения" />
      </Group>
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
