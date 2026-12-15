'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Bot, Building2, CheckCircle2, ChevronRight, Crown, Newspaper, Sparkles, Trophy, Users, ClipboardList, RefreshCw, UserRound, Settings } from 'lucide-react'
import { useApp } from './app-provider'
import { CompanyView } from './menu/company-view'
import { EmployeesView } from './menu/employees-view'

type FeedItem = { id: string; title: string; description?: string; kind: 'task' | 'news'; status?: string; employee_name?: string; created_at?: string }
type Leader = { userId?: string; name?: string; employeeName?: string; cups?: number; score?: number; avatarUrl?: string | null }

export function HomeView() {
  const { setTab } = useApp()
  const [feed, setFeed] = useState<FeedItem[]>([])
  const [leaders, setLeaders] = useState<Leader[]>([])
  const [busy, setBusy] = useState(true)
  const [subview, setSubview] = useState<'home' | 'company' | 'employees'>('home')

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const [tasksResponse, newsResponse, employeesResponse] = await Promise.all([
          fetch('/api/company-tasks', { cache: 'no-store' }),
          fetch('/api/company-news', { cache: 'no-store' }),
          fetch('/api/company-employees', { cache: 'no-store' }),
        ])
        const [tasks, news, employees] = await Promise.all([
          tasksResponse.ok ? tasksResponse.json() : Promise.resolve({ tasks: [], feed: [] }),
          newsResponse.ok ? newsResponse.json() : Promise.resolve({ news: [], staffNews: [] }),
          employeesResponse.ok ? employeesResponse.json() : Promise.resolve({ podium: [] }),
        ])
        if (!alive) return
        const taskItems: FeedItem[] = (Array.isArray(tasks.tasks) ? tasks.tasks : []).slice(0, 8).map((item: any) => ({
          id: String(item.assignment_id || item.id),
          title: String(item.title || 'Задание компании'),
          description: String(item.description || ''),
          kind: 'task',
          status: String(item.assignment_status || ''),
          created_at: item.due_at,
        }))
        const taskHistory: FeedItem[] = (Array.isArray(tasks.feed) ? tasks.feed : []).slice(0, 12).map((item: any) => ({
          id: String(item.event_id || item.id),
          title: String(item.title || 'Обновление задания'),
          description: String(item.description || ''),
          kind: 'task',
          status: String(item.event_status || ''),
          employee_name: String(item.employee_name || ''),
          created_at: item.event_at,
        }))
        const newsItems: FeedItem[] = (Array.isArray(news.news) ? news.news : []).slice(0, 8).map((item: any) => ({
          id: String(item.id),
          title: String(item.title || 'Новость компании'),
          description: String(item.description || ''),
          kind: 'news',
          employee_name: String(item.author_name || ''),
          created_at: item.published_at || item.created_at,
        }))
        setFeed([...taskItems, ...taskHistory, ...newsItems].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))))
        setLeaders(Array.isArray(employees.podium) ? employees.podium.slice(0, 3) : [])
      } catch {
        if (alive) setFeed([])
      } finally {
        if (alive) setBusy(false)
      }
    }
    void load()
    const timer = window.setInterval(() => void load(), 60000)
    return () => { alive = false; window.clearInterval(timer) }
  }, [])

  const duplicatedFeed = useMemo(() => feed.length ? [...feed, ...feed] : [], [feed])

  if (subview === 'company') return <div className="h-full overflow-y-auto px-4 pt-5 pb-28"><button onClick={() => setSubview('home')} className="mb-4 text-sm font-semibold text-primary">← На главную</button><CompanyView /></div>
  if (subview === 'employees') return <div className="h-full overflow-y-auto px-4 pt-5 pb-28"><button onClick={() => setSubview('home')} className="mb-4 text-sm font-semibold text-primary">← На главную</button><EmployeesView /></div>

  return (
    <div className="pg-home-scroll no-scrollbar h-full overflow-y-auto px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-32">
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        <header className="flex items-center justify-between px-1">
          <div><p className="text-[10px] font-bold tracking-[.18em] text-primary">КОРПОРАТИВНАЯ ПЛАТФОРМА</p><h1 className="mt-1 font-display text-2xl font-bold tracking-tight">Первогорный</h1></div>
          <div className="flex items-center gap-2"><button type="button" onClick={() => setTab('profile')} className="flex size-10 items-center justify-center rounded-2xl border border-border bg-background/60 text-primary shadow-sm" aria-label="Мой профиль"><UserRound className="size-5"/></button><button type="button" onClick={() => setTab('settings')} className="flex size-10 items-center justify-center rounded-2xl border border-border bg-background/60 text-primary shadow-sm" aria-label="Настройки"><Settings className="size-5"/></button><button type="button" onClick={() => setSubview('company')} className="flex size-10 items-center justify-center rounded-2xl border border-border bg-background/60 text-primary shadow-sm" aria-label="Открыть компанию"><Building2 className="size-5"/></button></div>
        </header>

        <button type="button" onClick={() => setSubview('company')} className="pg-home-company glass-strong glass-sheen w-full rounded-[1.6rem] p-4 text-left transition hover:-translate-y-0.5 active:scale-[.99]">
          <div className="flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-2xl bg-primary/15 text-primary"><Building2 className="size-6"/></span><span className="min-w-0 flex-1"><span className="block text-xs font-bold tracking-wider text-primary">КОМПАНИЯ</span><span className="mt-0.5 block font-display text-lg font-bold">Первогорный</span></span><ChevronRight className="size-5 text-muted-foreground"/></div>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Новости, сотрудники, проекты и внутренняя жизнь компании — в одном пространстве.</p>
        </button>

        <section className="min-w-0">
          <div className="mb-2 flex items-center justify-between px-1"><div><h2 className="font-display text-lg font-bold">Лента компании</h2><p className="text-xs text-muted-foreground">Задания и новости сотрудников</p></div><button type="button" onClick={() => setTab('tasks')} className="text-xs font-semibold text-primary">Все задания <ArrowRight className="ml-1 inline size-3.5"/></button></div>
          <div className="pg-home-feed-viewport rounded-2xl">
            {busy ? <div className="glass rounded-2xl p-4 text-sm text-muted-foreground"><RefreshCw className="mr-2 inline size-4 animate-spin"/>Загружаем обновления…</div> : feed.length ? <div className="pg-home-feed-track">
              {duplicatedFeed.map((item, index) => <button type="button" key={item.id + '-' + index} onClick={() => item.kind === 'task' ? setTab('tasks') : setSubview('company')} className="pg-home-feed-card glass text-left">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">{item.kind === 'task' ? <ClipboardList className="size-4.5"/> : <Newspaper className="size-4.5"/>}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{item.title}</span><span className="mt-1 block truncate text-xs text-muted-foreground">{item.kind === 'task' ? 'Задание сотрудникам' : item.employee_name || 'Новости компании'}</span></span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground"/>
              </button>)}
            </div> : <div className="glass rounded-2xl p-4 text-sm text-muted-foreground">Пока нет новых заданий и новостей.</div>}
          </div>
        </section>

        <section className="pg-home-agent glass-strong glass-sheen rounded-[1.6rem] p-4">
          <div className="flex items-start gap-3"><span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20"><Bot className="size-6"/></span><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><h2 className="font-display text-xl font-bold">Agent</h2><span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">ПОМОЩНИК</span></div><p className="mt-1 text-sm leading-relaxed text-muted-foreground">Поможет разобраться с информацией компании, заданиями, кубками, лигами и профилями сотрудников.</p></div></div>
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-muted-foreground"><span className="rounded-xl bg-background/45 p-2"><Sparkles className="mr-1 inline size-3.5 text-primary"/>Поиск информации</span><span className="rounded-xl bg-background/45 p-2"><Users className="mr-1 inline size-3.5 text-primary"/>Сведения о сотрудниках</span><span className="rounded-xl bg-background/45 p-2"><Trophy className="mr-1 inline size-3.5 text-primary"/>Кубки и лиги</span><span className="rounded-xl bg-background/45 p-2"><ClipboardList className="mr-1 inline size-3.5 text-primary"/>Помощь с заданиями</span></div>
          <button type="button" onClick={() => setTab('agent')} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20">Открыть Agent <ArrowRight className="size-4"/></button>
        </section>

        <section className="pg-home-plus rounded-[1.6rem] border border-amber-500/25 p-4">
          <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold tracking-[.18em] text-amber-600">РАСШИРЕННЫЕ ВОЗМОЖНОСТИ</p><h2 className="mt-1 font-display text-xl font-bold">Первогорный PLUS</h2><p className="mt-1 text-sm text-muted-foreground">Дополнительные функции и преимущества для участников компании.</p></div><Crown className="size-9 shrink-0 text-amber-500"/></div>
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('pg:plus-required', { detail: { feature: 'Первогорный PLUS' } }))} className="mt-4 h-11 w-full rounded-full bg-amber-500 px-4 text-sm font-bold text-white shadow-lg shadow-amber-500/20">Купить подписку</button>
        </section>

        <section className="glass-strong rounded-[1.6rem] p-4">
          <div className="mb-3 flex items-center justify-between"><div><h2 className="font-display text-lg font-bold">Активные сотрудники</h2><p className="text-xs text-muted-foreground">Тройка лидеров компании</p></div><Trophy className="size-5 text-primary"/></div>
          <div className="space-y-1">
            {leaders.length ? leaders.map((person, index) => <div key={person.userId || index} className="flex items-center gap-3 border-b border-border/60 py-3 last:border-0"><span className="flex size-8 items-center justify-center rounded-xl bg-primary/10 text-sm font-bold text-primary">{index + 1}</span><span className="min-w-0 flex-1 truncate text-sm font-semibold">{person.name || person.employeeName || 'Сотрудник'}</span><span className="text-xs tabular-nums text-muted-foreground">{Number(person.cups ?? person.score ?? 0).toLocaleString('ru-RU')} куб.</span></div>) : <p className="py-3 text-sm text-muted-foreground">Рейтинг пока недоступен.</p>}
          </div>
          <button type="button" onClick={() => setSubview('employees')} className="mt-3 flex w-full items-center justify-between rounded-xl bg-primary/8 px-3 py-3 text-sm font-semibold text-primary">Перейти в раздел сотрудников <ArrowRight className="size-4"/></button>
        </section>
      </div>
    </div>
  )
}

export function AgentView() {
  return <div className="h-full overflow-y-auto px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-32"><div className="mx-auto flex max-w-2xl flex-col gap-4"><header><p className="text-xs font-bold tracking-widest text-primary">ИИ-ПОМОЩНИК КОМПАНИИ</p><h1 className="mt-1 font-display text-2xl font-bold">Agent</h1><p className="mt-2 text-sm text-muted-foreground">Единая точка помощи по информации «Первогорного».</p></header><div className="glass-strong rounded-3xl p-5"><div className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><Bot className="size-6"/></div><h2 className="mt-3 font-display text-lg font-bold">Чем может помочь Agent</h2><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Поиск по правилам и новостям, объяснение системы кубков и лиг, сведения о сотрудниках и их достижениях, помощь с заданиями и навигацией по платформе.</p><p className="mt-4 rounded-xl bg-background/50 p-3 text-xs leading-relaxed text-muted-foreground">Интерфейс Agent подготовлен. Подключение отдельного ИИ-обработчика и проверку доступа к данным нужно завершить до включения диалога.</p></div></div></div>
}
