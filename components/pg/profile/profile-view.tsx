'use client'

import { useEffect, useState } from 'react'
import { CalendarDays, CheckCircle2, Clock3, Gem, ShieldAlert, Sparkles, Trophy, Wallet, X, Infinity as InfinityIcon, BriefcaseBusiness, Crown } from 'lucide-react'
import { authClient } from '@/lib/auth/client'
import { Avatar, GlassCard, SectionLabel } from '../ui'

type ProfileData = {
  userId: string
  displayName: string
  username?: string | null
  avatarUrl?: string | null
  description?: string | null
  profession?: string[]
  position?: string | null
  rank?: string | null
  league?: string | null
  leagueLevel?: string | null
  status?: string | null
  isBoss?: boolean
  balance?: { percent: number; cups: number; emeralds: number; unlimited?: boolean } | null
  workdays?: { working: number; nonWorking: number; leave: number } | null
  tasks?: { completed: number; assigned: number; items: Array<{id:string;title:string;status:string;reviewed_at?:string|null;due_at?:string|null}> } | null
  leaves?: Array<{id:string;startDate:string;endDate:string;reason:string;status:string;active:boolean;created_at:string}> | null
  fines?: Array<{ id: string; note: string; created_at: string; cups_delta: number; percent_delta: number }> | null
  activity?: Array<{ id: string; entry_type: string; note: string; created_at: string; cups_delta: number; percent_delta: number; fruits_delta: number }> | null
  history?: Array<{ id: string; entry_type: string; note: string; created_at: string; cups_delta: number; percent_delta: number; fruits_delta: number }> | null
}
const number = (v: number) => Number(v || 0).toLocaleString('ru-RU')
const date = (v: string) => new Date(v + (v.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })

export function ProfileView() {
  const { data: session } = authClient.useSession()
  if (!session?.user?.id) return <div className="p-6 text-sm text-muted-foreground">Загружаем аккаунт…</div>
  return <EmployeeProfile userId={session.user.id} own />
}

export function ProfileOverlay({ userId, onClose }: { userId: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[80] flex items-stretch justify-center bg-background/70 p-0 backdrop-blur-xl sm:p-5" role="dialog" aria-modal="true" aria-label="Профиль сотрудника">
      <div className="relative h-full w-full max-w-3xl overflow-hidden sm:rounded-[2rem] sm:border sm:border-glass-border sm:shadow-2xl">
        <button type="button" onClick={onClose} aria-label="Закрыть профиль" className="absolute top-3 right-3 z-20 flex size-10 items-center justify-center rounded-full bg-background/80 shadow-lg backdrop-blur"><X className="size-5" /></button>
        <EmployeeProfile userId={userId} />
      </div>
    </div>
  )
}

function EmployeeProfile({ userId, own = false }: { userId: string; own?: boolean }) {
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    setLoading(true); setError('')
    fetch(`/api/public-profile?userId=${encodeURIComponent(userId)}`, { cache: 'no-store' })
      .then(async (r) => { const data = await r.json(); if (!r.ok) throw new Error(data.error || 'Не удалось загрузить профиль'); return data.profile as ProfileData })
      .then((data) => { if (alive) setProfile(data) })
      .catch((e) => { if (alive) setError(e instanceof Error ? e.message : 'Ошибка загрузки') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [userId])

  return (
    <div className="no-scrollbar h-full overflow-y-auto px-4 pt-[max(env(safe-area-inset-top),1.25rem)] pb-28 lg:px-8 lg:pb-10">
      <div className="mx-auto flex max-w-3xl flex-col gap-5">
        <header className="pt-2">
          <p className="text-sm font-semibold tracking-wide text-primary">{own ? 'ЛИЧНЫЙ КАБИНЕТ' : 'ПРОФИЛЬ СОТРУДНИКА'}</p>
          <h1 className="font-display mt-1 text-3xl font-bold tracking-tight">{own ? 'Мой профиль' : 'Профиль'}</h1>
        </header>
        {loading ? <GlassCard className="p-6 text-sm text-muted-foreground">Загружаем данные сотрудника…</GlassCard> : error ? <GlassCard className="p-6 text-sm text-destructive">{error}</GlassCard> : profile ? <>
          <GlassCard className="flex items-center gap-4 p-5">
            <span className="relative inline-flex size-[76px] shrink-0 overflow-hidden rounded-full bg-primary/10">{profile.avatarUrl ? <img src={profile.avatarUrl} alt="" className="size-full object-cover" /> : <span className="flex size-full items-center justify-center text-xl font-semibold text-primary">{(profile.displayName || 'С').split(/\s+/).slice(0,2).map((x) => x[0]).join('').toUpperCase()}</span>}<span className="absolute right-0 bottom-0 size-3.5 rounded-full border-2 border-background bg-primary" /></span>
            <div className="min-w-0 flex-1">
              <h2 className="truncate font-display text-2xl font-bold">{profile.displayName}</h2>
              {profile.username && <p className="text-sm text-primary">{profile.username}</p>}
              {profile.position && <p className="mt-1 text-sm text-muted-foreground">{profile.position}</p>}
              <p className="mt-1 flex items-center gap-1.5 text-sm font-medium"><BriefcaseBusiness className="size-4 text-primary" />Ранг: {profile.rank || 'Не назначен'}</p>
              {profile.league && <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-primary"><Trophy className="size-4" />Лига: {profile.league}{profile.leagueLevel ? ` · ${profile.leagueLevel}` : ''}</p>}
              {profile.status && <p className="mt-1 text-xs text-muted-foreground">{profile.status}</p>}
              {profile.description && <p className="mt-2 text-sm leading-relaxed">{profile.description}</p>}
            </div>
          </GlassCard>

          <section>
            <SectionLabel>Мой баланс</SectionLabel>
            {profile.balance ? <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <Balance icon={Wallet} label="Проценты" value={profile.balance.unlimited ? '∞' : `${number(profile.balance.percent)}%`} infinite={profile.balance.unlimited} />
              <Balance icon={Trophy} label="Кубки" value={number(profile.balance.cups)} />
              <Balance icon={Gem} label="Изумруды" value={profile.balance.unlimited ? '∞' : number(profile.balance.emeralds)} infinite={profile.balance.unlimited} />
            </div> : <PrivateNotice />}
          </section>

          <section>
            <SectionLabel>Рабочая деятельность</SectionLabel>
            {profile.workdays ? <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <Metric icon={CalendarDays} label="Рабочих дней" value={number(profile.workdays.working)} />
              <Metric icon={Clock3} label="Нерабочих дней" value={number(profile.workdays.nonWorking)} />
              <Metric icon={CalendarDays} label="Дней в отпуске" value={number(profile.workdays.leave)} />
            </div> : <PrivateNotice />}
          </section>

          <section>
            <SectionLabel>Отпуска</SectionLabel>
            {profile.leaves ? profile.leaves.length ? <GlassCard className="divide-y divide-border overflow-hidden">
              {profile.leaves.map((leave) => <div key={leave.id} className="px-4 py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{date(leave.startDate)} — {date(leave.endDate)}</p>
                  <span className={leave.active ? 'rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary' : 'rounded-full bg-foreground/5 px-2.5 py-1 text-xs text-muted-foreground'}>{leave.active ? 'Отпуск действует сейчас' : leave.status === 'approved' ? 'Одобрен' : leave.status === 'pending' ? 'Ожидает решения' : leave.status === 'rejected' ? 'Отклонён' : 'Завершён'}</span>
                </div>
                {leave.reason && <p className="mt-1 text-sm text-muted-foreground">{leave.reason}</p>}
              </div>)}
            </GlassCard> : <GlassCard className="p-4 text-sm text-muted-foreground">Заявок на отпуск пока нет</GlassCard> : <PrivateNotice />}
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
            {profile.fines ? profile.fines.length ? <GlassCard className="divide-y divide-border overflow-hidden">{profile.fines.map((item) => <EventRow key={item.id} item={item} warning />)}</GlassCard> : <GlassCard className="p-4 text-sm text-muted-foreground">Штрафов в истории не найдено</GlassCard> : <PrivateNotice />}
          </section>

          <section>
            <SectionLabel>Моя активность</SectionLabel>
            {profile.activity ? profile.activity.length ? <GlassCard className="divide-y divide-border overflow-hidden">{profile.activity.map((item) => <EventRow key={item.id} item={item} />)}</GlassCard> : <GlassCard className="p-4 text-sm text-muted-foreground">Пока нет событий для отображения</GlassCard> : <PrivateNotice />}
          </section>

          <section>
            <SectionLabel>История баланса</SectionLabel>
            {profile.history ? profile.history.length ? <GlassCard className="divide-y divide-border overflow-hidden">{profile.history.map((item) => <EventRow key={item.id} item={item} />)}</GlassCard> : <GlassCard className="p-4 text-sm text-muted-foreground">История пока пуста</GlassCard> : <PrivateNotice />}
          </section>
        </> : null}
      </div>
    </div>
  )
}

function Balance({ icon: Icon, label, value, infinite = false }: { icon: typeof Wallet; label: string; value: string; infinite?: boolean }) {
  return <GlassCard className="min-w-0 p-3 sm:p-4"><div className="mb-2 flex items-center gap-2"><Icon className="size-5 text-primary" />{infinite && <InfinityIcon className="size-4 text-primary" />}</div><p className="font-display truncate text-xl font-bold tabular-nums sm:text-2xl">{value}</p><p className="mt-1 text-xs text-muted-foreground">{label}</p></GlassCard>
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
    </div>
  </div>
}
