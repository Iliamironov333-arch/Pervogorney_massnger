'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, CalendarCheck, CheckCircle2, Medal, Trophy, Users, Crown } from 'lucide-react'
import { Avatar, GlassCard } from '../ui'
import { ProfileOverlay } from '../profile/profile-view'

type Employee = {
  userId: string
  name: string
  avatarUrl: string | null
  profession: string[]
  cups: number
  workPercent: number
  emeralds: number
  fruits: number
  rank: string | null
  league: string
  leagueLevel: string
  completedTasksTotal: number
  weeklyWorkdays?: number
  activityLabel?: string
  completedTasksWeek?: number
  finesWeek?: number
}

type WeeklyWinner = Employee & {
  weeklyWorkdays: number
  activityAverage: number
  activityLabel: string
  completedTasksWeek: number
  finesWeek: number
  weeklyFruits: number
  weeklyCups: number
  weeklyPercent: number
  score: number
}

type EmployeesData = {
  weekStart: string
  weekEnd: string
  stats: {
    employeeCount: number
    totalWorkdays: number
    weeklyTasksCompleted: number
    averageActivity: number
    averageActivityLabel: string
  }
  podium: WeeklyWinner[]
  employees: Employee[]
}

const fmt = (value: number) => Number(value || 0).toLocaleString('ru-RU')
const dateFmt = (value: string) => new Date(value + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })

export function EmployeesView() {
  const [data, setData] = useState<EmployeesData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [profileUserId, setProfileUserId] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/company-employees', { cache: 'no-store' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Не удалось загрузить сотрудников')
      setData(result as EmployeesData)
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Ошибка загрузки')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => void load(), 60_000)
    window.addEventListener('focus', load)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', load)
    }
  }, [load])

  const employees = useMemo(() => [...(data?.employees || [])].sort((a, b) => b.cups - a.cups || a.name.localeCompare(b.name, 'ru')), [data])
  const podium = data?.podium || []

  const winnerCard = (place: number, height: string, award: string) => {
    const winner = podium[place - 1]
    const tones = place === 1
      ? { icon: 'text-amber-500', base: 'from-amber-300/70 to-yellow-500/30', label: 'Золото' }
      : place === 2
        ? { icon: 'text-slate-400', base: 'from-slate-300/60 to-slate-500/25', label: 'Серебро' }
        : { icon: 'text-orange-700', base: 'from-orange-400/60 to-amber-800/20', label: 'Бронза' }
    return (
      <button
        key={place}
        type="button"
        disabled={!winner}
        onClick={() => winner && setProfileUserId(winner.userId)}
        className="flex min-w-0 flex-1 flex-col items-center justify-end text-center disabled:cursor-default"
      >
        <div className="mb-2 flex min-h-[112px] flex-col items-center justify-end gap-1">
          {winner ? <>
            <Avatar initials={winner.name.split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase()} tone="accent" size={54} src={winner.avatarUrl || undefined} />
            <span className="max-w-full truncate text-xs font-bold">{winner.name}</span>
            <span className="text-[10px] font-semibold text-foreground">Оценка {Math.min(5, Math.max(1, 1 + winner.score / 100)).toFixed(2).replace('.', ',')} / 5</span><span className="text-[10px] text-muted-foreground">{fmt(winner.score)} баллов</span><span className="text-[10px] text-muted-foreground">{winner.weeklyWorkdays} дн. · {winner.activityLabel}</span><span className="text-[10px] text-muted-foreground">{winner.completedTasksWeek} задач · {winner.finesWeek} штрафов</span><span className="text-[10px] text-muted-foreground">Зарплата: {fmt(winner.weeklyFruits)} фр. · {fmt(winner.weeklyCups)} куб. · {fmt(winner.weeklyPercent)}%</span>
          </> : <span className="text-xs text-muted-foreground">Пока пусто</span>}
        </div>
        <div className={`flex w-full flex-col items-center justify-center rounded-t-2xl bg-gradient-to-b ${tones.base} ${height} border border-white/30 shadow-inner`}>
          {place === 1 ? <Crown className="mb-1 size-7 text-amber-600" /> : <Medal className={`mb-1 size-7 ${tones.icon}`} />}
          <span className="text-2xl font-black">{place}</span>
          <span className="text-[10px] font-bold uppercase tracking-wider">{tones.label}</span>
        </div>
        <span className="mt-2 text-[10px] leading-snug text-muted-foreground">{award}</span>
      </button>
    )
  }

  return (
    <section className="flex flex-col gap-4">
      <header className="glass glass-sheen rounded-3xl p-4">
        <h2 className="text-xl font-bold">Сотрудники</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Еженедельная активность · {data ? `${dateFmt(data.weekStart)} — ${dateFmt(data.weekEnd)}` : 'загрузка периода'}
        </p>
      </header>

      {loading && !data ? <GlassCard className="p-6 text-sm text-muted-foreground">Загружаем рейтинг сотрудников…</GlassCard> : null}
      {error ? <GlassCard className="p-4 text-sm text-destructive">{error}</GlassCard> : null}
      {data ? <>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <GlassCard className="p-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><Activity className="size-4 text-primary" />Средняя активность</div>
            <p className="mt-2 font-display text-2xl font-bold">{data.stats.averageActivityLabel}</p>
            <p className="mt-1 text-xs text-muted-foreground">{data.stats.averageActivity.toFixed(2).replace('.', ',')} из 3 баллов</p>
          </GlassCard>
          <GlassCard className="p-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><Users className="size-4 text-primary" />Всего сотрудников</div>
            <p className="mt-2 font-display text-2xl font-bold tabular-nums">{fmt(data.stats.employeeCount)}</p>
            <p className="mt-1 text-xs text-muted-foreground">В штате компании</p>
          </GlassCard>
          <GlassCard className="p-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="size-4 text-primary" />Выполнено задач</div>
            <p className="mt-2 font-display text-2xl font-bold tabular-nums">{fmt(data.stats.weeklyTasksCompleted)}</p>
            <p className="mt-1 text-xs text-muted-foreground">Только за эту неделю</p>
          </GlassCard>
        </div>

        <GlassCard className="overflow-hidden p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div><h3 className="text-lg font-bold">Пьедестал недели</h3><p className="text-xs text-muted-foreground">Места рассчитываются по общей активности</p></div>
            <Trophy className="size-6 text-amber-500" />
          </div>
          <div className="mt-5 flex items-end gap-2 sm:gap-4">
            {winnerCard(2, 'h-24', '2 фрукта · +10%')}
            {winnerCard(1, 'h-36', '3 фрукта · 20 изумрудов')}
            {winnerCard(3, 'h-24', '1 фрукт')}
          </div>
          <div className="mt-4 rounded-2xl bg-foreground/5 p-3 text-xs text-muted-foreground">
            В рейтинг входят рабочие дни, уровень активности, зарплата по профессии, выполненные задачи и штрафы текущей недели. Прошлые недели не учитываются.
          </div>
        </GlassCard>

        <section className="glass glass-sheen rounded-3xl p-4">
          <div className="flex items-center justify-between gap-2"><div><h3 className="text-lg font-bold">Все сотрудники</h3><p className="text-xs text-muted-foreground">Сортировка по количеству кубков</p></div><CalendarCheck className="size-5 text-primary" /></div>
          {employees.length ? <div className="mt-3 divide-y divide-border/70">
            {employees.map((employee) => (
              <button key={employee.userId} type="button" onClick={() => setProfileUserId(employee.userId)} className="flex w-full items-center gap-3 py-3 text-left transition hover:bg-foreground/5">
                <Avatar initials={employee.name.split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase()} tone="accent" size={48} src={employee.avatarUrl || undefined} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{employee.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{employee.profession.join(', ')}</p>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">{employee.league}{employee.leagueLevel ? ` · ${employee.leagueLevel}` : ''} · {employee.rank || 'Без ранга'}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{fmt(employee.completedTasksTotal)} задач всего · {fmt(employee.workPercent)}% · {fmt(employee.cups)} куб. · {fmt(employee.emeralds)} изум.</p><p className="mt-1 text-[11px] text-muted-foreground">Эта неделя: {employee.weeklyWorkdays || 0} рабочих дн. · {employee.activityLabel || 'Нет данных'} · {employee.completedTasksWeek || 0} задач · {employee.finesWeek || 0} штрафов</p>
                </div>
                <span className="text-xs font-semibold text-primary">Профиль →</span>
              </button>
            ))}
          </div> : <p className="mt-4 rounded-2xl bg-foreground/5 p-4 text-sm text-muted-foreground">Пока нет сотрудников для отображения.</p>}
        </section>
      </> : null}

      {profileUserId ? <ProfileOverlay userId={profileUserId} onClose={() => setProfileUserId(null)} /> : null}
    </section>
  )
}
