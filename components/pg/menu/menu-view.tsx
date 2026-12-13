'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ChevronRight, Gem, Info, Lock, Search, X, BriefcaseBusiness, Gamepad2, CheckCircle2, Plus, Waves, Crown, UserRound, ShieldCheck, Hammer, Users, ThumbsUp, ThumbsDown, Archive, Sparkles, ClipboardList, ImagePlus, CalendarDays, ChevronDown, History, Clock3, Percent, Trophy, Package, Gift, Flag } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useApp } from '../app-provider'
import { GlassCard, IconButton } from '../ui'
import { companyLeagues, gamesStores, menuCategories, type MenuCategory } from './menu-data'
import { CompanyEventsAdmin, CompanyEventsView } from './company-events-view'
import { CompanyNewsAdmin, CompanyView } from './company-view'
import { EmployeesView } from './employees-view'

export function MenuView() {
  const { setTab } = useApp()
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const open = menuCategories.find((c) => c.id === openId) ?? null

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return menuCategories
    return menuCategories.filter(
      (c) => c.title.toLowerCase().includes(q) || c.items.some((i) => i.toLowerCase().includes(q)),
    )
  }, [query])

  return (
    <div className="no-scrollbar h-full overflow-y-auto px-4 pt-[max(env(safe-area-inset-top),1.25rem)] pb-32 lg:px-10 lg:pb-10">
      <div className="mx-auto flex max-w-5xl flex-col gap-5">
        {open ? (
          <CategoryDetail category={open} onBack={() => setOpenId(null)} />
        ) : (
          <>
            <header className="flex flex-col gap-1 px-1">
              <h1 className="font-display text-3xl font-bold tracking-tight text-balance">Меню</h1>
              <p className="text-sm text-muted-foreground">Вся компания и её внутренние системы</p>
            </header>

            <div className="glass-strong glass-sheen flex h-12 items-center gap-2 rounded-full px-4">
              <Search aria-hidden className="size-4.5 text-muted-foreground" />
              <label htmlFor="menu-search" className="sr-only">
                Поиск по разделам
              </label>
              <input
                id="menu-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Поиск по разделам"
                className="h-full flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
              />
              {query ? (
                <IconButton label="Очистить поиск" onClick={() => setQuery('')} className="size-8">
                  <X className="size-4" />
                </IconButton>
              ) : null}
            </div>

            {filtered.length === 0 ? (
              <p className="glass mx-auto rounded-full px-4 py-2 text-sm text-muted-foreground">Ничего не найдено</p>
            ) : (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((c, i) => (
                  <li key={c.id} className="animate-rise" style={{ animationDelay: `${i * 30}ms` }}>
                    <button
                      type="button"
                      onClick={() => setOpenId(c.id)}
                      className="glass glass-sheen flex h-full w-full items-center gap-4 rounded-3xl p-4 text-left transition hover:-translate-y-0.5 active:scale-[0.98]"
                    >
                      <span
                        className={cn(
                          'flex size-12 shrink-0 items-center justify-center rounded-2xl shadow-md',
                          c.restricted ? 'bg-foreground/80 text-background' : 'bg-primary text-primary-foreground',
                        )}
                      >
                        <c.icon aria-hidden className="size-5.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 font-semibold">
                          {c.title}
                          {c.restricted ? <Lock aria-label="Ограниченный доступ" className="size-3.5 text-muted-foreground" /> : null}
                        </span>
                        <span className="block text-sm leading-snug text-muted-foreground">{c.description}</span>
                      </span>
                      <ChevronRight aria-hidden className="size-4.5 shrink-0 text-muted-foreground" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function CategoryDetail({ category, onBack }: { category: MenuCategory; onBack: () => void }) {
  return (
    <>
      <header className="flex items-center gap-3">
        <IconButton label="Назад в меню" onClick={onBack} className="glass">
          <ArrowLeft className="size-5" />
        </IconButton>
        <span className="flex size-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md">
          <category.icon aria-hidden className="size-5" />
        </span>
        <div className="min-w-0">
          <h1 className="font-display truncate text-2xl font-bold tracking-tight">{category.title}</h1>
          <p className="text-sm text-muted-foreground">{category.description}</p>
        </div>
      </header>

      {category.id === 'company' ? <CompanyView /> : null}
      {category.id === 'employees' ? <EmployeesView /> : null}
      {category.id === 'store' ? <StoreView /> : null}
      {category.id === 'leagues' ? <LeagueDirectory /> : null}
      {category.id === 'professions' ? <ProfessionsView /> : null}
      {category.id === 'projects' ? <ProjectsView /> : null}
      {category.id === 'tasks' ? <CompanyTasksView /> : null}
      {/* menu-data.ts uses id='percent' for the salary section */}
      {category.id === 'percent' ? <CompanySalaryView /> : null}
      {category.id === 'events' ? <CompanyEventsView /> : null}
      {category.id === 'admin' ? <><OwnerAdminView /><CompanyNewsAdmin /><CompanyEventsAdmin /><AdminTasksView /></> : null}

      {category.restricted && category.id !== 'admin' ? (
        <GlassCard className="flex items-start gap-3 p-4 text-sm leading-relaxed">
          <Lock aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
          <p>Раздел доступен только уполномоченным лицам. Права доступа назначаются через систему ролей.</p>
        </GlassCard>
      ) : null}
      {category.note && category.id !== 'leagues' && category.id !== 'store' ? (
        <GlassCard className="flex items-start gap-3 p-4 text-sm leading-relaxed">
          <Info aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
          <p>{category.note}</p>
        </GlassCard>
      ) : null}{category.id !== 'company' && category.id !== 'store' && category.id !== 'leagues' && category.id !== 'professions' && category.id !== 'projects' && category.id !== 'admin' && category.id !== 'tasks' && category.id !== 'salary' && category.id !== 'events' && category.id !== 'employees' ? (
        <GlassCard as="section" className="overflow-hidden">
          <ul className="divide-y divide-border">
            {category.items.map((item) => (
              <li key={item}>
                <div className={cn('flex items-center gap-3 px-5 py-3.5', category.restricted && 'opacity-60')}>
                  <span className="flex-1 font-medium">{item}</span>
                  <span className="rounded-full bg-foreground/8 px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">Скоро</span>
                </div>
              </li>
            ))}
          </ul>
        </GlassCard>
      ) : null}
    </>
  )
}

function LeagueDirectory() {
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState<string[]>(companyLeagues.map((league) => league.id))
  const [showRanks, setShowRanks] = useState(false)
  const [mine, setMine] = useState<any>(null)
  const [leaguePeople, setLeaguePeople] = useState<any[]>([])
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const [salaryResponse, directoryResponse] = await Promise.all([
          fetch('/api/company-salary', { cache: 'no-store' }),
          fetch('/api/company-league-directory', { cache: 'no-store' }),
        ])
        const [salaryData, directoryData] = await Promise.all([salaryResponse.json(), directoryResponse.json()])
        if (!salaryResponse.ok) throw new Error(salaryData.error || 'Не удалось загрузить лигу')
        if (alive) {
          setMine(salaryData.employee)
          if (directoryResponse.ok) {
            setLeaguePeople(Array.isArray(directoryData.people) ? directoryData.people : [])
            setCurrentUserId(directoryData.currentUserId || null)
          }
        }
      } catch { /* Сохраняем последнее успешно загруженное положение */ }
    }
    void load()
    const timer = window.setInterval(() => void load(), 15000)
    window.addEventListener('focus', load)
    return () => { alive = false; window.clearInterval(timer); window.removeEventListener('focus', load) }
  }, [])
  const peopleAtLevel = (leagueId: string, levelName: string) => leaguePeople.filter((person) => person.leagueId === leagueId && person.leagueLevel === levelName)
  const matches = (value: string) => value.toLocaleLowerCase('ru-RU').includes(query.trim().toLocaleLowerCase('ru-RU'))
  const visible = companyLeagues.map((league) => {
    const leagueMatches = matches(league.name)
    const matchingLevels = league.levels.filter((level) => matches(level.name))
    return { ...league, levels: query.trim() ? (leagueMatches ? league.levels : matchingLevels) : league.levels, matched: leagueMatches || matchingLevels.length > 0 }
  }).filter((league) => !query.trim() || league.matched)
  if (showRanks) return <RanksPage onBack={() => setShowRanks(false)} />
  return <section className="flex flex-col gap-3 pb-24">
    <div className="glass glass-sheen rounded-3xl border border-primary/20 p-4">
      <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Моё положение</p>
      <div className="mt-2 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-primary/8 p-3"><p className="text-xs text-muted-foreground">МОЯ ЛИГА</p><p className="mt-1 font-display text-lg font-bold">{mine?.league || 'Загрузка…'}</p><p className="mt-1 text-xs text-muted-foreground">{mine?.leagueLevel ? 'Уровень: '+mine.leagueLevel : ''}</p></div>
        <div className="rounded-2xl bg-foreground/5 p-3"><p className="text-xs text-muted-foreground">МОИ КУБКИ</p><p className="mt-1 font-display text-lg font-bold tabular-nums">{mine?.cups ?? '—'}</p><p className="mt-1 text-xs text-muted-foreground">{mine?.nextLeagueCups ? 'Следующий уровень от '+mine.nextLeagueCups+' куб.' : mine?.isOwner ? 'Безлимитный баланс' : 'Максимальный уровень'}</p></div>
      </div>
      <button type="button" onClick={() => setShowRanks(true)} className="mt-3 flex w-full items-center justify-between rounded-2xl border border-primary/20 bg-primary/8 px-4 py-3 text-left">
        <span><span className="block font-semibold">Мой ранг: {mine?.rank || 'Не назначен'}</span><span className="block text-xs text-muted-foreground">Посмотреть служебные ранги</span></span><ChevronRight className="size-4 text-primary" />
      </button>
    </div>
    <div className="glass glass-sheen rounded-3xl p-4">
      <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Ранговая система</p>
      <h2 className="mt-1 text-xl font-bold">Лиги и уровни</h2>
      <p className="mt-2 text-sm text-muted-foreground">Текущая лига сотрудника определяется автоматически по его балансу кубков и официальным порогам каждой лиги.</p>
      <div className="glass mt-3 flex h-11 items-center gap-2 rounded-full px-4">
        <Search className="size-4 text-muted-foreground" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Найти лигу или уровень" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
        {query ? <button type="button" onClick={() => setQuery('')} aria-label="Очистить поиск"><X className="size-4" /></button> : null}
      </div>
    </div>
    {visible.length === 0 ? <p className="glass rounded-2xl p-4 text-center text-sm text-muted-foreground">Подходящих лиг и уровней не найдено.</p> : visible.map((league) => <article id={`league-${league.id}`} key={league.id} className={cn('glass glass-sheen scroll-mt-4 overflow-hidden rounded-3xl', mine?.leagueId === league.id && 'border-primary/50 ring-1 ring-primary/20')}>
      <button type="button" onClick={() => setExpanded((current) => current.includes(league.id) ? current.filter((id) => id !== league.id) : [...current, league.id])} aria-expanded={expanded.includes(league.id)} className="flex w-full items-center gap-3 p-4 text-left">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-sm font-bold text-primary">{league.rank}</span>
        <span className="min-w-0 flex-1"><span className="block font-semibold">{league.name}</span><span className="block text-xs text-muted-foreground">{league.subtitle}</span></span>
        {mine?.leagueId === league.id ? <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold text-primary">ВЫ ЗДЕСЬ</span> : null}
        <span className="text-xs text-muted-foreground">{league.levels.length} ур.</span><ChevronRight className={cn('size-4 text-muted-foreground transition-transform', expanded.includes(league.id) && 'rotate-90')} />
      </button>
      {(expanded.includes(league.id) || Boolean(query.trim())) ? <ol className="divide-y divide-border border-t border-border/70">{league.levels.map((level, index) => {
        const highlighted = query.trim() && (matches(level.name) || matches(league.name))
        const isCurrent = mine?.leagueLevel === level.name && mine?.leagueId === league.id
        const occupants = peopleAtLevel(league.id, level.name)
        return <li id={isCurrent ? 'my-league-level' : undefined} key={`${league.id}-${level.name}-${index}`} className={cn('flex flex-col gap-2 px-4 py-3', highlighted && 'bg-primary/10', isCurrent && 'bg-primary/10')}>
          <div className="flex items-center gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-foreground/5 text-xs font-semibold text-muted-foreground">{index + 1}</span>
            <span className="min-w-0 flex-1 text-sm font-medium">{level.name}</span>
            {isCurrent ? <span className="shrink-0 rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold text-primary-foreground">ВЫ ЗДЕСЬ</span> : null}
            {level.cups !== undefined ? <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold tabular-nums text-primary">{level.cups.toLocaleString('ru-RU')} куб.</span> : null}
          </div>
          {occupants.length > 0 ? <div className="flex flex-wrap gap-1.5 pl-10">{occupants.map((person) => <span key={person.userId} className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[11px]', person.userId === currentUserId ? 'border-primary/30 bg-primary/10 font-semibold text-primary' : 'border-border/70 bg-background/30 text-muted-foreground')}><span className="flex size-5 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-[9px] font-bold text-primary">{person.avatarUrl ? <img src={person.avatarUrl} alt="" className="size-full object-cover" /> : String(person.name || 'С').slice(0, 1)}</span>{person.name}{person.userId === currentUserId ? ' · Вы' : ''}</span>)}</div> : null}
        </li>
      })}</ol> : null}
    </article>)}
    <button type="button" disabled={!mine?.leagueId || !mine?.leagueLevel} onClick={() => {
      const target = companyLeagues.find((league) => league.id === mine?.leagueId)
      if (!target) return
      setQuery('')
      setExpanded((current) => current.includes(target.id) ? current : [...current, target.id])
      window.setTimeout(() => document.getElementById('my-league-level')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100)
    }} className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+16px)] z-[100] mx-auto flex h-14 max-w-2xl items-center justify-center rounded-full bg-primary px-6 text-base font-bold text-primary-foreground shadow-xl shadow-primary/30 ring-1 ring-white/20 transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50">
      Показать меня
    </button>
  </section>
}

function RanksPage({ onBack }: { onBack: () => void }) {
  const ranks = ['Советник', 'Секретарь', 'Дворецкий', 'Модератор', 'Министр', 'Заменитель босса', 'Босс команды']
  const [mine, setMine] = useState<any>(null)
  useEffect(() => {
    let alive = true
    const load = () => fetch('/api/company-salary', { cache: 'no-store' }).then(async (r) => {
      const data = await r.json()
      if (r.ok && alive) setMine(data.employee)
    }).catch(() => undefined)
    void load()
    const timer = window.setInterval(() => void load(), 15000)
    window.addEventListener('focus', load)
    return () => { alive = false; window.clearInterval(timer); window.removeEventListener('focus', load) }
  }, [])
  return <section className="flex flex-col gap-3">
    <header className="flex items-center gap-3"><IconButton label="Назад к лигам" onClick={onBack} className="glass"><ArrowLeft className="size-5" /></IconButton><div><h2 className="text-xl font-bold">Служебные ранги</h2><p className="text-sm text-muted-foreground">Отдельная система доверия и полномочий</p></div></header>
    <div className="glass glass-sheen rounded-3xl border border-primary/20 p-4"><p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Ваш текущий ранг</p><p className="mt-1 font-display text-2xl font-bold">{mine?.rank || 'Не назначен'}</p></div>
    {ranks.map((rank, index) => <article key={rank} className={cn('glass glass-sheen flex items-center gap-3 rounded-2xl p-4',mine?.rank===rank&&'border-primary/50 bg-primary/8')}><span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-sm font-bold text-primary">{index + 1}</span><span className="flex-1 font-semibold">{rank}</span>{mine?.rank===rank?<span className="text-xs font-bold text-primary">ВАШ РАНГ</span>:null}</article>)}
  </section>
}

const professionInfo = [
  { name: 'Разведчик', duties: 'Изучает территорию, ищет подходящие места, сообщает о находках и рисках.', income: 'Шансы кейса: бронзовый 85%, серебряный 15%. Tokens начисляются за каждое подтверждённое задание.', icon: Search },
  { name: 'Охранник', duties: 'Следит за порядком, помогает сохранять имущество и сообщает владельцу о проблемах.', income: 'Шансы кейса: бронзовый 75%, серебряный 20%, золотой 5%. Tokens начисляются за каждое подтверждённое задание.', icon: ShieldCheck },
  { name: 'Строитель', duties: 'Создаёт, собирает и обслуживает комнаты, мебель и объекты проектов.', income: 'Шансы кейса: бронзовый 55%, серебряный 25%, золотой 15%, алмазный 5%.', icon: Hammer },
  { name: 'Разнорабочий', duties: 'Помогает в разных направлениях, выполняет несколько типов поручений.', income: 'Шансы кейса: бронзовый 40%, серебряный 30%, золотой 20%, алмазный 10%. Представляет все профессии.', icon: BriefcaseBusiness },
]

function ProfessionsView() {
  const [current, setCurrent] = useState<string[]>(['Разнорабочий'])
  const [chosen, setChosen] = useState<string[]>(['Разнорабочий'])
  const [confirm, setConfirm] = useState(false)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { fetch('/api/company-tokens').then(r => r.json()).then(d => { if (Array.isArray(d.professions) && d.professions.length) { setCurrent(d.professions); setChosen(d.professions) } }).catch(() => {}) }, [])
  const toggle = (name: string) => {
    if (name !== 'Разнорабочий' && !chosen.includes(name) && chosen.filter((item) => item !== 'Разнорабочий').length >= 2) {
      setStatus('Можно выбрать не более двух обычных профессий. Либо выберите Разнорабочего.')
      return
    }
    setStatus('')
    setChosen((items) => {
      if (name === 'Разнорабочий') return items.includes(name) ? [] : ['Разнорабочий']
      const withoutGeneral = items.filter((item) => item !== 'Разнорабочий')
      return withoutGeneral.includes(name) ? withoutGeneral.filter((item) => item !== name) : [...withoutGeneral, name]
    })
  }
  async function submit() {
    setBusy(true); setStatus('')
    try {
      const response = await fetch('/api/company-requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'profession_change', payload: { professions: chosen } }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось отправить заявку')
      setCurrent(chosen); setConfirm(false); setStatus('Заявка отправлена владельцу на рассмотрение.')
    } catch (error) { setStatus(error instanceof Error ? error.message : 'Ошибка отправки') }
    finally { setBusy(false) }
  }
  return <section className="flex flex-col gap-3">
    <div className="glass glass-sheen rounded-3xl p-4">
      <div className="flex items-center justify-between gap-2"><div><p className="text-xs uppercase tracking-wider text-muted-foreground">Моя профессия</p><h2 className="mt-1 text-xl font-bold">{current.join(", ")}</h2></div><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">По умолчанию</span></div>
      <p className="mt-2 text-sm text-muted-foreground">Можно выбрать до двух обычных профессий одновременно. Разнорабочий выбирается отдельно и объединяет все три направления.</p>
      <div className="mt-3 flex flex-wrap gap-2">{current.map((name) => <span key={name} className="rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">{name} · выбрано</span>)}</div>
      <div className="mt-4 flex flex-col gap-2">{professionInfo.map((p) => <button key={p.name} type="button" onClick={() => toggle(p.name)} className={cn('flex items-center gap-3 rounded-2xl border p-3 text-left transition',chosen.includes(p.name)?'border-primary/40 bg-primary/10':'border-border/70 bg-background/20')}><span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><p.icon className="size-5"/></span><span className="min-w-0 flex-1"><span className="block font-semibold">{p.name}</span><span className="block text-xs text-muted-foreground">{p.name === 'Разнорабочий' ? 'Все три направления сразу' : 'Можно выбрать максимум две профессии'}</span></span>{chosen.includes(p.name)?<span className="text-xs font-bold text-primary">Выбрано</span>:<span className="text-xs text-muted-foreground">Выбрать</span>}</button>)}</div>
      <button type="button" disabled={!chosen.length || (chosen.length===current.length && chosen.every((p)=>current.includes(p)))} onClick={()=>setConfirm(true)} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary font-semibold text-primary-foreground disabled:opacity-40"><CheckCircle2 className="size-4"/>Выбрать профессию</button>
      {status?<p className="mt-3 rounded-xl bg-primary/10 p-3 text-sm text-primary">{status}</p>:null}
    </div>
    {professionInfo.map((p) => <article key={p.name} className="glass glass-sheen rounded-3xl p-4"><div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><p.icon className="size-5"/></span><h3 className="font-bold">{p.name}</h3></div><p className="mt-3 text-sm leading-relaxed"><b>Обязанности:</b> {p.duties}</p><p className="mt-2 text-sm leading-relaxed"><b>Шансы кейсов и Tokens:</b> {p.income}</p></article>)}
    <div className="glass rounded-2xl p-4"><h3 className="font-semibold">Профессиональный профиль</h3><p className="mt-1 text-sm text-muted-foreground">Здесь будут отображаться стаж, выполненные поручения, рейтинг и история назначений.</p><div className="mt-3 grid grid-cols-3 gap-2">{[['Стаж','—'],['Задания','0'],['Рейтинг','—']].map(([label,value])=><div key={label} className="rounded-xl bg-foreground/5 p-2 text-center"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-bold">{value}</p></div>)}</div></div>
    {confirm?<div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4"><div className="glass-strong glass-sheen w-full max-w-sm rounded-3xl p-5 shadow-2xl"><h3 className="text-lg font-bold">Подтвердить изменение?</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Вы уверены, что хотите подтвердить и отправить заявку владельцу на изменение профессии?</p><p className="mt-3 rounded-xl bg-primary/10 p-3 text-sm font-semibold text-primary">{chosen.join(', ')}</p><div className="mt-4 grid grid-cols-2 gap-2"><button type="button" onClick={()=>setConfirm(false)} className="rounded-full border border-border px-3 py-3 text-sm font-semibold">Отмена</button><button type="button" disabled={busy} onClick={()=>void submit()} className="rounded-full bg-primary px-3 py-3 text-sm font-semibold text-primary-foreground">{busy?'Отправка…':'Да, отправить'}</button></div></div></div>:null}
  </section>
}

const rooms = [
  { id:'boss', name:'Комната босса', hammocks:2, tables:2, aromas:2, icon:Crown, items:['Гамак босса и команды ×2','Столик ×2','Еловый аромат ×2'] },
  { id:'common', name:'Общая комната сотрудников', hammocks:1, tables:1, aromas:1, icon:Users, items:['Общий гамак','Столик','Еловый аромат'] },
  { id:'spa', name:'Комната SPA', hammocks:1, tables:1, aromas:1, icon:Waves, items:['Гамак SPA','Большой стол','Еловый аромат'] },
  { id:'butler', name:'Комната дворецкого', hammocks:1, tables:1, aromas:1, icon:UserRound, items:['Гамак дворецкого','Столик','Еловый аромат'] },
]

function ProjectsView() {
 const [roomId,setRoomId]=useState('boss')
 const [dialog,setDialog]=useState<'item'|'room'|null>(null)
 const [name,setName]=useState('Еловый аромат'),[description,setDescription]=useState(''),[roomItems,setRoomItems]=useState<string[]>([]),[extra,setExtra]=useState('')
 const [proposals,setProposals]=useState<any[]>([]),[approvedItems,setApprovedItems]=useState<any[]>([]),[itemChoice,setItemChoice]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false)
 const rooms=[{id:'boss',name:'Комната босса',description:'Личное пространство босса команды.',items:['Гамак босса','Гамак команды ×2','Столик ×2','Еловый аромат ×2'],h:2,t:2,a:2},{id:'common',name:'Общая комната',description:'Общая зона отдыха сотрудников.',items:['Общий гамак','Столик','Еловый аромат'],h:1,t:1,a:1},{id:'spa',name:'Комната SPA',description:'Зона спокойного отдыха.',items:['Гамак SPA','Большой стол','Еловый аромат'],h:1,t:1,a:1},{id:'butler',name:'Комната дворецкого',description:'Отдельная комната дворецкого.',items:['Гамак дворецкого','Столик','Еловый аромат'],h:1,t:1,a:1}]
 const room=rooms.find(x=>x.id===roomId)||rooms[0]
 async function load(){try{const r=await fetch('/api/company-dashboard');const d=await r.json();if(r.ok){setProposals(d.proposals||[]);setApprovedItems(d.approvedItems||[])}}catch{}}
 useEffect(()=>{void load();const timer=window.setInterval(()=>void load(),15000);window.addEventListener('focus',load);return()=>{window.clearInterval(timer);window.removeEventListener('focus',load)}},[])
 async function send(){setBusy(true);setNotice('');const payload=dialog==='room'?{name,description,items:[...roomItems,...(extra.trim()?[extra.trim()]:[])]}:{room:room.name,name:itemChoice==='__custom__'?name:itemChoice,description};try{const r=await fetch('/api/company-requests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:dialog==='room'?'project_room':'project_item',payload})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Ошибка');setNotice('Предложение отправлено владельцу');setDialog(null);setName('');setDescription('');setRoomItems([]);setExtra('');setItemChoice('');await load()}catch(e){setNotice(e instanceof Error?e.message:'Ошибка отправки')}finally{setBusy(false)}}
 async function vote(id:string,vote:string){try{const r=await fetch('/api/company-dashboard',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'vote',payload:{id,vote}})});const d=await r.json();if(!r.ok)throw new Error(d.error);await load()}catch(e){setNotice(e instanceof Error?e.message:'Не удалось проголосовать')}}
 const pending=proposals.filter(x=>x.status==='pending'),cancelled=proposals.filter(x=>x.status==='cancelled')
 return <section className="flex flex-col gap-3">
 <div className="glass glass-sheen animate-rise rounded-3xl p-4"><h2 className="text-xl font-bold">Зона отдыха</h2><p className="mt-1 text-sm text-muted-foreground">Четыре комнаты · готовность 100%</p><div className="mt-3 h-2 overflow-hidden rounded-full bg-foreground/10"><div className="h-full w-full rounded-full bg-primary"/></div></div>
 <div className="grid grid-cols-2 gap-2">{rooms.map((r,i)=><button key={r.id} onClick={()=>setRoomId(r.id)} style={{animationDelay:(i*45)+'ms'}} className={cn('glass glass-sheen animate-rise rounded-2xl p-3 text-left transition-all duration-300 hover:-translate-y-0.5 active:scale-95',roomId===r.id&&'border-primary/50 bg-primary/10')}><b className="text-sm">{r.name}</b><span className="mt-1 block text-xs text-muted-foreground">{r.items.length} позиций · 100%</span></button>)}</div>
 <article key={room.id} className="glass glass-sheen animate-rise rounded-3xl p-4"><div className="flex items-center justify-between"><h3 className="font-bold">{room.name}</h3><span className="text-xs font-bold text-primary">100%</span></div><p className="mt-1 text-sm text-muted-foreground">{room.description}</p><div className="mt-3 grid grid-cols-3 gap-2">{[['Гамаки',room.h],['Столики',room.t],['Еловый аромат',room.a]].map(([l,n])=><div key={String(l)} className="rounded-xl bg-foreground/5 p-2"><span className="block text-xs text-muted-foreground">{l}</span><b>{n} шт.</b></div>)}</div><div className="mt-3 flex flex-wrap gap-2">{[...room.items,...approvedItems.filter((x:any)=>x.room_name===room.name).map((x:any)=>x.item_name)].map((x,i)=><span key={`${x}-${i}`} className="rounded-full border border-border px-3 py-1 text-xs">{x}</span>)}</div>{approvedItems.filter((x:any)=>x.room_name===room.name).map((x:any)=><p key={x.id} className="mt-2 text-xs text-muted-foreground"><b>{x.item_name}</b>{x.description?` — ${x.description}`:''}</p>)}<button onClick={()=>{setDialog('item');setName('');setDescription('');setItemChoice('')}} className="mt-4 h-11 w-full rounded-full bg-primary text-sm font-semibold text-primary-foreground transition-all duration-300 hover:brightness-110 active:scale-95">Предложить добавить предмет</button></article>
 <button onClick={()=>{setDialog('room');setName('');setDescription('');setRoomItems([])}} className="glass glass-sheen animate-rise h-12 rounded-2xl border border-primary/30 font-semibold text-primary transition-all duration-300 hover:bg-primary/10 active:scale-95">＋ Предложить добавить комнату</button>
 {notice?<p className="animate-rise rounded-xl bg-primary/10 p-3 text-sm text-primary">{notice}</p>:null}
 <div className="grid gap-3 md:grid-cols-2"><section className="glass glass-sheen animate-rise rounded-3xl p-4"><h3 className="flex items-center gap-2 font-bold"><Sparkles className="size-4 text-primary"/>Новые предложения</h3>{pending.length===0?<p className="mt-2 text-sm text-muted-foreground">Новых предложений пока нет.</p>:pending.map(p=>{const yes=Number(p.approve_votes),no=Number(p.reject_votes),total=yes+no,percent=total?Math.round(yes/total*100):0;return <article key={p.id} className="mt-3 rounded-2xl border border-border p-3"><span className="text-xs text-muted-foreground">{p.request_type==='project_room'?'КОМНАТА':'ПРЕДМЕТ'}</span><b className="mt-1 block">{p.request_type==='profession_change'?'Заявка на изменение профессии':(p.payload?.name||p.payload?.item||'Предложение')}</b><p className="mt-1 text-sm text-muted-foreground">{p.request_type==='profession_change'?(Array.isArray(p.payload?.professions)?p.payload.professions.join(', '):'Новая профессия'): (p.payload?.description||p.payload?.room||'')}</p>{Array.isArray(p.payload?.items)?<p className="mt-2 text-xs">Предметы: {p.payload.items.join(', ')}</p>:null}<div className="mt-2 flex justify-between text-xs"><span>Голосование</span><b>{percent}% за · {yes} / {no}</b></div><div className="mt-1 h-2 rounded-full bg-foreground/10"><div className="h-2 rounded-full bg-primary transition-all duration-500" style={{width:percent+'%'}}/></div><div className="mt-2 grid grid-cols-2 gap-2"><button onClick={()=>void vote(p.id,'approve')} className="rounded-xl border p-2 text-xs transition active:scale-95"><ThumbsUp className="mr-1 inline size-3"/>Одобрить</button><button onClick={()=>void vote(p.id,'reject')} className="rounded-xl border p-2 text-xs transition active:scale-95"><ThumbsDown className="mr-1 inline size-3"/>Против</button></div></article>})}</section>
 <section className="glass glass-sheen animate-rise rounded-3xl p-4"><h3 className="flex items-center gap-2 font-bold"><Archive className="size-4"/>Отменённые комнаты и предметы</h3>{cancelled.length===0?<p className="mt-2 text-sm text-muted-foreground">Отменённых предложений пока нет.</p>:cancelled.map(p=><article key={p.id} className="mt-3 rounded-2xl border border-border p-3"><b>{p.payload?.name||p.payload?.item||'Предмет'}</b><p className="mt-1 text-sm text-muted-foreground">{p.payload?.description||p.payload?.room||''}</p>{Array.isArray(p.payload?.items)?<p className="mt-2 text-xs">Предметы: {p.payload.items.join(', ')}</p>:null}<p className="mt-2 text-xs text-muted-foreground">Отменено: {new Date(p.cancelled_at||p.created_at).toLocaleDateString('ru-RU')}</p></article>)}</section></div>
 {dialog?<div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" onClick={()=>setDialog(null)}><div className="glass-strong glass-sheen animate-rise max-h-[88vh] w-full max-w-md overflow-y-auto rounded-3xl p-5 shadow-2xl" onClick={e=>e.stopPropagation()}><h3 className="text-lg font-bold">{dialog==='room'?'Предложить новую комнату':'Предложить предмет'}</h3>{dialog==='item'?<><p className="mt-2 text-sm text-muted-foreground">Комната: {room.name}</p><label className="mt-3 block text-xs text-muted-foreground">Выбрать предмет из списка<select value={itemChoice} onChange={e=>{setItemChoice(e.target.value);if(e.target.value!=='__custom__')setName(e.target.value)}} className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm"><option value="">Выберите предмет</option>{[...new Set(rooms.flatMap((x:any)=>x.items))].map((x:any)=><option key={x} value={x}>{x}</option>)}<option value="__custom__">Другой предмет…</option></select></label>{itemChoice==='__custom__'?<label className="mt-3 block text-xs text-muted-foreground">Название нового предмета<input value={name} onChange={e=>setName(e.target.value)} placeholder="Название предмета" className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm outline-none"/></label>:null}</>:null}{dialog==='room'?<label className="mt-3 block text-xs text-muted-foreground">Название комнаты<input value={name} onChange={e=>setName(e.target.value)} placeholder="Название" className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm outline-none"/></label>:null}<label className="mt-3 block text-xs text-muted-foreground">Описание<textarea value={description} onChange={e=>setDescription(e.target.value)} rows={3} placeholder="Опишите предложение" className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm outline-none"/></label>{dialog==='room'?<><p className="mt-3 text-xs font-semibold">Предметы комнаты</p><div className="mt-2 grid grid-cols-2 gap-2">{['Еловый аромат','Гамак','Столик','Сундук'].map(x=><label key={x} className="flex items-center gap-2 rounded-xl bg-foreground/5 p-2 text-sm"><input type="checkbox" checked={roomItems.includes(x)} onChange={()=>setRoomItems(v=>v.includes(x)?v.filter(y=>y!==x):[...v,x])}/>{x}</label>)}</div><label className="mt-3 block text-xs text-muted-foreground">Другой предмет<input value={extra} onChange={e=>setExtra(e.target.value)} placeholder="Название предмета" className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm outline-none"/></label></>:null}<div className="mt-4 grid grid-cols-2 gap-2"><button onClick={()=>setDialog(null)} className="rounded-full border py-3 text-sm">Отмена</button><button disabled={busy||!(dialog==='item'?(itemChoice!==''&&(itemChoice!=='__custom__'||!!name.trim())):!!name.trim())||!description.trim()} onClick={()=>void send()} className="rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-40">{busy?'Отправка…':'Отправить владельцу'}</button></div></div></div>:null}
 </section>
}

function OwnerAdminView(){
 const [data,setData]=useState<any>({proposals:[],employees:[],isOwner:false}),[notice,setNotice]=useState(''),[selected,setSelected]=useState<any>(null),[purchases,setPurchases]=useState<any[]>([]),[reports,setReports]=useState<any[]>([]),[busyAttendance,setBusyAttendance]=useState<string|null>(null),[activityLevels,setActivityLevels]=useState<Record<string,string>>({})
 async function load(){const r=await fetch('/api/company-dashboard',{cache:'no-store'});const d=await r.json();if(r.ok){setData(d);if(d.isOwner){const pr=await fetch('/api/games/purchases',{cache:'no-store'});const pd=await pr.json();if(pr.ok)setPurchases(pd.purchases||[]);const er=await fetch('/api/error-reports',{cache:'no-store'});const ed=await er.json();if(er.ok)setReports(ed.reports||[])}}else setNotice(d.error||'Ошибка загрузки')}
 useEffect(()=>{void load();const timer=window.setInterval(()=>void load(),15000);window.addEventListener('focus',load);return()=>{window.clearInterval(timer);window.removeEventListener('focus',load)}},[])
 const leaveRequests=data.proposals.filter((p:any)=>p.request_type==='leave_request')
 const pendingLeave=leaveRequests.filter((p:any)=>p.status==='pending')
 const otherPending=data.proposals.filter((p:any)=>p.status==='pending'&&p.request_type!=='leave_request')
 async function act(type:string,payload:any){const attendance=type==='salary'||type==='work_day'||type==='non_work_day';const target=String(payload?.userId||'');if(attendance)setBusyAttendance(target);try{const r=await fetch('/api/company-dashboard',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type,payload})});const d=await r.json();if(!r.ok){setNotice(d.error||'Ошибка');if(attendance)await load();return}setNotice('Изменения сохранены');await load()}finally{if(attendance)setBusyAttendance(null)}}
 if(!data.isOwner)return <div className="glass rounded-3xl p-4 text-sm text-muted-foreground">Панель доступна владельцу.</div>
 return <section className="flex flex-col gap-3"><div className="glass glass-sheen rounded-3xl p-4"><h2 className="text-xl font-bold">Панель владельца</h2><p className="mt-1 text-sm text-muted-foreground">Сотрудники · зарплата · заявки</p><b className="mt-3 block">{data.employees.length} сотрудников</b></div>
 <section className="glass glass-sheen rounded-3xl p-4"><div className="flex items-center justify-between gap-2"><h3 className="font-bold">Покупки Первогорный Games</h3><span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold">{purchases.length} за 7 дней</span></div>{purchases.length===0?<p className="mt-2 text-sm text-muted-foreground">Покупок за последнюю неделю пока нет.</p>:purchases.map((purchase:any)=><article key={purchase.id} className="mt-3 rounded-2xl border border-border p-3"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><b>{purchase.buyerName}</b><p className="text-xs text-muted-foreground">{purchase.buyerEmail}</p></div><span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold">{purchase.priceEmeralds} изум.</span></div><p className="mt-2 text-sm font-semibold">{purchase.productName}</p><p className="text-xs text-muted-foreground">Магазин: {purchase.storeName}</p><p className="mt-1 text-[11px] text-muted-foreground">Куплено: {new Date(purchase.purchasedAt).toLocaleString('ru-RU')} · до {new Date(purchase.expiresAt).toLocaleString('ru-RU')}</p></article>)}</section>
 <section className="glass glass-sheen rounded-3xl border border-primary/20 p-4"><div className="flex items-center justify-between gap-2"><h3 className="font-bold">Заявки на отпуск</h3><span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold">{pendingLeave.length} новых</span></div>{pendingLeave.length===0?<p className="mt-2 text-sm text-muted-foreground">Ожидающих заявок на отпуск нет.</p>:pendingLeave.map((p:any)=><article key={p.id} className="mt-3 rounded-2xl border border-border p-3"><div className="flex items-start justify-between gap-2"><b>{p.requester_name}</b><span className="text-[11px] text-muted-foreground">{new Date(p.created_at).toLocaleDateString('ru-RU')}</span></div><p className="mt-2 text-sm font-semibold">Период: {p.payload?.startDate} — {p.payload?.endDate} · {p.payload?.days||'—'} дн.</p><p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">Причина: {p.payload?.reason||'Не указана'}</p><div className="mt-3 grid grid-cols-2 gap-2"><button onClick={()=>void act('review',{id:p.id,status:'approved'})} className="rounded-xl bg-primary py-2.5 text-xs font-semibold text-primary-foreground">Одобрить отпуск</button><button onClick={()=>void act('review',{id:p.id,status:'cancelled'})} className="rounded-xl border border-destructive/30 py-2.5 text-xs font-semibold text-destructive">Отклонить</button></div></article>)}{leaveRequests.some((p:any)=>p.status!=='pending')?<div className="mt-4 border-t border-border pt-3"><h4 className="text-xs font-semibold text-muted-foreground">История решений</h4>{leaveRequests.filter((p:any)=>p.status!=='pending').slice(0,5).map((p:any)=><div key={p.id} className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-foreground/5 p-2 text-xs"><span>{p.requester_name} · {p.payload?.startDate} — {p.payload?.endDate}</span><b>{p.status==='approved'?'Одобрено':'Отклонено'}</b></div>)}</div>:null}</section>
 <section className="glass glass-sheen rounded-3xl p-4"><div className="flex items-center justify-between gap-2"><h3 className="font-bold">Жалобы и сообщения об ошибках</h3><span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold">{reports.length}</span></div>{reports.length===0?<p className="mt-2 text-sm text-muted-foreground">Новых обращений пока нет.</p>:reports.map((r:any)=><article key={r.id} className="mt-3 rounded-2xl border border-border p-3"><div className="flex items-start justify-between gap-2"><div><span className="mb-1 inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold">{r.report_type==='complaint'?'ЖАЛОБА':'ОШИБКА'}</span><b className="block">{r.title}</b></div><span className="text-[11px] text-muted-foreground">{new Date(r.created_at).toLocaleString('ru-RU')}</span></div><p className="mt-1 text-xs text-muted-foreground">{r.user_name} · {r.user_email}</p>{r.report_type==='complaint'?<p className="mt-1 text-xs text-muted-foreground">Чат: {r.chat_title} · Жалоба на: {r.reported_user_name}</p>:null}<p className="mt-2 whitespace-pre-wrap text-sm">{r.description}</p>{Array.isArray(r.message_snapshot)&&r.message_snapshot.length?<div className="mt-3 space-y-2 rounded-xl bg-foreground/5 p-3"><b className="text-xs">Сообщения, приложенные к жалобе</b>{r.message_snapshot.map((m:any)=><div key={m.id} className="border-l-2 border-primary/50 pl-2"><p className="text-[10px] text-muted-foreground">{m.authorName} · {new Date(m.createdAt).toLocaleString('ru-RU')}</p><p className="whitespace-pre-wrap text-xs">{m.text}</p></div>)}</div>:null}{r.image_url?<a href={r.image_url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-semibold text-primary underline">Открыть прикреплённое фото</a>:null}</article>)}</section><section className="glass glass-sheen rounded-3xl p-4"><h3 className="font-bold">Сотрудники и зарплата</h3>{data.employees.map((e:any)=><article key={e.user_id} className="mt-3 rounded-2xl border border-border p-3"><div className="flex items-center justify-between"><div><b>{e.name}</b><p className="text-xs text-muted-foreground">{e.profession.join(', ')}</p></div><button onClick={()=>setSelected(e)} className="text-xs font-semibold text-primary">Профиль</button></div><p className="mt-2 text-xs">{e.fruits} фруктов · {e.is_owner?'∞':e.cups} кубков · {e.is_owner?'∞':e.work_percent}% · {e.is_owner?'∞':e.emeralds||0} изумрудов · {e.pro_points||0} PRO POINTS</p><p className="mt-1 text-xs text-muted-foreground">Лига: {e.league} · Ранг: {e.employee_rank||'не назначен'}</p><label className="mt-3 block text-xs font-semibold text-muted-foreground">Активность за день<select value={activityLevels[e.user_id]||'average'} onChange={event=>setActivityLevels(current=>({...current,[e.user_id]:event.target.value}))} disabled={!!e.today_workday_status||busyAttendance===e.user_id} className="mt-1 h-10 w-full rounded-xl border border-border bg-background/70 px-3 text-sm font-medium text-foreground"><option value="bad">Плохая</option><option value="average">Средняя</option><option value="active">Активная</option><option value="turbo">Турбоактивная</option></select></label><div className="mt-3 grid grid-cols-2 gap-2"><button disabled={!!e.today_workday_status||busyAttendance===e.user_id} onClick={()=>void act('salary',{userId:e.user_id,activityLevel:activityLevels[e.user_id]||'average'})} className="rounded-xl bg-primary py-2.5 text-xs font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-40">{e.today_workday_status==='worked'||e.today_workday_status==='auto_worked'?'Отмечен рабочим':e.today_workday_status==='missed'?'День закрыт':e.today_workday_status==='leave'?'Отпуск':busyAttendance===e.user_id?'Сохраняем…':'Отметить рабочим'}</button><button disabled={!!e.today_workday_status||busyAttendance===e.user_id} onClick={()=>void act('non_work_day',{userId:e.user_id})} className="rounded-xl border py-2.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40">{e.today_workday_status==='missed'?'Отмечен пропуском':e.today_workday_status==='worked'||e.today_workday_status==='auto_worked'?'День закрыт':e.today_workday_status==='leave'?'Отпуск':busyAttendance===e.user_id?'Сохраняем…':'Отметить пропущенным'}</button></div></article>)}</section>
 <section className="glass glass-sheen rounded-3xl p-4"><h3 className="font-bold">Другие заявки владельцу</h3>{otherPending.map((p:any)=><article key={p.id} className="mt-3 rounded-2xl border p-3"><b>{p.request_type==='subscription_topup'?'Пополнение PRO POINTS':p.request_type==='subscription_activation'?(p.payload?.subscription==='gold'?'Подписка Золотогорный':'Подписка Game Pass'):p.request_type==='leave_request'?'Заявка на отпуск':p.request_type==='profession_change'?'Заявка на смену профессии':p.payload?.name||p.payload?.item||'Предложение'}</b><p className="mt-1 text-xs text-muted-foreground">{p.requester_name} · {new Date(p.created_at).toLocaleString('ru-RU')}</p><p className="mt-1 text-sm text-muted-foreground">{p.request_type==='subscription_topup'?(`Запрошено: ${p.payload?.desserts} дес. · к пополнению ${p.payload?.proPoints} PRO POINTS. Баланс пополняется владельцем вручную.`):p.request_type==='subscription_activation'?(`Стоимость: ${p.payload?.dessertsPerWeek||3} десерта в неделю · срок после одобрения: 7 дней.`):p.request_type==='leave_request'?(`Период: ${p.payload?.startDate} — ${p.payload?.endDate} · ${p.payload?.days} дн.\nПричина: ${p.payload?.reason}`):p.request_type==='profession_change'?'Новые профессии: '+(p.payload?.professions||[]).join(', '):(p.payload?.description||p.payload?.room||'')}</p>{Array.isArray(p.payload?.items)?<p className="mt-2 text-xs">Предметы: {p.payload.items.join(', ')}</p>:null}<div className="mt-3 grid grid-cols-2 gap-2"><button onClick={()=>void act('review',{id:p.id,status:'approved'})} className="rounded-xl bg-primary py-2 text-xs text-primary-foreground">Одобрить</button><button onClick={()=>void act('review',{id:p.id,status:'cancelled'})} className="rounded-xl border border-destructive/30 py-2 text-xs text-destructive">Отклонить</button></div></article>)}</section>
 {selected?<div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" onClick={()=>setSelected(null)}><div className="glass-strong glass-sheen animate-rise w-full max-w-sm rounded-3xl p-5" onClick={e=>e.stopPropagation()}><h3 className="text-lg font-bold">Профиль сотрудника</h3><label className="mt-3 block text-xs text-muted-foreground">Имя<input value={selected.name} onChange={e=>setSelected({...selected,name:e.target.value})} className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm"/></label><label className="mt-3 block text-xs text-muted-foreground">Профессии через запятую<input value={selected.profession.join(', ')} onChange={e=>setSelected({...selected,profession:e.target.value.split(',').map((x:string)=>x.trim()).filter(Boolean)})} className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm"/></label>{[['fruits','Фрукты']].map(([key,label])=><label key={key} className="mt-3 block text-xs text-muted-foreground">{label}<input type="number" value={selected[key]} onChange={e=>setSelected({...selected,[key]:Number(e.target.value)})} className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm"/></label>)}{selected.is_owner?<p className="mt-3 rounded-xl bg-primary/10 p-3 text-sm font-semibold text-primary">Кубки: ∞ · Проценты: ∞ · Изумруды: ∞</p>:[['cups','Кубки'],['work_percent','Проценты'],['emeralds','Изумруды'],['pro_points','PRO POINTS']].map(([key,label])=><label key={key} className="mt-3 block text-xs text-muted-foreground">{label}<input type="number" value={selected[key]} onChange={e=>setSelected({...selected,[key]:Number(e.target.value)})} className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm"/></label>)}<button onClick={()=>void act('employee_update',{userId:selected.user_id,name:selected.name,profession:selected.profession,fruits:selected.fruits,cups:selected.cups,work_percent:selected.work_percent,emeralds:selected.emeralds,pro_points:selected.pro_points})} className="mt-4 w-full rounded-full bg-primary py-3 font-semibold text-primary-foreground">Сохранить изменения</button><button onClick={()=>setSelected(null)} className="mt-2 w-full rounded-full border py-3 text-sm">Закрыть</button></div></div>:null}{notice?<p className="rounded-xl bg-primary/10 p-3 text-sm">{notice}</p>:null}</section>
}


function CompanySalaryView(){
 const [data,setData]=useState<any>({employee:{work_percent:100,cups:0,emeralds:0},history:[],month:{working_days:0,leave_days:0},leaveRequests:[]})
 const [loading,setLoading]=useState(true),[expanded,setExpanded]=useState(false),[formOpen,setFormOpen]=useState(false),[startDate,setStartDate]=useState(''),[endDate,setEndDate]=useState(''),[reason,setReason]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false)
 async function load(){try{const r=await fetch('/api/company-salary');const d=await r.json();if(r.ok)setData(d);else setNotice(d.error||'Не удалось загрузить зарплату')}finally{setLoading(false)}}
 useEffect(()=>{void load()},[])
 const recent=(data.history||[]).filter((x:any)=>Date.now()-new Date(x.created_at).getTime()<=5*86400000)
 const history=expanded?data.history||[]:recent
 async function requestLeave(){setBusy(true);setNotice('');try{const days=Math.round((Date.parse(endDate+'T00:00:00Z')-Date.parse(startDate+'T00:00:00Z'))/86400000)+1;const r=await fetch('/api/company-requests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'leave_request',payload:{startDate,endDate,reason,days}})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Не удалось отправить заявку');setNotice('Заявка на отпуск отправлена владельцу');setFormOpen(false);setStartDate('');setEndDate('');setReason('');await load()}catch(e){setNotice(e instanceof Error?e.message:'Ошибка отправки')}finally{setBusy(false)}}
 const emp=data.employee||{},month=data.month||{}
 const fmt=(n:number)=>n>0?'+'+n:String(n)
 return <section className="flex flex-col gap-4">
  <header className="glass glass-sheen rounded-3xl p-4"><h2 className="text-xl font-bold">Моя зарплата</h2><p className="mt-1 text-sm text-muted-foreground">Баланс и история начислений по рабочим дням</p></header>
  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
   <article className="glass glass-sheen rounded-3xl p-4"><div className="flex items-center gap-2 text-sm text-muted-foreground"><Percent className="size-4 text-sky-600"/>Баланс процентов</div><p className="mt-2 text-3xl font-bold tabular-nums">{emp.work_percent}%</p></article>
   <article className="glass glass-sheen rounded-3xl p-4"><div className="flex items-center gap-2 text-sm text-muted-foreground"><Trophy className="size-4 text-amber-500"/>Баланс кубков</div><p className="mt-2 text-3xl font-bold tabular-nums">{emp.cups}</p></article>
   <article className="glass glass-sheen rounded-3xl p-4"><div className="flex items-center gap-2 text-sm text-muted-foreground"><Gem className="size-4 text-teal-500"/>Баланс изумрудов</div><p className="mt-2 text-3xl font-bold tabular-nums">{emp.emeralds||0}</p></article>
   <article className="glass glass-sheen rounded-3xl p-4"><div className="flex items-center gap-2 text-sm text-muted-foreground"><Gem className="size-4 text-sky-500"/>PRO POINTS</div><p className="mt-2 text-3xl font-bold tabular-nums">{emp.pro_points||0}</p></article>
  </div>
  <section className="glass glass-sheen rounded-3xl p-4"><div className="flex items-center justify-between gap-2"><div><h3 className="font-bold">Изменения дохода</h3><p className="text-xs text-muted-foreground">Последние пять дней</p></div><History className="size-5 text-muted-foreground"/></div>
   {history.length?<div className="mt-3 flex flex-col gap-2">{history.map((x:any)=><article key={x.id} className="rounded-2xl border border-border/70 bg-background/30 p-3"><div className="flex items-start justify-between gap-2"><b className="text-sm">{x.note||'Изменение баланса'}</b><span className="shrink-0 text-[11px] text-muted-foreground">{new Date(x.created_at).toLocaleDateString('ru-RU')}</span></div><div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold">{Number(x.percent_delta)!==0?<span className={x.percent_delta>0?'text-emerald-600':'text-destructive'}>{fmt(Number(x.percent_delta))}%</span>:null}{Number(x.cups_delta)!==0?<span className={x.cups_delta>0?'text-emerald-600':'text-destructive'}>{fmt(Number(x.cups_delta))} кубков</span>:null}{Number(x.fruits_delta)!==0?<span className={x.fruits_delta>0?'text-emerald-600':'text-destructive'}>{fmt(Number(x.fruits_delta))} фруктов</span>:null}</div></article>)}</div>:<p className="mt-3 text-sm text-muted-foreground">{loading?'Загрузка истории…':'История пока пуста.'}</p>}
   {(data.history||[]).length>5?<button onClick={()=>setExpanded(v=>!v)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-border py-3 text-sm font-semibold">{expanded?'Свернуть историю':'Развернуть · вся история'}<ChevronDown className={cn('size-4 transition-transform',expanded?'rotate-180':'')}/></button>:null}
  </section>
  <section className="glass glass-sheen rounded-3xl p-4"><div className="flex items-center gap-2"><CalendarDays className="size-5 text-primary"/><h3 className="font-bold">Статистика за месяц</h3></div><div className="mt-3 grid grid-cols-2 gap-3"><article className="rounded-2xl bg-foreground/5 p-4"><p className="text-xs text-muted-foreground">Всего рабочих дней</p><p className="mt-1 text-3xl font-bold tabular-nums">{month.working_days||0}</p></article><article className="rounded-2xl bg-foreground/5 p-4"><p className="text-xs text-muted-foreground">Всего дней отпуска</p><p className="mt-1 text-3xl font-bold tabular-nums">{month.leave_days||0}</p></article></div></section>
  <section className="glass glass-sheen rounded-3xl p-4"><div className="flex items-center gap-2"><Clock3 className="size-5 text-primary"/><h3 className="font-bold">Отпуск</h3></div><p className="mt-1 text-sm text-muted-foreground">Укажите период и причину. После одобрения владельцем списание процентов за весь период произойдёт сразу: 6 процентных пунктов за каждый день.</p><button onClick={()=>setFormOpen(v=>!v)} className="mt-3 w-full rounded-2xl bg-primary px-4 py-3 font-semibold text-primary-foreground">Подать заявку на отпуск</button>
   {formOpen?<div className="mt-3 rounded-2xl border border-border p-3"><label className="block text-xs font-semibold">Первый день отпуска<input type="date" value={startDate} min={new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Yekaterinburg'}).format(new Date())} onChange={e=>setStartDate(e.target.value)} className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm"/></label><label className="mt-3 block text-xs font-semibold">Последний день отпуска<input type="date" value={endDate} min={startDate||new Date().toLocaleDateString('en-CA')} onChange={e=>setEndDate(e.target.value)} className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm"/></label><label className="mt-3 block text-xs font-semibold">Причина<textarea value={reason} onChange={e=>setReason(e.target.value)} rows={3} maxLength={1000} placeholder="Опишите причину отпуска…" className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm"/></label>{startDate&&endDate&&endDate>=startDate?<p className="mt-2 text-xs text-muted-foreground">Продолжительность: {Math.round((Date.parse(endDate+'T00:00:00Z')-Date.parse(startDate+'T00:00:00Z'))/86400000)+1} дн. · Списание после одобрения: до {((Math.round((Date.parse(endDate+'T00:00:00Z')-Date.parse(startDate+'T00:00:00Z'))/86400000)+1)*6)} п.п.</p>:null}<button disabled={busy||!startDate||!endDate||endDate<startDate||!reason.trim()} onClick={()=>void requestLeave()} className="mt-3 w-full rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-40">{busy?'Отправка…':'Отправить заявку'}</button></div>:null}
   {(data.leaveRequests||[]).length?<div className="mt-4"><h4 className="text-sm font-semibold">Мои заявки</h4>{data.leaveRequests.map((x:any)=><div key={x.id} className="mt-2 rounded-xl bg-foreground/5 p-3 text-xs"><b>{x.payload?.startDate} — {x.payload?.endDate}</b><span className="ml-2">{x.status==='pending'?'На рассмотрении':x.status==='approved'?'Одобрено':'Отклонено'}</span><p className="mt-1 text-muted-foreground">{x.payload?.reason}</p></div>)}</div>:null}
  </section>
  {notice?<p className="rounded-xl bg-primary/10 p-3 text-sm text-primary">{notice}</p>:null}
 </section>
}

function CompanyTasksView(){
 const [data,setData]=useState<any>({tasks:[],feed:[],employees:[],isOwner:false}),[selectedProfile,setSelectedProfile]=useState<any>(null),[tokens,setTokens]=useState<any>({wallet:{progressTokens:0,weekNumber:1,multiplier:'1.0'},caseSlots:[],cases:[]})
 const [busy,setBusy]=useState<string|null>(null),[notice,setNotice]=useState(''),[caseResult,setCaseResult]=useState<any>(null),[spinning,setSpinning]=useState(false),[rouletteStrip,setRouletteStrip]=useState<string[]>([]),[rouletteStopped,setRouletteStopped]=useState(false)
 const [openSubmit,setOpenSubmit]=useState<string|null>(null),[submissionText,setSubmissionText]=useState(''),[submissionFile,setSubmissionFile]=useState<File|null>(null)
 const [extraOpen,setExtraOpen]=useState(false),[extraTitle,setExtraTitle]=useState(''),[extraText,setExtraText]=useState(''),[extraFile,setExtraFile]=useState<File|null>(null)
 async function load(){const [r,tr,er]=await Promise.all([fetch('/api/company-tasks'),fetch('/api/company-tokens'),fetch('/api/company-employees')]);const d=await r.json(),td=await tr.json(),ed=await er.json();if(r.ok)setData({...d,employees:ed.employees||[]});else setNotice(d.error||'Не удалось загрузить задачи');if(tr.ok)setTokens(td)}
 useEffect(()=>{void load();const timer=window.setInterval(()=>void load(),20000);return()=>window.clearInterval(timer)},[])
 async function upload(file:File){if(file.size>10*1024*1024)throw new Error('Фотография должна быть не больше 10 МБ');const sig=await fetch('/api/uploads/signature',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({resourceType:'image'})});const s=await sig.json();if(!sig.ok)throw new Error(s.error||'Не удалось подготовить фото');const body=new FormData();body.append('file',file);body.append('api_key',s.apiKey);body.append('timestamp',String(s.timestamp));body.append('folder',s.folder);body.append('tags',s.tags);body.append('backup','false');body.append('signature',s.signature);const res=await fetch(`https://api.cloudinary.com/v1_1/${s.cloudName}/image/upload`,{method:'POST',body});const result=await res.json();if(!res.ok)throw new Error(result.error?.message||'Не удалось загрузить фото');return String(result.secure_url)}
 async function submit(id:string){setBusy(id);try{const imageUrl=submissionFile?await upload(submissionFile):null;const r=await fetch('/api/company-tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'submit',assignmentId:id,description:submissionText,imageUrl})});const d=await r.json();if(!r.ok)throw new Error(d.error);setNotice('Общий отчёт отправлен на проверку всем участникам задания');setOpenSubmit(null);setSubmissionText('');setSubmissionFile(null);await load()}catch(e){setNotice(e instanceof Error?e.message:'Ошибка')}finally{setBusy(null)}}
 async function sendExtra(){setBusy('extra');try{const imageUrl=extraFile?await upload(extraFile):null;const r=await fetch('/api/company-tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'extra_result',title:extraTitle,description:extraText,imageUrl})});const d=await r.json();if(!r.ok)throw new Error(d.error);setNotice('Дополнительный результат отправлен владельцу на рассмотрение');setExtraOpen(false);setExtraTitle('');setExtraText('');setExtraFile(null);await load()}catch(e){setNotice(e instanceof Error?e.message:'Ошибка')}finally{setBusy(null)}}
 async function openCase(number:number){setBusy('case-'+number);setNotice('');setCaseResult(null);setRouletteStopped(false);setSpinning(true);try{const r=await fetch('/api/company-tokens',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'open',caseNumber:number})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Не удалось открыть кейс');const kinds=['bronze','silver','gold','diamond'];const target=25;const strip=Array.from({length:31},(_,i)=>kinds[Math.floor(Math.random()*kinds.length)]);strip[target]=d.case.type;setRouletteStrip(strip);window.setTimeout(()=>setRouletteStopped(true),80);window.setTimeout(()=>{setCaseResult(d.case);setSpinning(false);setBusy(null);void load()},4380)}catch(e){setSpinning(false);setBusy(null);setNotice(e instanceof Error?e.message:'Ошибка открытия кейса')}}
 const tasks=data.tasks||[],active=tasks.filter((x:any)=>['active','rejected'].includes(x.assignment_status)),completed=tasks.filter((x:any)=>x.assignment_status==='completed'),overdue=tasks.filter((x:any)=>x.assignment_status==='overdue'),submitted=tasks.filter((x:any)=>x.assignment_status==='submitted')
 const caseNames:any={bronze:'Бронзовый',silver:'Серебряный',gold:'Золотой',diamond:'Алмазный'}
 const rewardLine=(r:any)=>`${r?.fruits||0} фруктов · ${r?.percent||0}% · ${r?.emeralds||0} изумрудов · ${r?.cups||0} кубков`
 const card=(t:any)=><article key={t.assignment_id} className="glass glass-sheen animate-rise rounded-2xl p-4"><div className="flex items-start justify-between gap-2"><h4 className="font-semibold">{t.title}</h4><span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">{t.is_shared?'Общая':'Личная'}</span></div><p className="mt-2 text-sm text-muted-foreground">{t.description}</p><div className="mt-3 flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-primary/10 px-2.5 py-1 font-bold text-primary">+{t.tokens_reward||0} Tokens</span><span>Срок: <b>{new Date(t.due_at).toLocaleString('ru-RU')}</b></span></div>{t.is_shared?<div className="mt-3 rounded-xl bg-foreground/5 p-3"><b className="text-xs">С кем выполняется</b><div className="mt-2 flex flex-wrap gap-2">{(t.participants||[]).map((x:any)=><button type="button" key={x.user_id} onClick={()=>setSelectedProfile((data.employees||[]).find((p:any)=>p.userId===x.user_id)||{userId:x.user_id,name:x.name,profession:[]})} className="rounded-full border border-border px-2.5 py-1 text-xs hover:border-primary/40 hover:bg-primary/5">{x.name}{x.user_id===data.currentUserId?' · вы':''} · Профиль</button>)}</div></div>:null}{Object.values(t.extra_rewards||{}).some((x:any)=>Number(x)>0)?<div className="mt-3 rounded-xl bg-primary/8 p-3 text-xs"><b>Дополнительная награда:</b> {Number(t.extra_rewards.cups)||0} кубков · {Number(t.extra_rewards.percent)||0}% · {Number(t.extra_rewards.emeralds)||0} изумрудов</div>:null}{t.assignment_status==='overdue'&&t.review_note?<p className="mt-2 rounded-xl bg-destructive/10 p-2 text-xs text-destructive">{t.review_note}</p>:null}<div className="mt-3 flex items-center justify-between gap-2"><span className="text-xs font-semibold">{({active:'В работе',submitted:'На проверке',completed:'Выполнено',overdue:'Невыполнение задачи',rejected:'Возвращено на доработку'} as any)[t.assignment_status]}</span>{['active','rejected'].includes(t.assignment_status)?<button disabled={busy===t.assignment_id} onClick={()=>{setOpenSubmit(openSubmit===t.assignment_id?null:t.assignment_id);setSubmissionText('');setSubmissionFile(null)}} className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">Отправить на проверку</button>:null}</div>{openSubmit===t.assignment_id?<div className="mt-3 rounded-2xl border border-primary/20 p-3"><label className="block text-xs font-semibold">Описание результата <span className="font-normal text-muted-foreground">(необязательно)</span><textarea value={submissionText} onChange={e=>setSubmissionText(e.target.value)} rows={3} placeholder="Расскажите, что именно сделано…" className="mt-2 w-full rounded-xl bg-foreground/5 p-3 text-sm outline-none"/></label><label className="mt-3 flex cursor-pointer items-center gap-2 rounded-xl bg-foreground/5 p-3 text-sm"><ImagePlus className="size-4 text-primary"/> {submissionFile?submissionFile.name:'Добавить фотографию (необязательно)'}<input type="file" accept="image/*" className="hidden" onChange={e=>setSubmissionFile(e.target.files?.[0]||null)}/></label><button disabled={busy===t.assignment_id} onClick={()=>void submit(t.assignment_id)} className="mt-3 w-full rounded-full bg-primary py-2.5 text-sm font-semibold text-primary-foreground">{busy===t.assignment_id?'Отправка…':'Отправить отчёт'}</button></div>:null}</article>
 const feed=data.feed||[],progress=Number(tokens.wallet?.progressTokens||0),week=Number(tokens.wallet?.weekNumber||1)
 return <section className="flex flex-col gap-4">
  <div className="glass glass-sheen animate-rise rounded-3xl p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-xs uppercase tracking-wider text-muted-foreground">Недельная серия</p><h2 className="mt-1 text-2xl font-bold">Неделя {week}</h2><p className="mt-1 text-sm text-muted-foreground">Множитель наград кейсов ×{week}.0</p></div><span className="inline-flex shrink-0 items-center rounded-full border border-primary/20 bg-primary/10 px-3.5 py-2 text-sm font-bold tabular-nums text-primary">{progress}/500 Tokens</span></div><div className="relative mt-7 mb-3">
    <div className="relative flex h-[70px] items-start justify-between">
     <div className="absolute left-[18px] right-[18px] top-[13px] h-2.5 overflow-hidden rounded-full bg-foreground/10"><div className="h-full rounded-full bg-primary transition-all duration-700" style={{width:Math.min(100,progress/5)+'%'}}/></div>
     <div className="relative z-10 flex w-9 shrink-0 flex-col items-center text-center">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground shadow-sm" aria-label="Начало">
       <Flag className="size-5"/>
      </span>
      <span className="mt-2 whitespace-nowrap text-[10px] font-semibold text-muted-foreground">Начало</span>
     </div>
     {(tokens.caseSlots||[]).map((slot:any)=><div key={slot.number} className="relative z-10 flex w-9 shrink-0 flex-col items-center text-center">
      <button type="button" disabled={!slot.unlocked||slot.opened||busy!==null} onClick={()=>void openCase(slot.number)} className={cn('relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full border shadow-sm transition-all',slot.opened?'border-emerald-500 bg-emerald-500 text-white':slot.unlocked?'cursor-pointer border-blue-500 bg-blue-600 text-white ring-4 ring-blue-500/15 hover:bg-blue-700 active:scale-95':'cursor-default border-border bg-background text-muted-foreground')} aria-label={slot.opened?'Кейс открыт':slot.unlocked?'Открыть кейс '+slot.number:'Кейс закрыт'}>
       <Gift className="size-5"/>
      </button>
      <span className={cn('mt-2 whitespace-nowrap text-[10px] font-semibold',slot.opened?'text-emerald-600':slot.unlocked?'text-blue-600':'text-muted-foreground')}>{slot.opened?'Открыт':slot.unlocked?'Открыть':(slot.number*100)+' Tokens'}</span>
     </div>)}
    </div>
   </div>
   <p className="mt-3 text-xs text-muted-foreground">В выходные прогресс сохраняется.</p>
  </div>
  {spinning?<div className="glass glass-sheen overflow-hidden rounded-3xl p-4 text-center"><h3 className="font-bold">Рулетка кейсов</h3><p className="mt-1 text-xs text-muted-foreground">Стрелка показывает выигрышный кейс</p><div className="relative mt-4 h-28 overflow-hidden rounded-2xl border border-primary/20 bg-foreground/[0.035]"><div className="pointer-events-none absolute inset-y-0 left-1/2 z-20 w-0.5 -translate-x-1/2 bg-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.65)]"/><div className="pointer-events-none absolute left-1/2 top-0 z-30 -translate-x-1/2 text-blue-500"><span className="block -translate-x-1/2 text-xl leading-none">▼</span></div><div className="absolute left-1/2 top-1/2 flex w-max -translate-y-1/2 gap-2 transition-transform duration-[4200ms] ease-[cubic-bezier(0.08,0.72,0.12,1)]" style={{transform:rouletteStopped?'translateX(-2240px)':'translateX(0)'}}>{rouletteStrip.map((kind,i)=><div key={i} className={cn('flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-xl border bg-background shadow-sm',kind==='bronze'?'border-amber-700/40':kind==='silver'?'border-slate-400/50':kind==='gold'?'border-yellow-500/50':'border-cyan-400/50')}><Package className={cn('size-7',kind==='bronze'?'text-amber-700':kind==='silver'?'text-slate-400':kind==='gold'?'text-yellow-500':'text-cyan-500')}/><span className="mt-1 text-[9px] font-bold">{{bronze:'Бронза',silver:'Серебро',gold:'Золото',diamond:'Алмаз'}[kind]}</span></div>)}</div></div><p className="mt-3 text-xs text-muted-foreground">Рулетка замедляется и останавливается на результате, выбранном сервером.</p></div>:null}
  {caseResult?<div className="glass glass-sheen rounded-3xl border border-primary/30 p-4"><div className="flex items-center justify-between"><div><p className="text-xs uppercase tracking-wider text-muted-foreground">Ваш результат</p><h3 className="mt-1 text-xl font-bold">{caseNames[caseResult.type]} кейс</h3></div><span className="rounded-full bg-primary/10 px-3 py-1.5 text-sm font-bold text-primary">×{Number(caseResult.multiplier).toFixed(1)}</span></div><p className="mt-3 text-sm">{rewardLine(caseResult.reward)}</p><button onClick={()=>setCaseResult(null)} className="mt-3 w-full rounded-full border border-border py-2.5 text-sm font-semibold">Закрыть</button></div>:null}
  {notice?<p className="rounded-xl bg-primary/10 p-3 text-sm text-primary">{notice}</p>:null}
  <div className="glass glass-sheen animate-rise rounded-3xl p-4"><h2 className="text-xl font-bold">Мои задачи</h2><p className="mt-1 text-sm text-muted-foreground">Tokens начисляются за каждое подтверждённое задание — без дневного лимита.</p><div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{[['Незавершённые',active.length],['На проверке',submitted.length],['Выполнено',completed.length],['Невыполнено',overdue.length]].map(([l,n])=><div key={String(l)} className="rounded-xl bg-foreground/5 p-3"><span className="block text-xs text-muted-foreground">{l}</span><b className="mt-1 block text-xl tabular-nums">{n}</b></div>)}</div></div>
  {[['Незавершённые',active],['На проверке',submitted],['Выполненные',completed],['Невыполненные',overdue]].map(([label,list]:any)=><section key={label} className="glass glass-sheen rounded-3xl p-4"><h3 className="font-bold">{label} <span className="text-xs text-muted-foreground">({list.length})</span></h3>{list.length?<div className="mt-3 flex flex-col gap-2">{list.map(card)}</div>:<p className="mt-2 text-sm text-muted-foreground">Здесь пока пусто.</p>}</section>)}
  <section className="glass glass-sheen rounded-3xl p-4"><h3 className="font-bold">Мои дополнительные результаты</h3>{(data.extraResults||[]).filter((x:any)=>x.user_id===data.currentUserId).map((x:any)=><p key={x.id} className="mt-2 text-sm">{x.title} · {x.status==='pending'?'На рассмотрении':x.status==='approved'?'Одобрено':'Не одобрено'}</p>)}{!data.extraResults?.some((x:any)=>x.user_id===data.currentUserId)?<p className="mt-2 text-sm text-muted-foreground">Отправленные дополнительные результаты будут отображаться здесь и в общей ленте.</p>:null}</section>
  <div className="pt-1"><button type="button" onClick={()=>setExtraOpen(v=>!v)} className="flex w-full min-h-[56px] items-center justify-center gap-2 rounded-2xl border border-sky-600/30 bg-gradient-to-r from-sky-600 to-blue-600 px-5 py-4 text-sm font-bold text-white"><Plus className="size-4"/>Сообщить о дополнительном результате</button>{extraOpen?<div className="glass mt-3 rounded-2xl p-4"><h3 className="font-semibold">Дополнительный результат</h3><p className="mt-1 text-xs text-muted-foreground">Расскажите о полезной работе, улучшении или инициативе.</p><input value={extraTitle} onChange={e=>setExtraTitle(e.target.value)} placeholder="Краткое название результата" className="mt-3 w-full rounded-xl bg-foreground/5 p-3 text-sm outline-none"/><textarea value={extraText} onChange={e=>setExtraText(e.target.value)} rows={3} placeholder="Что именно вы сделали?" className="mt-2 w-full rounded-xl bg-foreground/5 p-3 text-sm outline-none"/><label className="mt-2 flex cursor-pointer items-center gap-2 rounded-xl bg-foreground/5 p-3 text-sm"><ImagePlus className="size-4 text-primary"/>{extraFile?extraFile.name:'Добавить фотографию (необязательно)'}<input type="file" accept="image/*" className="hidden" onChange={e=>setExtraFile(e.target.files?.[0]||null)}/></label><button disabled={busy==='extra'||!extraTitle.trim()||(!extraText.trim()&&!extraFile)} onClick={()=>void sendExtra()} className="mt-3 w-full rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-40">{busy==='extra'?'Отправка…':'Отправить владельцу'}</button></div>:null}</div>
  {selectedProfile?<div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4" onClick={()=>setSelectedProfile(null)}><div className="glass-strong glass-sheen w-full max-w-sm rounded-3xl p-5 shadow-2xl" onClick={e=>e.stopPropagation()}><h3 className="text-lg font-bold">Профиль сотрудника</h3><p className="mt-2 text-xl font-semibold">{selectedProfile.name}</p><p className="mt-1 text-sm text-muted-foreground">{(selectedProfile.profession||[]).join(', ')||'Профессия загружается'}</p><div className="mt-4 grid grid-cols-2 gap-2">{[['Фрукты',selectedProfile.fruits??'—'],['Кубки',selectedProfile.cups??'—'],['Проценты',selectedProfile.workPercent??'—'],['Изумруды',selectedProfile.emeralds??'—']].map(([label,value])=><div key={String(label)} className="rounded-xl bg-foreground/5 p-3"><span className="block text-xs text-muted-foreground">{label}</span><b className="mt-1 block">{value}</b></div>)}</div><p className="mt-3 text-xs text-muted-foreground">Лига: {selectedProfile.league||'—'} · Ранг: {selectedProfile.rank||'не назначен'}</p><button onClick={()=>setSelectedProfile(null)} className="mt-4 w-full rounded-full border border-border py-3 text-sm font-semibold">Закрыть профиль</button></div></div>:null}
  <section className="glass glass-sheen rounded-3xl p-4"><div className="flex items-center justify-between"><div><h3 className="font-bold">LIVE · Лента компании</h3><p className="text-xs text-muted-foreground">История результатов всех сотрудников</p></div><span className="rounded-full bg-red-500/10 px-2.5 py-1 text-[10px] font-bold text-red-500">LIVE</span></div>{feed.length?<div className="mt-3 flex flex-col gap-2">{feed.map((x:any)=><article key={x.event_kind+x.event_id} className="rounded-2xl border border-border/70 bg-background/30 p-3"><div className="flex items-center justify-between gap-2"><b className="text-sm">{x.title}</b><span className="text-[10px] font-semibold">{x.event_status==='completed'?'Выполнено':x.event_status==='overdue'?'Невыполнение':x.event_status==='rejected'?'Возвращено':'Доп. результат'}</span></div><p className="mt-1 text-xs text-muted-foreground">{x.employee_name} · {new Date(x.event_at).toLocaleString('ru-RU')}</p>{x.description?<p className="mt-2 whitespace-pre-wrap text-sm">{x.description}</p>:null}{x.image_url?<a href={x.image_url} target="_blank" rel="noreferrer" className="mt-2 block"><img src={x.image_url} alt="Фото результата" className="max-h-64 w-full rounded-xl object-cover"/></a>:null}</article>)}</div>:<p className="mt-3 text-sm text-muted-foreground">Лента пока пуста.</p>}</section>
 </section>
}

function AdminTasksView(){
 const [data,setData]=useState<any>({employees:[],queue:[],extraResults:[]}),[title,setTitle]=useState(''),[description,setDescription]=useState(''),[professions,setProfessions]=useState<string[]>([]),[tokensReward,setTokensReward]=useState('100'),[cups,setCups]=useState('0'),[percent,setPercent]=useState('0'),[emeralds,setEmeralds]=useState('0')
 const [notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[grantAmount,setGrantAmount]=useState('100'),[grantUsers,setGrantUsers]=useState<string[]>([]),[grantAll,setGrantAll]=useState(true)
 async function load(){const r=await fetch('/api/company-tasks');const d=await r.json();if(r.ok)setData(d)}
 useEffect(()=>{void load()},[])
 function toggleProfession(p:string){setProfessions(v=>v.includes(p)?v.filter(x=>x!==p):p==='Разнорабочий'?['Разнорабочий']:[...v.filter(x=>x!=='Разнорабочий'),p])}
 async function create(){setBusy(true);setNotice('');try{const r=await fetch('/api/company-tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'create',title,description,professions,tokensReward:Number(tokensReward),rewards:{cups,percent,emeralds}})});const d=await r.json();if(!r.ok)throw new Error(d.error);setNotice('Задача создана: '+d.assignedCount+' сотрудник(ов) получили назначение');setTitle('');setDescription('');setProfessions([]);setTokensReward('100');await load()}catch(e){setNotice(e instanceof Error?e.message:'Ошибка создания')}finally{setBusy(false)}}
 async function review(assignmentId:string,decision:string){setBusy(true);try{const r=await fetch('/api/company-tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'review',assignmentId,decision})});const d=await r.json();if(!r.ok)throw new Error(d.error);setNotice(decision==='approve'?'Задание одобрено. Награда и Tokens начислены всем участникам.':'Отчёт возвращён на доработку всем участникам.');await load()}catch(e){setNotice(e instanceof Error?e.message:'Ошибка')}finally{setBusy(false)}}
 async function reviewExtra(id:string,decision:string){const r=await fetch('/api/company-tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'review_extra',id,decision})});const d=await r.json();if(!r.ok)setNotice(d.error||'Ошибка');else setNotice(decision==='approve'?'Дополнительный результат одобрен':'Дополнительный результат не одобрен');await load()}
 async function grant(){setBusy(true);setNotice('');try{const r=await fetch('/api/company-tokens',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'grant',amount:Number(grantAmount),all:grantAll,userIds:grantUsers})});const d=await r.json();if(!r.ok)throw new Error(d.error);setNotice('Выдано '+d.total+' Tokens для '+d.granted+' сотрудник(ов). Прогресс кейсов обновлён.');await load()}catch(e){setNotice(e instanceof Error?e.message:'Не удалось выдать Tokens')}finally{setBusy(false)}}
 if(!data.isOwner)return <div className="glass rounded-3xl p-4 text-sm text-muted-foreground">Управление задачами доступно владельцу.</div>
 const professionsList=['Разведчик','Охранник','Строитель','Разнорабочий']
 return <section className="glass glass-sheen animate-rise rounded-3xl p-4"><div className="flex items-center gap-2"><ClipboardList className="size-5 text-primary"/><div><h2 className="text-lg font-bold">Управление заданиями</h2><p className="text-xs text-muted-foreground">Поручения по профессиям · Tokens · общая проверка</p></div></div>
 <div className="mt-4 rounded-2xl border border-border/70 p-3"><h3 className="font-semibold">Создать задание</h3><label className="mt-3 block text-xs text-muted-foreground">Название<input value={title} onChange={e=>setTitle(e.target.value)} className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm" placeholder="Название задания"/></label><label className="mt-3 block text-xs text-muted-foreground">Описание<textarea value={description} onChange={e=>setDescription(e.target.value)} rows={3} className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm" placeholder="Что нужно выполнить"/></label><p className="mt-3 text-xs font-semibold">Назначить профессиям</p><div className="mt-2 grid grid-cols-2 gap-2">{professionsList.map(p=><label key={p} className={cn('flex items-center gap-2 rounded-xl border p-3 text-xs',professions.includes(p)?'border-primary/40 bg-primary/10':'border-border/60')}><input type="checkbox" checked={professions.includes(p)} onChange={()=>toggleProfession(p)}/><span className="font-semibold">{p}</span></label>)}</div><p className="mt-1 text-[11px] text-muted-foreground">Разнорабочие видят задания всех выбранных профессий. Сотрудники с двумя профессиями видят задания по каждой из них.</p><label className="mt-3 block text-xs text-muted-foreground">Награда Tokens<input type="number" min="0" max="1000000" value={tokensReward} onChange={e=>setTokensReward(e.target.value)} className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm"/><span className="mt-1 block">Tokens начисляются каждому участнику после одобрения. Дневного лимита нет.</span></label><p className="mt-3 rounded-xl bg-primary/5 p-3 text-xs text-muted-foreground">Срок отчёта — 24 часа с момента назначения. Если никто не отправит отчёт вовремя, задание автоматически перейдёт в «Невыполненные».</p><div className="mt-4 rounded-xl bg-primary/5 p-3"><b className="text-sm">Дополнительная награда — необязательно</b><div className="mt-2 grid grid-cols-3 gap-2">{[['Кубки',cups,setCups],['Проценты',percent,setPercent],['Изумруды',emeralds,setEmeralds]].map(([l,v,fn]:any)=><label key={l} className="text-xs text-muted-foreground">{l}<input type="number" min="0" value={v} onChange={e=>fn(e.target.value)} className="mt-1 w-full rounded-lg bg-background p-2 text-sm"/></label>)}</div></div><button disabled={busy||!title.trim()||!description.trim()||!professions.length||Number(tokensReward)<0} onClick={()=>void create()} className="mt-4 w-full rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-40">{busy?'Создание…':'Создать задание'}</button></div>
 <div className="mt-4 rounded-2xl border border-primary/20 p-3"><h3 className="font-semibold">Выдать Tokens вручную</h3><p className="mt-1 text-xs text-muted-foreground">Начисление сразу учитывается в прогрессе кейсов и недельной серии.</p><label className="mt-3 block text-xs text-muted-foreground">Количество Tokens<input type="number" min="1" value={grantAmount} onChange={e=>setGrantAmount(e.target.value)} className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm"/></label><label className="mt-3 flex items-center gap-2 rounded-xl bg-foreground/5 p-3 text-sm"><input type="checkbox" checked={grantAll} onChange={e=>setGrantAll(e.target.checked)}/>Выдать всем сотрудникам</label>{!grantAll?<div className="mt-2 max-h-48 overflow-y-auto rounded-xl bg-foreground/5 p-2">{data.employees.map((e:any)=><label key={e.user_id} className="flex items-center gap-2 border-b border-border/50 p-2 text-xs"><input type="checkbox" checked={grantUsers.includes(e.user_id)} onChange={()=>setGrantUsers(v=>v.includes(e.user_id)?v.filter(x=>x!==e.user_id):[...v,e.user_id])}/><span>{e.name}</span><span className="ml-auto text-muted-foreground">{e.profession.join(', ')}</span></label>)}</div>:null}<button disabled={busy||Number(grantAmount)<1||(!grantAll&&!grantUsers.length)} onClick={()=>void grant()} className="mt-3 w-full rounded-full border border-primary/30 py-3 text-sm font-semibold text-primary disabled:opacity-40">{busy?'Начисление…':'Выдать Tokens'}</button></div>
 <div className="mt-4 rounded-2xl border border-border/70 p-3"><h3 className="font-semibold">Заявки на проверку <span className="text-xs text-muted-foreground">({data.queue.length})</span></h3>{data.queue.length?data.queue.map((q:any)=><article key={q.task_id} className="mt-3 rounded-xl bg-foreground/5 p-3"><b className="text-sm">{q.title}</b><p className="mt-1 text-xs text-muted-foreground">Участники: {(q.participants||[]).map((x:any)=>x.name).join(', ')} · {new Date(q.submitted_at).toLocaleString('ru-RU')}</p><p className="mt-2 text-sm">{q.submission_description||'Участник не добавил описание результата.'}</p>{q.submission_image_url?<a href={q.submission_image_url} target="_blank" rel="noreferrer" className="mt-2 block"><img src={q.submission_image_url} alt="Фото отчёта" className="max-h-64 w-full rounded-xl object-cover"/></a>:null}<div className="mt-2 text-xs">Награда каждому: +{q.tokens_reward||0} Tokens · {q.extra_rewards?.cups||0} куб. · {q.extra_rewards?.percent||0}% · {q.extra_rewards?.emeralds||0} изум.</div><div className="mt-3 grid grid-cols-2 gap-2"><button disabled={busy} onClick={()=>void review(q.assignment_id,'approve')} className="rounded-xl bg-primary py-2.5 text-xs font-semibold text-primary-foreground">Одобрить всем</button><button disabled={busy} onClick={()=>void review(q.assignment_id,'reject')} className="rounded-xl border py-2.5 text-xs font-semibold">Вернуть на доработку</button></div></article>):<p className="mt-2 text-sm text-muted-foreground">Заявок пока нет.</p>}</div>
 <div className="mt-4 rounded-2xl border border-border/70 p-3"><h3 className="font-semibold">Дополнительные результаты на рассмотрении <span className="text-xs text-muted-foreground">({(data.extraResults||[]).length})</span></h3>{data.extraResults?.length?data.extraResults.map((x:any)=><article key={x.id} className="mt-3 rounded-xl bg-foreground/5 p-3"><b className="text-sm">{x.title}</b><p className="mt-1 text-xs text-muted-foreground">{x.employee_name} · {new Date(x.created_at).toLocaleString('ru-RU')}</p>{x.description?<p className="mt-2 text-sm">{x.description}</p>:null}{x.image_url?<a href={x.image_url} target="_blank" rel="noreferrer" className="mt-2 block"><img src={x.image_url} alt="Фото дополнительного результата" className="max-h-64 w-full rounded-xl object-cover"/></a>:null}<div className="mt-3 grid grid-cols-2 gap-2"><button onClick={()=>void reviewExtra(x.id,'approve')} className="rounded-xl bg-primary py-2.5 text-xs font-semibold text-primary-foreground">Одобрить</button><button onClick={()=>void reviewExtra(x.id,'reject')} className="rounded-xl border py-2.5 text-xs font-semibold">Не одобрять</button></div></article>):<p className="mt-2 text-sm text-muted-foreground">Новых результатов пока нет.</p>}</div>{notice?<p className="mt-3 rounded-xl bg-primary/10 p-3 text-sm text-primary">{notice}</p>:null}</section>
}


function StoreView() {
  const [section, setSection] = useState<'subscriptions' | 'games'>('subscriptions')
  return (
    <section className="flex min-w-0 flex-col gap-4 pb-8">
      <div className="glass glass-sheen rounded-3xl border border-primary/20 p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Первогорный · единый каталог</p>
        <h2 className="mt-1 font-display text-2xl font-bold">Магазин</h2>
        <p className="mt-1 text-sm text-muted-foreground">Подписки и игровые товары теперь собраны в одном месте.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-foreground/5 p-1.5">
        <button type="button" onClick={() => setSection('subscriptions')} aria-pressed={section === 'subscriptions'} className={cn('flex min-h-11 items-center justify-center gap-2 rounded-xl px-2 text-sm font-semibold transition', section === 'subscriptions' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground')}><Gem className="size-4"/>Подписки</button>
        <button type="button" onClick={() => setSection('games')} aria-pressed={section === 'games'} className={cn('flex min-h-11 items-center justify-center gap-2 rounded-xl px-2 text-sm font-semibold transition', section === 'games' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground')}><Gamepad2 className="size-4"/>Первогорный Games</button>
      </div>
      {section === 'games' ? <GamesShopView /> : <SubscriptionShopView />}
    </section>
  )
}

function SubscriptionShopView() {
  const [dialog, setDialog] = useState<'pro' | 'gold' | 'game-pass' | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [desserts, setDesserts] = useState('1')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{text:string;error?:boolean}|null>(null)
  const [sent, setSent] = useState<string[]>([])
  const proPoints = Math.max(0, Math.min(100, Math.floor(Number(desserts) || 0))) * 7
  async function submitRequest() {
    if (!dialog) return
    setBusy(true); setNotice(null)
    try {
      const type = dialog === 'pro' ? 'subscription_topup' : 'subscription_activation'
      const payload = dialog === 'pro' ? { desserts: Number(desserts) } : { subscription: dialog }
      const response = await fetch('/api/company-requests', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({type,payload}) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось отправить заявку')
      setSent((current)=>[...current,dialog])
      setNotice({text: dialog === 'pro' ? 'Заявка на пополнение PRO POINTS отправлена боссу.' : 'Заявка на подписку отправлена боссу.'})
      setDialog(null); setConfirm(false)
    } catch(error) { setNotice({text:error instanceof Error?error.message:'Не удалось отправить заявку',error:true}) }
    finally { setBusy(false) }
  }
  const cards = [
    {
      id: 'pro',
      name: 'PRO',
      eyebrow: 'Подписка компании',
      description: 'Дополнительные возможности, товары и услуги компании.',
      icon: Gem,
      benefits: ['Доступ к канцелярии', 'Пластилин и краски', 'Услуги Пузырькова', 'Сезонные скидки и преимущества', 'Охранник без отдельного разрешения'],
    },
    {
      id: 'gold',
      name: 'Золотогорный',
      eyebrow: 'Комфорт и привилегии',
      description: 'Больше комфорта и персональных преимуществ на территории компании.',
      icon: Crown,
      benefits: ['Более комфортные гамаки', 'Собственный столик', 'Один личный охранник', 'Возможность занять гамак босса с его разрешения', 'Приоритет в акциях', 'Улучшенное оборудование: лопаты и другие инструменты'],
    },
    {
      id: 'game-pass',
      name: 'Game Pass',
      eyebrow: 'Игровой доступ',
      description: 'Расширенные игровые возможности и привилегии в залах.',
      icon: Gamepad2,
      benefits: ['Доступ во все залы', 'Доступ в кинотеатр', 'Значок VIP-игрока', '×2 изумрудов', 'VIP-переходы', 'Охрана в бункере', 'Бронирование товаров на рынке', '+6 сердец навсегда', 'Дополнительные преимущества в залах'],
    },
  ]
  return (
    <div className="flex flex-col gap-4">
      {cards.map((card, index) => (
        <article key={card.id} className={cn('glass glass-sheen overflow-hidden rounded-3xl border p-4 sm:p-5', index === 1 ? 'border-amber-400/35' : 'border-border/70')}>
          <div className="flex items-start gap-3">
            <span className={cn('flex size-12 shrink-0 items-center justify-center rounded-2xl', index === 1 ? 'bg-amber-400/15 text-amber-600' : 'bg-primary/10 text-primary')}><card.icon className="size-6"/></span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{card.eyebrow}</p>
              <h3 className="mt-0.5 font-display text-xl font-bold">{card.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{card.description}</p>
            </div>
          </div>
          <div className="mt-4 rounded-2xl bg-foreground/[0.035] p-3">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">Преимущества</p>
            <ul className="space-y-2">
              {card.benefits.map((benefit) => <li key={benefit} className="flex items-start gap-2 text-sm"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary"/><span>{benefit}</span></li>)}
            </ul>
          </div>
          {card.id === 'pro' ? (
            <div className="mt-3 rounded-2xl border border-primary/15 bg-primary/[0.045] p-3">
              <div className="flex items-center justify-between gap-2"><p className="text-sm font-bold">PRO POINTS</p><span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">1 десерт = 7</span></div>
              
              <p className="mt-3 text-xs font-bold uppercase tracking-wide text-muted-foreground">Списание PRO POINTS</p>
              <div className="mt-2 divide-y divide-border/70">
                {[
                  ['Карандаши и ластик','4'],
                  ['Ручка','3'],
                  ['Охранник','6'],
                  ['Услуги компании','4'],
                  ['Пластилин и краски','6'],
                  ['Товары компании','1'],
                  ['Заморозить PRO на 2–3 месяца','4'],
                  ['Сезонные скидки и преимущества','4'],
                ].map(([label, price]) => <div key={label} className="flex items-center justify-between gap-3 py-2 text-sm"><span>{label}</span><strong className="shrink-0 tabular-nums">{price} PRO POINTS</strong></div>)}
              </div>
            </div>
          ) : null}
          <button type="button" onClick={()=>{setDialog(card.id as 'pro'|'gold'|'game-pass');setDesserts('1');setConfirm(false)}} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/15">
            {card.id === 'pro' ? 'Пополнить баланс' : 'Оформить подписку'}
          </button>
          {sent.includes(card.id) ? <p className="mt-2 text-center text-xs text-muted-foreground">Заявка уже отправлена · ожидает решения босса</p> : null}
        </article>
      ))}
      {notice ? <p role="status" className={cn('rounded-2xl px-4 py-3 text-sm',notice.error?'bg-destructive/10 text-destructive':'bg-primary/10 text-primary')}>{notice.text}</p> : null}
      {dialog ? <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-4" role="dialog" aria-modal="true" onClick={()=>{if(!busy){setDialog(null);setConfirm(false)}}}>
        <div className="glass-strong glass-sheen w-full max-w-sm rounded-3xl p-5 shadow-2xl" onClick={e=>e.stopPropagation()}>
          <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-primary">Магазин · заявка</p><h3 className="mt-1 text-xl font-bold">{dialog==='pro'?'Пополнение PRO POINTS':dialog==='gold'?'Золотогорный':'Game Pass'}</h3></div><button type="button" onClick={()=>{setDialog(null);setConfirm(false)}} className="rounded-full p-2 text-muted-foreground" aria-label="Закрыть"><X className="size-5"/></button></div>
          {dialog==='pro' ? <><label className="mt-4 block text-sm font-semibold">Сколько десертов вы тратите на пополнение?<input type="number" min="1" max="100" step="1" value={desserts} onChange={e=>setDesserts(e.target.value)} className="mt-2 h-12 w-full rounded-xl border border-border bg-background/70 px-3 text-base outline-none"/></label><div className="mt-3 rounded-2xl bg-primary/10 p-4"><p className="text-xs text-muted-foreground">Будет начислено после проверки заявки</p><p className="mt-1 font-display text-3xl font-bold tabular-nums">{proPoints.toLocaleString('ru-RU')} <span className="text-sm">PRO POINTS</span></p><p className="mt-1 text-xs text-muted-foreground">{Math.max(0,Math.floor(Number(desserts)||0))} дес. × 7 баллов</p></div><p className="mt-3 text-xs text-muted-foreground">Баллы не зачисляются автоматически. Босс проверит заявку и вручную изменит баланс.</p></> : <div className="mt-4 rounded-2xl bg-foreground/5 p-4"><p className="font-semibold">3 десерта в неделю</p><p className="mt-1 text-sm text-muted-foreground">Срок подписки после одобрения — 7 дней. Для продления потребуется новая заявка.</p></div>}
          {!confirm ? <button type="button" disabled={dialog==='pro'&&(!Number.isInteger(Number(desserts))||Number(desserts)<1||Number(desserts)>100)} onClick={()=>setConfirm(true)} className="mt-4 w-full rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-40">Продолжить</button> : <div className="mt-4 rounded-2xl border border-primary/20 p-3"><p className="text-sm font-semibold">Вы подтверждаете отправку заявки боссу на {dialog==='pro'?'пополнение PRO POINTS':'оформление подписки'}?</p><div className="mt-3 grid grid-cols-2 gap-2"><button type="button" onClick={()=>setConfirm(false)} className="rounded-full border border-border py-3 text-sm font-semibold">Назад</button><button type="button" disabled={busy} onClick={()=>void submitRequest()} className="rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">{busy?'Отправка…':'Подтвердить'}</button></div></div>}
        </div>
      </div> : null}
    </div>
  )
}

function GamesShopView() {
  const [storeId, setStoreId] = useState(gamesStores[0]?.id || 'tolan')
  const [balance, setBalance] = useState<number | null>(null)
  const [isOwner, setIsOwner] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busyProduct, setBusyProduct] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null)

  const store = gamesStores.find((item) => item.id === storeId) || gamesStores[0]
  const catalog = store?.sharedCatalog ? gamesStores.find((item) => item.id === store.sharedCatalog) : store
  const products = catalog?.products || []

  async function loadBalance() {
    try {
      const response = await fetch('/api/company-salary', { cache: 'no-store' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось загрузить баланс')
      setIsOwner(!!data.employee?.isOwner)
      setBalance(data.employee?.isOwner ? null : Number(data.employee?.emeralds || 0))
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : 'Не удалось загрузить баланс', error: true })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadBalance() }, [])

  async function buy(productId: string) {
    setBusyProduct(productId)
    setNotice(null)
    try {
      const response = await fetch('/api/games/purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId, productId }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось оформить покупку')
      if (typeof data.emeralds === 'number') setBalance(data.emeralds)
      else if (typeof data.charged === 'number' && balance !== null) setBalance(Math.max(0, balance - data.charged))
      setNotice({ text: data.unlimited ? 'Покупка оформлена. Для владельца списание не требуется.' : 'Покупка оформлена! Товар активен 7 дней.' })
      await loadBalance()
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : 'Не удалось оформить покупку', error: true })
    } finally {
      setBusyProduct(null)
    }
  }

  return (
    <section className="flex min-w-0 flex-col gap-4 pb-6">
      <div className="glass glass-sheen overflow-hidden rounded-3xl border border-primary/20 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Внутренняя игровая система</p>
            <h2 className="mt-1 font-display text-xl font-bold sm:text-2xl">Магазины Games</h2>
            <p className="mt-1 text-sm text-muted-foreground">Выбирайте магазин, изучайте товары и оплачивайте покупки изумрудами.</p>
          </div>
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Gift className="size-6" /></span>
        </div>
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-foreground/5 px-4 py-3">
          <span className="flex items-center gap-2 text-sm text-muted-foreground"><Gem className="size-4 text-teal-500" />Мой баланс</span>
          <strong className="font-display text-lg tabular-nums">{loading ? '…' : isOwner ? '∞' : (balance ?? 0).toLocaleString('ru-RU')} <span className="font-sans text-xs font-semibold text-muted-foreground">{isOwner ? '' : 'изум.'}</span></strong>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {gamesStores.map((item) => {
          const active = item.id === storeId
          return (
            <button key={item.id} type="button" onClick={() => { setStoreId(item.id); setNotice(null) }} aria-pressed={active} className={cn('glass glass-sheen flex min-h-20 min-w-0 flex-col items-start justify-center gap-1 rounded-2xl p-3 text-left transition', active && 'border-primary/50 bg-primary/10 ring-1 ring-primary/20')}>
              <span className="truncate text-sm font-bold">{item.name}</span>
              <span className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">{item.sharedCatalog ? 'Общий каталог Tolan' : item.description}</span>
            </button>
          )
        })}
      </div>

      <div className="flex items-center justify-between gap-2 px-1">
        <div className="min-w-0">
          <h3 className="font-display text-lg font-bold">{store?.name || 'Магазин'}</h3>
          <p className="text-xs text-muted-foreground">{store?.sharedCatalog ? 'Каталог общий с Tolan' : store?.description}</p>
        </div>
        <span className="shrink-0 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary">{products.length} товаров</span>
      </div>

      {products.length ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {products.map((product) => {
            const insufficient = !isOwner && balance !== null && balance < product.price
            return (
              <article key={product.id} className="glass glass-sheen flex min-w-0 flex-col rounded-3xl p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{product.category}</span>
                    <h4 className="mt-1 font-semibold leading-snug">{product.name}</h4>
                  </div>
                  <span className="shrink-0 rounded-xl bg-primary/10 px-2.5 py-1.5 text-xs font-bold tabular-nums text-primary">{product.price} <Gem className="ml-0.5 inline size-3.5" /></span>
                </div>
                <div className="mt-auto pt-4">
                  <button type="button" disabled={!!busyProduct || loading || insufficient} onClick={() => void buy(product.id)} className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/15 disabled:cursor-not-allowed disabled:opacity-40">
                    {busyProduct === product.id ? 'Оформляем…' : insufficient ? 'Недостаточно изумрудов' : 'Купить'}
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <div className="glass glass-sheen rounded-3xl p-6 text-center">
          <Package className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-2 font-semibold">Каталог пока пуст</p>
          <p className="mt-1 text-sm text-muted-foreground">В этом магазине пока нет отдельных товаров.</p>
        </div>
      )}

      {notice ? <p role="status" className={cn('rounded-2xl px-4 py-3 text-sm', notice.error ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary')}>{notice.text}</p> : null}
    </section>
  )
}
