'use client'

import { useEffect, useState } from 'react'
import {
  Activity, ArrowDownRight, ArrowUpRight, CheckCircle2, Clock3,
  ShieldAlert, Trophy, UserRound, Users, Wallet,
} from 'lucide-react'
import { ProfileOverlay } from '../profile/profile-view'

type Person = {
  userId: string
  name: string
  avatarUrl?: string | null
  assigned: number
  completed: number
  submitted: number
  fines: number
  workdays: number
  missedDays: number
  salaryThisWeek: number
  salaryPreviousWeek: number
  tasksThisWeek: number
  completedThisWeek: number
  tasksPreviousWeek: number
  completedPreviousWeek: number
  finesThisWeek: number
  finesPreviousWeek: number
  workdaysThisWeek: number
  isOwner?: boolean
}

type Summary = {
  employees: number
  assigned: number
  completed: number
  submitted: number
  fines: number
  workdays: number
  missedDays: number
  tasksThisWeek: number
  completedThisWeek: number
  tasksPreviousWeek: number
  completedPreviousWeek: number
  finesThisWeek: number
  finesPreviousWeek: number
  activeEmployeesThisWeek: number
  salaryThisWeek: number
  salaryPreviousWeek: number
}

const number = (value: number) => value.toLocaleString('ru-RU')
const signed = (value: number) => value > 0 ? '+' + number(value) : number(value)

function TrendLine({ label, current, previous, lowerIsBetter = false }: {
  label: string
  current: number
  previous: number
  lowerIsBetter?: boolean
}) {
  const delta = current - previous
  const isPositive = lowerIsBetter ? delta < 0 : delta > 0
  const Icon = delta > 0 ? ArrowUpRight : delta < 0 ? ArrowDownRight : Activity
  const description = delta === 0
    ? 'без изменений'
    : lowerIsBetter
      ? delta < 0 ? 'стало меньше' : 'стало больше'
      : delta > 0 ? 'стало больше' : 'стало меньше'

  return (
    <div className="flex items-center gap-3 rounded-2xl bg-background/45 p-3">
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${delta === 0 ? 'bg-muted text-muted-foreground' : isPositive ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'}`}>
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs text-muted-foreground">{description} по сравнению с предыдущими 7 днями</span>
      </span>
      <strong className="shrink-0 text-sm tabular-nums">{delta === 0 ? '0' : signed(delta)}</strong>
    </div>
  )
}

export function CompanyStatisticsView() {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<string | null>(null)

  async function load() {
    try {
      const response = await fetch('/api/company-agent-statistics', { cache: 'no-store' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Не удалось загрузить динамику')
      setData(result)
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Ошибка загрузки динамики')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => void load(), 60000)
    return () => window.clearInterval(timer)
  }, [])

  if (loading && !data) return <div className="glass rounded-3xl p-5 text-sm text-muted-foreground">Agent собирает актуальные данные…</div>
  if (error && !data) return <div className="glass rounded-3xl p-5 text-sm text-destructive">{error}</div>

  const mine = (data?.mine || {}) as Person
  const summary = (data?.summary || {}) as Summary
  const isCompany = data?.scope === 'company'
  const metrics = isCompany ? summary : mine
  const people = (data?.employees || []) as Person[]
  const completion = metrics.assigned ? Math.round(metrics.completed / metrics.assigned * 100) : null

  return (
    <section className="flex flex-col gap-4">
      <div className="glass glass-sheen rounded-3xl p-4">
        <p className="text-xs font-bold tracking-widest text-primary">AGENT · АНАЛИТИКА</p>
        <h2 className="mt-1 font-display text-2xl font-bold">{isCompany ? 'Динамика компании' : 'Моя динамика'}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Реальные рабочие события за последние 30 дней и сравнение двух последних недель. Без рейтингов и условных баллов.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-background/55 p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><CheckCircle2 className="size-4 text-emerald-600" />Завершено заданий</div>
            <p className="mt-2 text-2xl font-bold tabular-nums">{number(metrics.completed || 0)}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">{metrics.assigned ? `из ${number(metrics.assigned)} назначенных` : 'Назначений пока нет'}</p>
          </div>
          <div className="rounded-2xl bg-background/55 p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><Users className="size-4 text-primary" />{isCompany ? 'Активно сотрудников' : 'Рабочих дней'}</div>
            <p className="mt-2 text-2xl font-bold tabular-nums">{number(isCompany ? summary.activeEmployeesThisWeek || 0 : mine.workdays || 0)}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">{isCompany ? 'за последние 7 дней' : 'за последние 30 дней'}</p>
          </div>
          <div className="rounded-2xl bg-background/55 p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><ShieldAlert className="size-4 text-amber-600" />Штрафов</div>
            <p className="mt-2 text-2xl font-bold tabular-nums">{number(metrics.fines || 0)}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">за последние 30 дней</p>
          </div>
          <div className="rounded-2xl bg-background/55 p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><Clock3 className="size-4 text-primary" />На проверке</div>
            <p className="mt-2 text-2xl font-bold tabular-nums">{number(metrics.submitted || 0)}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">отправленных заданий</p>
          </div>
        </div>

        <div className="mt-3 rounded-2xl bg-primary/8 p-3">
          <p className="text-xs font-semibold text-primary">Общая динамика</p>
          <p className="mt-1 text-sm leading-relaxed">
            {isCompany
              ? `За неделю команда завершила ${number(summary.completedThisWeek || 0)} заданий. Сейчас активны ${number(summary.activeEmployeesThisWeek || 0)} сотрудников из ${number(summary.employees || 0)}.`
              : `За неделю завершено ${number(mine.completedThisWeek || 0)} заданий. За месяц отмечено ${number(mine.workdays || 0)} рабочих дней.`}
          </p>
          {completion !== null ? <p className="mt-1 text-xs text-muted-foreground">Доля завершённых заданий за месяц: {completion}% — справочная статистика, не оценка сотрудника.</p> : null}
        </div>
      </div>

      <div className="glass glass-sheen rounded-3xl p-4">
        <div className="mb-3 flex items-center gap-2"><Activity className="size-5 text-primary" /><h3 className="font-bold">Сравнение с предыдущей неделей</h3></div>
        <div className="space-y-2">
          <TrendLine label="Назначенные задания" current={metrics.tasksThisWeek || 0} previous={metrics.tasksPreviousWeek || 0} />
          <TrendLine label="Завершённые задания" current={metrics.completedThisWeek || 0} previous={metrics.completedPreviousWeek || 0} />
          <TrendLine label="Штрафы" current={metrics.finesThisWeek || 0} previous={metrics.finesPreviousWeek || 0} lowerIsBetter />
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground">Сравниваются фактические события за два последовательных семидневных периода. Рост числа заданий сам по себе не считается хорошим или плохим результатом.</p>
      </div>

      {isCompany ? (
        <div className="glass glass-sheen rounded-3xl p-4">
          <div className="mb-3 flex items-center gap-2"><Trophy className="size-5 text-primary" /><h3 className="font-bold">Активность сотрудников</h3></div>
          <div className="space-y-2">
            {people.map(person => (
              <button key={person.userId} type="button" onClick={() => setSelected(person.userId)} className="flex w-full items-center gap-3 rounded-2xl bg-background/45 p-3 text-left transition hover:bg-primary/5">
                <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-sm font-bold text-primary">
                  {person.avatarUrl ? <img src={person.avatarUrl} alt="" className="size-full object-cover" /> : <UserRound className="size-5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{person.name}</span>
                  <span className="block text-xs text-muted-foreground">{number(person.completed)} завершено · {number(person.workdays)} рабочих дней · {number(person.fines)} штрафов</span>
                </span>
                <span className="shrink-0 text-right">
                  <strong className="block text-sm tabular-nums">{number(person.completed)}/{number(person.assigned)}</strong>
                  <span className="text-[10px] text-muted-foreground">заданий</span>
                </span>
              </button>
            ))}
            {!people.length ? <p className="text-sm text-muted-foreground">Пока нет сотрудников для отображения.</p> : null}
          </div>
        </div>
      ) : (
        <div className="glass glass-sheen rounded-3xl p-4">
          <div className="mb-2 flex items-center gap-2"><Wallet className="size-5 text-primary" /><h3 className="font-bold">Изменения за неделю</h3></div>
          <p className="text-sm text-muted-foreground">Начисление за эту неделю: <strong className="text-foreground">{signed(mine.salaryThisWeek || 0)} п.п.</strong></p>
          <p className="mt-1 text-sm text-muted-foreground">Предыдущая неделя: <strong className="text-foreground">{signed(mine.salaryPreviousWeek || 0)} п.п.</strong></p>
          <p className="mt-3 text-xs text-muted-foreground">Это сумма зарегистрированных изменений, а не рейтинг или прогноз.</p>
        </div>
      )}

      {selected ? <ProfileOverlay userId={selected} onClose={() => setSelected(null)} /> : null}
    </section>
  )
}
