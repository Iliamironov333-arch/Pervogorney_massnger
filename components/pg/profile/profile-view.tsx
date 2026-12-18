'use client'

import { useEffect, useState } from 'react'
import { CalendarDays, CheckCircle2, Clock3, Gem, ShieldAlert, Sparkles, Trophy, Wallet, X } from 'lucide-react'
import { authClient } from '@/lib/auth/client'
import { Avatar, GlassCard, SectionLabel } from '../ui'

type ProfileData = {
  userId: string
  displayName: string
  subscriptions?: { pro:boolean; gold:boolean; gamePass:boolean }
  username?: string | null
  avatarUrl?: string | null
  description?: string | null
  phone?: string | null
  profileVideoUrl?: string | null
  contactWebsite?: string | null
  contactLocation?: string | null
  businessEnabled?: boolean
  businessHours?: string | null
  profession?: string[]
  position?: string | null
  rank?: string | null
  league?: string | null
  leagueLevel?: string | null
  status?: string | null
  balance?: { percent: number | string; cups: number | string; emeralds: number | string } | null
  workdays?: { working: number; nonWorking: number; leave: number } | null
  tasks?: { completed: number; assigned: number; items: Array<{id:string;title:string;status:string;reviewed_at?:string|null;due_at?:string|null}> } | null
  fines?: Array<{ id: string; note: string; created_at: string; cups_delta: number; percent_delta: number }> | null
  history?: Array<{ id: string; entry_type: string; note: string; created_at: string; cups_delta: number; percent_delta: number; fruits_delta: number; emeralds_delta?: number }> | null
}
const number = (v: number | string) => v === '∞' ? '∞' : Number(v || 0).toLocaleString('ru-RU')
const date = (v: string) => new Date(v).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })

export function ProfileView() {
  const [userId, setUserId] = useState<string | null>(null)
  const [loadingAccount, setLoadingAccount] = useState(true)
  const [accountError, setAccountError] = useState('')

  useEffect(() => {
    let alive = true
    const loadAccount = async () => {
      setLoadingAccount(true)
      setAccountError('')
      try {
        // Resolve the signed-in account through the same server-authenticated API used by the platform.
        const response = await fetch('/api/profile', { cache: 'no-store' })
        const data = await response.json()
        const id = typeof data?.profile?.user_id === 'string' ? data.profile.user_id : ''
        if (!response.ok || !id) throw new Error(data?.error || 'Не удалось определить аккаунт')
        if (alive) setUserId(id)
      } catch (error) {
        if (alive) setAccountError(error instanceof Error ? error.message : 'Не удалось загрузить аккаунт')
      } finally {
        if (alive) setLoadingAccount(false)
      }
    }
    void loadAccount()
    return () => { alive = false }
  }, [])

  if (loadingAccount) return <div className="p-6 text-sm text-muted-foreground">Загружаем аккаунт…</div>
  if (!userId) return <div className="p-6 text-sm text-muted-foreground"><p>{accountError || 'Не удалось открыть аккаунт'}</p><button type="button" onClick={() => window.location.reload()} className="mt-3 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Повторить</button></div>
  return <EmployeeProfile userId={userId} own />
}

export function ProfileOverlay({ userId, onClose }: { userId: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[80] flex items-stretch justify-center bg-background/70 p-0 backdrop-blur-xl sm:p-5" role="dialog" aria-modal="true" aria-label="Профиль сотрудника">
      <div className="relative h-full w-full max-w-3xl overflow-hidden sm:rounded-[2rem] sm:border sm:border-glass-border sm:shadow-2xl">
        <button type="button" onClick={onClose} aria-label="Закрыть профиль" className="absolute top-3 right-3 z-20 flex size-10 items-center justify-center rounded-full bg-background/80 shadow-lg backdrop-blur">
          <X className="size-5" />
        </button>
        <EmployeeProfile userId={userId} />
      </div>
    </div>
  )
}

function EmployeeProfile({ userId, own = false }: { userId: string; own?: boolean }) {
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [gallery, setGallery] = useState<Array<{id:string;mediaUrl:string;mediaType:'image'|'video';caption:string}>>([])
  const [blocked, setBlocked] = useState(false)
  const [blockBusy, setBlockBusy] = useState(false)
  useEffect(() => {
    let alive = true
    let firstLoad = true
    const load = () => {
      if (firstLoad) setLoading(true)
      fetch(`/api/public-profile?userId=${encodeURIComponent(userId)}`, { cache: 'no-store' })
        .then(async (r) => { const data = await r.json(); if (!r.ok) throw new Error(data.error || 'Не удалось загрузить профиль'); return data.profile as ProfileData })
        .then(async (data) => {
          if (!alive) return
          setProfile(data); setError('')
          // The main profile must render independently from optional gallery and block-list requests.
          setLoading(false)
          firstLoad = false
          const [mediaResponse, blocksResponse] = await Promise.all([
            fetch(`/api/profile/gallery?userId=${encodeURIComponent(userId)}`,{cache:'no-store'}),
            own ? Promise.resolve(null) : fetch('/api/blocked-users',{cache:'no-store'})
          ])
          if (mediaResponse.ok) { const media=await mediaResponse.json(); if(alive)setGallery(Array.isArray(media.items)?media.items:[]) }
          if (blocksResponse?.ok) { const blocks=await blocksResponse.json(); if(alive)setBlocked((blocks.users||[]).some((item:any)=>item.userId===userId)) }
        })
        .catch((e) => { if (alive && firstLoad) setError(e instanceof Error ? e.message : 'Ошибка загрузки') })
        .finally(() => { if (alive) { setLoading(false); firstLoad = false } })
    }
    load()
    const timer = window.setInterval(load, 15000)
    window.addEventListener('focus', load)
    return () => { alive = false; window.clearInterval(timer); window.removeEventListener('focus', load) }
  }, [userId])

  async function toggleBlock() {
    setBlockBusy(true)
    try {
      const response=await fetch('/api/blocked-users',{method:blocked?'DELETE':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({userId})})
      const data=await response.json()
      if(!response.ok)throw new Error(data.error||'Не удалось изменить чёрный список')
      setBlocked(!blocked)
    } catch(e) { setError(e instanceof Error?e.message:'Не удалось изменить чёрный список') }
    finally { setBlockBusy(false) }
  }

  return (
    <div className="no-scrollbar h-full overflow-y-auto px-4 pt-[max(env(safe-area-inset-top),1.25rem)] pb-28 lg:px-8 lg:pb-10">
      <div className="mx-auto flex max-w-3xl flex-col gap-5">
        <header className="pt-2">
          <p className="text-sm font-semibold tracking-wide text-primary">{own ? 'ЛИЧНЫЙ КАБИНЕТ' : 'ПРОФИЛЬ СОТРУДНИКА'}</p>
          <h1 className="font-display mt-1 text-3xl font-bold tracking-tight">{own ? 'Мой профиль' : 'Профиль'}</h1>
        </header>
        {loading ? <GlassCard className="p-6 text-sm text-muted-foreground">Загружаем данные сотрудника…</GlassCard> : error ? <GlassCard className="p-6 text-sm text-destructive">{error}</GlassCard> : profile ? <>
          <GlassCard className="flex items-center gap-4 p-5">
            <Avatar initials={(profile.displayName || 'С').split(/\s+/).slice(0,2).map((x) => x[0]).join('').toUpperCase()} tone="accent" size={76} online src={profile.avatarUrl} />
            <div className="min-w-0 flex-1">
              <h2 className="truncate font-display text-2xl font-bold">{profile.displayName}</h2>
              {profile.subscriptions && (profile.subscriptions.pro || profile.subscriptions.gold || profile.subscriptions.gamePass) ? <div className="mt-2 flex flex-wrap gap-1.5">{profile.subscriptions.pro?<span className="inline-flex items-center gap-1 rounded-full bg-sky-500/10 px-2.5 py-1 text-[10px] font-bold text-sky-600"><Gem className="size-3"/>PRO</span>:null}{profile.subscriptions.gold?<span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-[10px] font-bold text-amber-700"><Trophy className="size-3"/>Золотогорный</span>:null}{profile.subscriptions.gamePass?<span className="inline-flex items-center gap-1 rounded-full bg-violet-500/10 px-2.5 py-1 text-[10px] font-bold text-violet-600"><Sparkles className="size-3"/>Game Pass</span>:null}</div>:null}
              {profile.username && <p className="text-sm text-primary">{profile.username}</p>}
              {profile.position && <p className="mt-1 text-sm text-muted-foreground">{profile.position}</p>}
              {profile.status && <p className="mt-1 text-xs text-muted-foreground">{profile.status}</p>}
              {profile.description && <p className="mt-2 text-sm leading-relaxed">{profile.description}</p>}
              {profile.phone && <p className="mt-1 text-sm text-muted-foreground">Телефон: {profile.phone}</p>}
              {profile.contactWebsite && <a href={profile.contactWebsite} target="_blank" rel="noreferrer" className="mt-1 block text-sm text-primary underline">Веб-сайт</a>}
              {profile.contactLocation && <p className="mt-1 text-sm text-muted-foreground">Местоположение: {profile.contactLocation}</p>}
              {profile.businessEnabled && profile.businessHours ? <div className="mt-3 rounded-xl bg-primary/5 p-3"><p className="text-xs font-semibold uppercase tracking-wide text-primary">Часы работы</p><p className="mt-1 whitespace-pre-line text-sm">{profile.businessHours}</p></div> : null}
              {!own ? <button type="button" disabled={blockBusy} onClick={()=>void toggleBlock()} className="mt-3 rounded-full border border-border px-3 py-2 text-xs font-semibold text-foreground disabled:opacity-50">{blockBusy?'Сохраняем…':blocked?'Разблокировать пользователя':'Заблокировать пользователя'}</button> : null}
            </div>
          </GlassCard>
          {profile.profileVideoUrl ? <section><SectionLabel>Видео профиля</SectionLabel><GlassCard className="overflow-hidden p-2"><video src={profile.profileVideoUrl} controls playsInline className="max-h-80 w-full rounded-2xl bg-black"/></GlassCard></section> : null}
          {gallery.length ? <section><SectionLabel>Галерея</SectionLabel><div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{gallery.map(item=><div key={item.id} className="overflow-hidden rounded-2xl bg-foreground/5">{item.mediaType==='video'?<video src={item.mediaUrl} controls playsInline className="aspect-square w-full object-cover"/>:<img src={item.mediaUrl} alt={item.caption||'Фото профиля'} className="aspect-square w-full object-cover"/>}</div>)}</div></section> : null}

          <section>
            <SectionLabel>Положение в компании</SectionLabel>
            <div className="grid grid-cols-2 gap-3">
              <GlassCard className="p-4"><p className="text-xs font-semibold tracking-wide text-muted-foreground">МОЯ ЛИГА</p><p className="mt-2 font-display text-lg font-bold">{profile.league || 'Пока не определена'}</p><p className="mt-1 text-xs text-muted-foreground">{profile.leagueLevel ? `Уровень: ${profile.leagueLevel}` : 'Текущая лига'}</p></GlassCard>
              <GlassCard className="p-4"><p className="text-xs font-semibold tracking-wide text-muted-foreground">МОЙ РАНГ</p><p className="mt-2 font-display text-lg font-bold">{profile.rank || 'Не назначен'}</p><p className="mt-1 text-xs text-muted-foreground">Служебное положение</p></GlassCard>
            </div>
          </section>

          <section>
            <SectionLabel>Мой баланс</SectionLabel>
            {profile.balance ? <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <Balance icon={Wallet} label="Проценты" value={`${number(profile.balance.percent)}%`} />
              <Balance icon={Trophy} label="Кубки" value={number(profile.balance.cups)} />
              <Balance icon={Gem} label="Изумруды" value={number(profile.balance.emeralds)} />
            </div> : <PrivateNotice />}
          </section>

          <section>
            <SectionLabel>Рабочая деятельность</SectionLabel>
            {profile.workdays ? <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <Metric icon={CalendarDays} label="Рабочих дней" value={number(profile.workdays.working)} />
              <Metric icon={Clock3} label="Нерабочих дней" value={number(profile.workdays.nonWorking)} />
              <Metric icon={CalendarDays} label="Отпуск" value={number(profile.workdays.leave)} />
            </div> : <PrivateNotice />}
          </section>

          <section>
            <SectionLabel>Задачи</SectionLabel>
            {profile.tasks ? <div className="flex flex-col gap-3">
              <GlassCard className="flex items-center gap-4 p-4">
                <CheckCircle2 className="size-8 text-primary" />
                <div className="flex-1"><p className="font-semibold">Выполнено задач</p><p className="text-sm text-muted-foreground">Из назначенных сотруднику</p></div>
                <strong className="font-display text-2xl tabular-nums">{number(profile.tasks.completed)}</strong>
              </GlassCard>
              {profile.tasks.items.length ? <GlassCard className="divide-y divide-border overflow-hidden">
                {profile.tasks.items.map(task=><div key={task.id} className="flex items-center gap-3 px-4 py-3">
                  <CheckCircle2 className={task.status==='completed'?'size-5 text-primary':'size-5 text-muted-foreground'} />
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{task.title}</p><p className="text-xs text-muted-foreground">{task.status==='completed'?'Выполнена':task.status==='submitted'?'На проверке':task.status==='overdue'?'Просрочена':task.status==='rejected'?'Не принята':'В работе'}</p></div>
                </div>)}
              </GlassCard> : <GlassCard className="p-4 text-sm text-muted-foreground">Задач пока нет</GlassCard>}
            </div> : <PrivateNotice />}
          </section>

          <section>
            <SectionLabel>Штрафы</SectionLabel>
            {profile.fines ? profile.fines.length ? <GlassCard className="divide-y divide-border overflow-hidden">
              {profile.fines.map((item) => <EventRow key={item.id} item={item} warning />)}
            </GlassCard> : <GlassCard className="p-4 text-sm text-muted-foreground">Штрафов в истории не найдено</GlassCard> : <PrivateNotice />}
          </section>

          <section>
            <SectionLabel>История баланса</SectionLabel>
            {profile.history ? profile.history.length ? <GlassCard className="divide-y divide-border overflow-hidden">
              {profile.history.map((item) => <EventRow key={item.id} item={item} />)}
            </GlassCard> : <GlassCard className="p-4 text-sm text-muted-foreground">История пока пуста</GlassCard> : <PrivateNotice />}
          </section>
        </> : null}
      </div>
    </div>
  )
}

function Balance({ icon: Icon, label, value }: { icon: typeof Wallet; label: string; value: string }) {
  return <GlassCard className="min-w-0 p-3 sm:p-4"><Icon className="mb-2 size-5 text-primary" /><p className="font-display truncate text-xl font-bold tabular-nums sm:text-2xl">{value}</p><p className="mt-1 text-xs text-muted-foreground">{label}</p></GlassCard>
}
function Metric({ icon: Icon, label, value }: { icon: typeof CalendarDays; label: string; value: string }) {
  return <GlassCard className="min-w-0 p-3 sm:p-4"><Icon className="mb-2 size-5 text-primary" /><p className="font-display text-xl font-bold tabular-nums sm:text-2xl">{value}</p><p className="mt-1 text-xs leading-snug text-muted-foreground">{label}</p></GlassCard>
}
function PrivateNotice() { return <GlassCard className="p-4 text-sm text-muted-foreground">Сотрудник скрыл эту информацию в настройках приватности</GlassCard> }
function EventRow({ item, warning = false }: { item: NonNullable<ProfileData['history']>[number]; warning?: boolean }) {
  return <div className="flex items-start gap-3 px-4 py-3.5">
    {warning ? <ShieldAlert className="mt-0.5 size-5 text-destructive" /> : <Sparkles className="mt-0.5 size-5 text-primary" />}
    <div className="min-w-0 flex-1"><p className="font-medium">{item.note || item.entry_type}</p><p className="mt-0.5 text-xs text-muted-foreground">{date(item.created_at)}</p></div>
    <div className="text-right text-xs tabular-nums">
      {item.cups_delta ? <p>{item.cups_delta > 0 ? '+' : ''}{number(item.cups_delta)} куб.</p> : null}
      {item.percent_delta ? <p>{item.percent_delta > 0 ? '+' : ''}{number(item.percent_delta)}%</p> : null}
      {item.fruits_delta ? <p>{item.fruits_delta > 0 ? '+' : ''}{number(item.fruits_delta)} фрукт.</p> : null}
      {item.emeralds_delta ? <p>{item.emeralds_delta > 0 ? '+' : ''}{number(item.emeralds_delta)} изум.</p> : null}
    </div>
  </div>
}
