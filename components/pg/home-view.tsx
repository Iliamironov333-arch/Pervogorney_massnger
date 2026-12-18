'use client'

import { useEffect, useMemo, useState } from 'react'
import { Activity, CalendarDays, CheckCircle2, ClipboardList, Newspaper, Mountain, RefreshCw, Sparkles } from 'lucide-react'

type AgentMessage = { id: string; role: 'user' | 'assistant'; content: string }
type FeedItem = { id: string; title: string; description?: string; kind: 'task' | 'news'; status?: string; employee_name?: string; created_at?: string }

function formatFeedDate(value?: string) {
  if (!value) return 'Недавно'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Недавно'
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date)
}

export function HomeView() {
  const [feed, setFeed] = useState<FeedItem[]>([])
  const [taskCount, setTaskCount] = useState(0)
  const [newsCount, setNewsCount] = useState(0)
  const [busy, setBusy] = useState(true)
  const [filter, setFilter] = useState<'all' | 'task' | 'news'>('all')

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const [tasksResponse, newsResponse] = await Promise.all([
          fetch('/api/company-tasks', { cache: 'no-store' }),
          fetch('/api/company-news', { cache: 'no-store' }),
        ])
        const [tasks, news] = await Promise.all([
          tasksResponse.ok ? tasksResponse.json() : Promise.resolve({ tasks: [], feed: [] }),
          newsResponse.ok ? newsResponse.json() : Promise.resolve({ news: [], staffNews: [] }),
        ])
        if (!alive) return
        const taskItems: FeedItem[] = (Array.isArray(tasks.tasks) ? tasks.tasks : []).slice(0, 12).map((item: any) => ({
          id: String(item.assignment_id || item.id),
          title: String(item.title || 'Задание компании'),
          description: String(item.description || ''),
          kind: 'task',
          status: String(item.assignment_status || ''),
          created_at: item.due_at || item.created_at,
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
        const newsItems: FeedItem[] = (Array.isArray(news.news) ? news.news : []).slice(0, 12).map((item: any) => ({
          id: String(item.id),
          title: String(item.title || 'Новость компании'),
          description: String(item.description || ''),
          kind: 'news',
          employee_name: String(item.author_name || ''),
          created_at: item.published_at || item.created_at,
        }))
        const merged = [...taskItems, ...taskHistory, ...newsItems].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
        setFeed(merged.slice(0, 24))
        setTaskCount((Array.isArray(tasks.tasks) ? tasks.tasks.length : 0) + (Array.isArray(tasks.feed) ? tasks.feed.length : 0))
        setNewsCount(Array.isArray(news.news) ? news.news.length : 0)
      } catch {
        if (alive) { setFeed([]); setTaskCount(0); setNewsCount(0) }
      } finally {
        if (alive) setBusy(false)
      }
    }
    void load()
    const timer = window.setInterval(() => void load(), 60000)
    return () => { alive = false; window.clearInterval(timer) }
  }, [])

  const visibleFeed = useMemo(() => filter === 'all' ? feed : feed.filter((item) => item.kind === filter), [feed, filter])
  const shownFeed = visibleFeed.slice(0, 8)

  return (
    <div className="pg-home-scroll no-scrollbar h-full overflow-y-auto px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-32">
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        <header className="flex items-center justify-between px-1">
          <div>
            <p className="text-[10px] font-bold tracking-[.2em] text-primary">КОРПОРАТИВНАЯ ПЛАТФОРМА</p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight">Первогорный</h1>
          </div>
          <span className="flex size-11 items-center justify-center rounded-2xl border border-primary/15 bg-primary/10 text-primary">
            <Mountain className="size-6"/>
          </span>
        </header>

        <section className="pg-home-hero glass-strong glass-sheen relative isolate overflow-hidden rounded-[1.8rem] p-5">
          <div className="relative z-10 max-w-[82%]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-background/35 px-2.5 py-1 text-[10px] font-bold tracking-wide text-primary">
              <Sparkles className="size-3"/> ВНУТРЕННЕЕ ПРОСТРАНСТВО КОМАНДЫ
            </span>
            <h2 className="mt-4 font-display text-[1.65rem] font-bold leading-tight tracking-tight">Вместе — к новым вершинам.</h2>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">Новости, задания и события компании собраны здесь, чтобы важное всегда было под рукой.</p>
          </div>
          <div aria-hidden className="pointer-events-none absolute -bottom-2 -right-3 h-36 w-56 opacity-35">
            <svg viewBox="0 0 240 150" fill="none" className="h-full w-full">
              <path d="M-5 137 57 61l30 36 42-69 70 109" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="m99 63 30-35 22 34-15-8-8 12-9-10-9 10-11-3Z" fill="currentColor" opacity=".22"/>
              <path d="M15 145 77 91l34 31 37-45 82 68" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" opacity=".55"/>
              <path d="M129 28v-17m0 0-5 6m5-6 5 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity=".6"/>
            </svg>
          </div>
          <div className="mt-5 flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-emerald-500"/>
            Единое пространство Первогорного
          </div>
        </section>

        <section className="grid grid-cols-3 gap-2.5" aria-label="Сводка компании">
          <div className="glass rounded-2xl p-3">
            <span className="flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary"><ClipboardList className="size-4"/></span>
            <p className="mt-3 font-display text-2xl font-bold tabular-nums">{busy ? '—' : taskCount}</p>
            <p className="mt-0.5 text-[11px] leading-tight text-muted-foreground">Задания</p>
          </div>
          <div className="glass rounded-2xl p-3">
            <span className="flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary"><Newspaper className="size-4"/></span>
            <p className="mt-3 font-display text-2xl font-bold tabular-nums">{busy ? '—' : newsCount}</p>
            <p className="mt-0.5 text-[11px] leading-tight text-muted-foreground">Новости</p>
          </div>
          <div className="glass rounded-2xl p-3">
            <span className="flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary"><Activity className="size-4"/></span>
            <p className="mt-3 font-display text-2xl font-bold tabular-nums">{busy ? '—' : feed.length}</p>
            <p className="mt-0.5 text-[11px] leading-tight text-muted-foreground">События</p>
          </div>
        </section>

        <section className="min-w-0">
          <div className="mb-3 flex items-end justify-between px-1">
            <div>
              <p className="text-[10px] font-bold tracking-[.18em] text-primary">ЧТО ПРОИСХОДИТ</p>
              <h2 className="mt-1 font-display text-xl font-bold">Последние события</h2>
              <p className="mt-1 text-xs text-muted-foreground">Общая лента компании</p>
            </div>
            <span className="mb-1 flex items-center gap-1 text-[10px] text-muted-foreground"><CalendarDays className="size-3.5"/> Обновляется</span>
          </div>

          <div className="mb-3 flex gap-2" role="group" aria-label="Фильтр событий">
            {([['all', 'Все'], ['task', 'Задания'], ['news', 'Новости']] as const).map(([value, label]) => (
              <button key={value} type="button" onClick={() => setFilter(value)} aria-pressed={filter === value} className={filter === value ? 'rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm' : 'rounded-full border border-border bg-background/35 px-4 py-2 text-xs font-semibold text-muted-foreground'}>
                {label}
              </button>
            ))}
          </div>

          <div className="glass-strong overflow-hidden rounded-[1.5rem]">
            {busy ? (
              <div className="flex items-center gap-2 p-5 text-sm text-muted-foreground"><RefreshCw className="size-4 animate-spin"/>Загружаем события…</div>
            ) : shownFeed.length ? (
              <div className="divide-y divide-border/60">
                {shownFeed.map((item, index) => (
                  <article key={item.kind + '-' + item.id + '-' + index} className="flex gap-3 p-4">
                    <span className={item.kind === 'task' ? 'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary' : 'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600'}>
                      {item.kind === 'task' ? <ClipboardList className="size-4.5"/> : <Newspaper className="size-4.5"/>}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold leading-snug">{item.title}</h3>
                        <time className="shrink-0 pt-0.5 text-[10px] text-muted-foreground">{formatFeedDate(item.created_at)}</time>
                      </div>
                      {item.description ? <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{item.description}</p> : null}
                      <div className="mt-2 flex items-center gap-2 text-[10px] font-medium text-muted-foreground">
                        <span className={item.kind === 'task' ? 'text-primary' : 'text-emerald-600'}>{item.kind === 'task' ? 'Задание' : 'Новость'}</span>
                        {item.employee_name ? <><span>·</span><span className="truncate">{item.employee_name}</span></> : null}
                        {item.status ? <><span>·</span><span className="truncate">{item.status}</span></> : null}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="p-5 text-center">
                <span className="mx-auto flex size-10 items-center justify-center rounded-2xl bg-primary/10 text-primary"><CheckCircle2 className="size-5"/></span>
                <p className="mt-3 text-sm font-semibold">Пока тихо</p>
                <p className="mt-1 text-xs text-muted-foreground">Когда появятся новости и задания, они отобразятся здесь.</p>
              </div>
            )}
          </div>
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
      </div>
    </div>
  )
}
