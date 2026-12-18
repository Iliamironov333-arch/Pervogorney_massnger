'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Bot, Building2, CheckCircle2, ChevronRight, Newspaper, Sparkles, Trophy, Users, ClipboardList, RefreshCw, UserRound, Settings, Send, CalendarDays, Cake } from 'lucide-react'
import { useApp } from './app-provider'
import { CompanyView } from './menu/company-view'
import { EmployeesView } from './menu/employees-view'

type AgentMessage = { id: string; role: 'user' | 'assistant'; content: string }
type FeedItem = { id: string; title: string; description?: string; kind: 'event' | 'birthday' | 'news'; status?: string; employee_name?: string; created_at?: string }
type Leader = { userId?: string; name?: string; employeeName?: string; cups?: number; score?: number; avatarUrl?: string | null }

export function HomeView() {
  const { setTab } = useApp()
  const [feed, setFeed] = useState<FeedItem[]>([])
  const [newsItems, setNewsItems] = useState<FeedItem[]>([])
  const [leaders, setLeaders] = useState<Leader[]>([])
  const [busy, setBusy] = useState(true)
  const [subview, setSubview] = useState<'home' | 'company' | 'employees'>('home')
  const [poll, setPoll] = useState<any>(null)
  const [pollCanManage, setPollCanManage] = useState(false)
  const [pollLoading, setPollLoading] = useState(true)
  const [pollBusy, setPollBusy] = useState(false)
  const [pollComposer, setPollComposer] = useState(false)
  const [pollTitle, setPollTitle] = useState('')
  const [pollDescription, setPollDescription] = useState('')
  const [pollOptions, setPollOptions] = useState(['', ''])
  const [pollError, setPollError] = useState('')

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const [eventsResponse, newsResponse, employeesResponse] = await Promise.all([
          fetch('/api/company-events', { cache: 'no-store' }),
          fetch('/api/company-news', { cache: 'no-store' }),
          fetch('/api/company-employees', { cache: 'no-store' }),
        ])
        const [events, news, employees] = await Promise.all([
          eventsResponse.ok ? eventsResponse.json() : Promise.resolve({ events: [], birthdays: [] }),
          newsResponse.ok ? newsResponse.json() : Promise.resolve({ news: [], staffNews: [] }),
          employeesResponse.ok ? employeesResponse.json() : Promise.resolve({ podium: [] }),
        ])
        if (!alive) return
        const eventItems: FeedItem[] = (Array.isArray(events.events) ? events.events : []).map((item: any) => ({
          id: String(item.id), title: String(item.title || 'Событие компании'),
          description: String(item.description || ''), kind: 'event',
          created_at: item.starts_at,
        }))
        const birthdayItems: FeedItem[] = (Array.isArray(events.birthdays) ? events.birthdays : []).map((item: any) => {
          const now = new Date()
          const parts = String(item.birth_date || '').slice(0, 10).split('-').map(Number)
          const next = new Date(now.getFullYear(), (parts[1] || 1) - 1, parts[2] || 1)
          if (next < new Date(now.getFullYear(), now.getMonth(), now.getDate())) next.setFullYear(next.getFullYear() + 1)
          return { id: String(item.id), title: String(item.name || 'День рождения'), description: String(item.description || ''), kind: 'birthday' as const, employee_name: 'День рождения', created_at: next.toISOString() }
        })
        const newsList: FeedItem[] = (Array.isArray(news.news) ? news.news : []).slice(0, 8).map((item: any) => ({
          id: String(item.id), title: String(item.title || 'Новость компании'),
          description: String(item.description || ''), kind: 'news',
          employee_name: String(item.author_name || ''), created_at: item.published_at || item.created_at,
        }))
        setFeed([...eventItems, ...birthdayItems].sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || ''))).slice(0, 12))
        setNewsItems(newsList)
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

  async function loadPoll() {
    try {
      const response = await fetch('/api/company-polls', { cache: 'no-store' })
      const data = await response.json()
      if (response.ok) {
        setPoll(data.poll || null)
        setPollCanManage(Boolean(data.canManage))
      }
    } catch { /* keep the rest of the home page available */ }
    finally { setPollLoading(false) }
  }

  useEffect(() => { void loadPoll() }, [])

  async function submitPoll(action: 'vote' | 'create', payload: Record<string, unknown>) {
    setPollBusy(true)
    setPollError('')
    try {
      const response = await fetch('/api/company-polls', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...payload }), cache: 'no-store',
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Не удалось выполнить действие')
      if (action === 'create') {
        setPollComposer(false); setPollTitle(''); setPollDescription(''); setPollOptions(['', ''])
      }
      await loadPoll()
    } catch (error) {
      setPollError(error instanceof Error ? error.message : 'Произошла ошибка')
    } finally { setPollBusy(false) }
  }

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
          <div className="mb-2 flex items-center justify-between px-1"><div><h2 className="font-display text-lg font-bold">Пульс Первогорного</h2><p className="text-xs text-muted-foreground">Ближайшие события и дни рождения</p></div></div>
          <div className="pg-home-feed-viewport rounded-2xl">
            {busy ? <div className="glass rounded-2xl p-4 text-sm text-muted-foreground"><RefreshCw className="mr-2 inline size-4 animate-spin"/>Загружаем обновления…</div> : feed.length ? <div className="pg-home-feed-track">
              {duplicatedFeed.map((item, index) => <button type="button" key={item.id + '-' + index} onClick={() => setSubview('company')} className="pg-home-feed-card glass text-left">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">{item.kind === 'birthday' ? <Cake className="size-4.5"/> : <CalendarDays className="size-4.5"/>}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{item.title}</span><span className="mt-1 block truncate text-xs text-muted-foreground">{item.kind === 'birthday' ? 'День рождения' : 'Мероприятие компании'}</span></span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground"/>
              </button>)}
            </div> : <div className="glass rounded-2xl p-4 text-sm text-muted-foreground">Пока нет ближайших событий и дней рождения.</div>}
          </div>
        </section>

        <section className="glass-strong rounded-[1.6rem] p-4">
          <div className="flex items-center justify-between gap-3">
            <div><p className="text-[10px] font-bold tracking-[.18em] text-primary">НОВАЯ ВОЗМОЖНОСТЬ</p><h2 className="mt-1 font-display text-xl font-bold">Совет Первогорного</h2><p className="mt-1 text-xs text-muted-foreground">Общие решения — голосом каждого.</p></div>
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Users className="size-5"/></span>
          </div>
          {pollLoading ? <p className="mt-4 text-sm text-muted-foreground">Загружаем голосование…</p> : poll ? <div className="mt-4">
            <h3 className="text-base font-semibold leading-snug">{poll.title}</h3>
            {poll.description ? <p className="mt-1 text-sm text-muted-foreground">{poll.description}</p> : null}
            <div className="mt-3 space-y-2">
              {(Array.isArray(poll.options) ? poll.options : []).map((option: any) => {
                const total = (Array.isArray(poll.results) ? poll.results : []).reduce((sum: number, item: any) => sum + Number(item.votes || 0), 0)
                const votes = Number((poll.results || []).find((item: any) => item.option_id === option.id)?.votes || 0)
                const chosen = poll.my_vote === option.id
                return <button key={option.id} type="button" disabled={pollBusy} onClick={() => void submitPoll('vote', { pollId: poll.id, optionId: option.id })} className={`relative flex min-h-11 w-full items-center justify-between overflow-hidden rounded-xl border px-3 py-2 text-left text-sm ${chosen ? 'border-primary bg-primary/10' : 'border-border bg-background/45'}`}>
                  <span className="relative z-10 font-medium">{option.label}</span><span className="relative z-10 ml-3 text-xs tabular-nums text-muted-foreground">{total ? Math.round(votes / total * 100) : 0}% · {votes}</span>
                  <span className="absolute inset-y-0 left-0 bg-primary/10 transition-all" style={{ width: total ? `${votes / total * 100}%` : '0%' }}/>
                </button>
              })}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">{poll.my_vote ? 'Ваш голос учтён. Можно изменить выбор.' : 'Выберите вариант — голос можно будет изменить.'} · Всего голосов: {(poll.results || []).reduce((sum: number, item: any) => sum + Number(item.votes || 0), 0)}</p>
          </div> : <div className="mt-4 rounded-xl bg-background/45 p-3"><p className="text-sm text-muted-foreground">Сейчас нет открытого голосования. Когда руководство опубликует вопрос, он появится здесь.</p></div>}
          {pollError ? <p className="mt-2 text-xs text-destructive">{pollError}</p> : null}
          {pollCanManage ? <div className="mt-3 border-t border-border/60 pt-3">
            {!pollComposer ? <button type="button" onClick={() => setPollComposer(true)} className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary/10 text-sm font-semibold text-primary"><Sparkles className="size-4"/>Создать голосование</button> : <div className="space-y-2">
              <input value={pollTitle} onChange={(e) => setPollTitle(e.target.value)} maxLength={180} placeholder="Вопрос для сотрудников" className="h-10 w-full rounded-xl border border-border bg-background/60 px-3 text-sm outline-none focus:border-primary"/>
              <textarea value={pollDescription} onChange={(e) => setPollDescription(e.target.value)} maxLength={500} placeholder="Короткое пояснение (необязательно)" className="min-h-16 w-full resize-y rounded-xl border border-border bg-background/60 px-3 py-2 text-sm outline-none focus:border-primary"/>
              {pollOptions.map((option, index) => <input key={index} value={option} onChange={(e) => setPollOptions((items) => items.map((item, i) => i === index ? e.target.value : item))} maxLength={80} placeholder={`Вариант ${index + 1}`} className="h-10 w-full rounded-xl border border-border bg-background/60 px-3 text-sm outline-none focus:border-primary"/>)}
              <div className="flex gap-2"><button type="button" disabled={pollOptions.length >= 6} onClick={() => setPollOptions((items) => [...items, ''])} className="flex-1 rounded-xl border border-border py-2 text-xs font-semibold disabled:opacity-40">+ Вариант</button><button type="button" onClick={() => setPollComposer(false)} className="rounded-xl border border-border px-4 py-2 text-xs font-semibold">Отмена</button></div>
              <button type="button" disabled={pollBusy || !pollTitle.trim() || pollOptions.filter((x) => x.trim()).length < 2} onClick={() => void submitPoll('create', { title: pollTitle, description: pollDescription, options: pollOptions })} className="h-10 w-full rounded-xl bg-primary text-sm font-bold text-primary-foreground disabled:opacity-40">{pollBusy ? 'Публикуем…' : 'Опубликовать вопрос'}</button>
            </div>}
          </div> : null}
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
  const [messages, setMessages] = useState<AgentMessage[]>([
    { id: 'welcome', role: 'assistant', content: 'Здравствуйте! Я Agent — помощник компании «Первогорный». Могу найти сведения о сотрудниках, кубках, лигах, заданиях и новостях компании. Спрашивайте!' },
  ])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages, busy])

  async function sendMessage(override?: string) {
    const question = (override ?? input).trim()
    if (!question || busy) return
    setMessages((previous) => [...previous, { id: crypto.randomUUID(), role: 'user', content: question }])
    setInput('')
    setBusy(true)
    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: question }),
        cache: 'no-store',
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Не удалось получить ответ')
      setMessages((previous) => [...previous, { id: crypto.randomUUID(), role: 'assistant', content: String(result.answer || 'Не удалось подготовить ответ.') }])
    } catch (cause) {
      setMessages((previous) => [...previous, { id: crypto.randomUUID(), role: 'assistant', content: cause instanceof Error ? cause.message : 'Agent временно недоступен. Попробуйте ещё раз.' }])
    } finally {
      setBusy(false)
    }
  }

  const suggestions = ['Расскажи о моём профиле', 'Кто сейчас в тройке лидеров?', 'Какие у меня активные задания?', 'Что нового в компании?']

  return (
    <div className="h-full overflow-y-auto px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-32">
      <div className="mx-auto flex min-h-full max-w-2xl flex-col gap-4">
        <header className="flex items-center gap-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20"><Bot className="size-6"/></span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold tracking-[.18em] text-primary">ИНФОРМАЦИОННЫЙ ПОМОЩНИК</p>
            <h1 className="font-display text-2xl font-bold">Agent</h1>
            <p className="text-xs text-muted-foreground">Знает актуальные данные компании и помогает в навигации.</p>
          </div>
          <span className="flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-semibold text-primary"><span className="size-1.5 animate-pulse rounded-full bg-primary"/>Готов</span>
        </header>

        <div ref={scrollRef} className="flex max-h-[54vh] min-h-[300px] flex-col gap-3 overflow-y-auto rounded-[1.5rem] border border-border/70 bg-background/35 p-3">
          {messages.map((message) => (
            <div key={message.id} className={message.role === 'user' ? 'ml-8 self-end rounded-2xl rounded-br-md bg-primary px-4 py-3 text-sm text-primary-foreground shadow-sm' : 'mr-5 self-start rounded-2xl rounded-bl-md border border-border/70 bg-background/75 px-4 py-3 text-sm leading-relaxed text-foreground shadow-sm'}>
              {message.role === 'assistant' ? <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold text-primary"><Bot className="size-3.5"/> AGENT</div> : null}
              <p className="whitespace-pre-wrap">{message.content}</p>
            </div>
          ))}
          {busy ? <div className="mr-10 flex items-center gap-2 self-start rounded-2xl bg-background/75 px-4 py-3 text-xs text-muted-foreground"><span className="flex gap-1"><i className="size-1.5 animate-bounce rounded-full bg-primary"/><i className="size-1.5 animate-bounce rounded-full bg-primary [animation-delay:120ms]"/><i className="size-1.5 animate-bounce rounded-full bg-primary [animation-delay:240ms]"/></span>Agent анализирует данные…</div> : null}
        </div>

        {messages.length === 1 ? <section className="glass rounded-2xl p-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><Sparkles className="size-3.5 text-primary"/>Попробуйте спросить</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((suggestion) => <button key={suggestion} type="button" disabled={busy} onClick={() => void sendMessage(suggestion)} className="rounded-full border border-border bg-background/55 px-3 py-2 text-xs font-medium transition hover:border-primary/40 hover:bg-primary/5 disabled:opacity-50">{suggestion}</button>)}
          </div>
        </section> : null}

        <form onSubmit={(event) => { event.preventDefault(); void sendMessage() }} className="glass-strong glass-sheen flex items-center gap-2 rounded-full p-2 shadow-lg">
          <input value={input} onChange={(event) => setInput(event.target.value)} maxLength={2000} placeholder="Спросите о компании, кубках или заданиях…" className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground" />
          <button type="submit" disabled={!input.trim() || busy} aria-label="Отправить вопрос" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition hover:brightness-110 disabled:opacity-40"><Send className="size-4"/></button>
        </form>
        <p className="px-2 text-center text-[10px] leading-relaxed text-muted-foreground">Agent отвечает по данным компании и настройкам приватности. Он не меняет профили, кубки или задания.</p>
        <section className="glass rounded-[1.6rem] p-4">
          <div className="mb-3 flex items-center justify-between"><div><h2 className="font-display text-lg font-bold">Новости компании</h2><p className="text-xs text-muted-foreground">Объявления и публикации</p></div><Newspaper className="size-5 text-primary"/></div>
          {newsItems.length ? <div className="space-y-2">{newsItems.slice(0,4).map((item) => <button key={item.id} type="button" onClick={() => setSubview('company')} className="flex w-full items-start gap-3 rounded-xl bg-background/45 p-3 text-left transition hover:bg-primary/5"><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{item.title}</span><span className="mt-1 block line-clamp-2 text-xs text-muted-foreground">{item.description || 'Открыть публикацию в разделе компании'}</span></span><ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground"/></button>)}</div> : <p className="text-sm text-muted-foreground">Пока нет опубликованных новостей.</p>}
        </section>

        <section className="pg-home-agent glass-strong glass-sheen rounded-[1.6rem] p-4">
          <div className="flex items-start gap-3"><span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20"><Bot className="size-6"/></span><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><h2 className="font-display text-xl font-bold">Agent</h2><span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">ПОМОЩНИК</span></div><p className="mt-1 text-sm leading-relaxed text-muted-foreground">Поможет разобраться с информацией компании, заданиями, кубками, лигами и профилями сотрудников.</p></div></div>
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-muted-foreground"><span className="rounded-xl bg-background/45 p-2"><Sparkles className="mr-1 inline size-3.5 text-primary"/>Поиск информации</span><span className="rounded-xl bg-background/45 p-2"><Users className="mr-1 inline size-3.5 text-primary"/>Сведения о сотрудниках</span><span className="rounded-xl bg-background/45 p-2"><Trophy className="mr-1 inline size-3.5 text-primary"/>Кубки и лиги</span><span className="rounded-xl bg-background/45 p-2"><ClipboardList className="mr-1 inline size-3.5 text-primary"/>Помощь с заданиями</span></div>
          <button type="button" onClick={() => setTab('agent')} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20">Открыть Agent <ArrowRight className="size-4"/></button>
        </section>

      </div>
    </div>
  )
}
