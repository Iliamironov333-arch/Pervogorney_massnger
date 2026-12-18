'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ChartNoAxesCombined, ArrowRight, Bot, Building2, CalendarDays, CheckCircle2, ChevronRight, ClipboardList, Gem, Newspaper, Send, Settings, ShieldAlert, Sparkles, UserRound, Users } from 'lucide-react'
import { useApp } from './app-provider'
import { ProfileOverlay } from './profile/profile-view'

type Task = { assignment_id:string; assignment_status:string; title:string; description:string; due_at:string; is_shared?:boolean; participants?:Array<{user_id:string;name:string}> }
type News = { id:string; title:string; description:string; published_at?:string; author_name?:string }
type EventItem = { id:string; title:string; description:string; starts_at:string; all_day?:boolean }
type Criterion = { id:string; title:string; score:number|null; status:string; detail:string }

function openMenuSection(setTab:(tab:any)=>void,id:string) {
  setTab('menu')
  window.setTimeout(()=>window.dispatchEvent(new CustomEvent('pg:open-menu-category',{detail:id})),100)
}

function MiniScoreChart({points}:{points:any[]}) {
  const values=(points||[]).filter(p=>Number.isFinite(Number(p.score)))
  // Temporary illustrative curve until enough real daily history has accumulated.
  const sampleScores=[42,45,43,48,46,51,49,54,52,50,56,59,55,61,58,64,62,60,67,65,70,68,73,71,69,76,74,79,77,83]
  const isSample=values.length<2
  const chartValues=isSample?sampleScores.map((score,i)=>({score,date:`пример ${i+1}` })):values
  const coords=chartValues.map((p,i)=>({x:chartValues.length===1?300:16+i/(chartValues.length-1)*568,y:112-Number(p.score)*.92,score:Number(p.score)}))
  return <div className="mt-3 rounded-2xl bg-background/45 p-3">
    <div className="flex items-center justify-between"><span className="text-xs font-semibold text-muted-foreground">Динамика за последние 30 дней</span><span className="text-[10px] text-muted-foreground">0–100</span></div>
    <svg viewBox="0 0 600 132" className="mt-2 h-32 w-full" role="img" aria-label={isSample?"Пример динамики оценки Agent":"График оценки Agent за последний месяц"}>
      {[20,45,70,95,120].map(y=><line key={y} x1="16" x2="584" y1={y} y2={y} stroke="currentColor" opacity=".09" strokeWidth="1"/>)}
      <polyline points={coords.map(p=>p.x+','+p.y).join(' ')} fill="none" stroke="#2563eb" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
      {coords.filter((p,i)=>i===0||i===coords.length-1||i%5===0).map((p,i)=><circle key={i} cx={p.x} cy={p.y} r="4" fill="#2563eb" stroke="var(--background)" strokeWidth="2"><title>{p.score} баллов</title></circle>)}
    </svg>
    {isSample?<p className="text-center text-[11px] text-muted-foreground">Пока показан пример синей линии — реальные данные появятся по мере накопления истории.</p>:null}
  </div>
}
export function HomeView() {
  const {setTab}=useApp()
  const [stats,setStats]=useState<any>(null)
  const [tasks,setTasks]=useState<Task[]>([])
  const [news,setNews]=useState<News[]>([])
  const [events,setEvents]=useState<EventItem[]>([])
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [taskFilter,setTaskFilter]=useState<'all'|'shared'|'personal'>('all')
  const [expandedTask,setExpandedTask]=useState<string|null>(null)
  const [selectedProfile,setSelectedProfile]=useState<string|null>(null)

  async function load() {
    try {
      const [statsR,tasksR,newsR,eventsR]=await Promise.all([
        fetch('/api/company-agent-statistics',{cache:'no-store'}),
        fetch('/api/company-tasks',{cache:'no-store'}),
        fetch('/api/company-news',{cache:'no-store'}),
        fetch('/api/company-events',{cache:'no-store'})
      ])
      const [statsD,tasksD,newsD,eventsD]=await Promise.all([statsR.json(),tasksR.json(),newsR.json(),eventsR.json()])
      if(!statsR.ok)throw new Error(statsD.error||'Не удалось загрузить статистику')
      setStats(statsD)
      setTasks(Array.isArray(tasksD.tasks)?tasksD.tasks:[])
      setNews(Array.isArray(newsD.news)?newsD.news.slice(0,5):[])
      setEvents(Array.isArray(eventsD.events)?eventsD.events:[])
      setError('')
    } catch(e) {setError(e instanceof Error?e.message:'Не удалось загрузить главную')}
    finally {setLoading(false)}
  }
  useEffect(()=>{void load();const timer=window.setInterval(()=>void load(),60000);return()=>window.clearInterval(timer)},[])

  const todayKey=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Yekaterinburg'}).format(new Date())
  const todaysEvents=events.filter(event=>event.starts_at && new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Yekaterinburg'}).format(new Date(event.starts_at))===todayKey)
  const newsAndEvents=useMemo(()=>[
    ...todaysEvents.map(event=>({id:'event-'+event.id,title:event.title,description:event.description,kind:'event' as const,date:event.starts_at})),
    ...news.map(item=>({id:'news-'+item.id,title:item.title,description:item.description,kind:'news' as const,date:item.published_at||''}))
  ].sort((a,b)=>String(b.date).localeCompare(String(a.date))),[news,events,todayKey])
  const visibleTasks=tasks.filter(task=>taskFilter==='all'||(taskFilter==='shared'?task.is_shared===true:task.is_shared!==true))
  const mine=stats?.mine||{}
  const criteria=(stats?.criteria||[]) as Criterion[]
  const taskStatus=(status:string)=>({active:'В работе',submitted:'На проверке',completed:'Выполнено',rejected:'Возвращено',overdue:'Просрочено'} as Record<string,string>)[status]||status

  return <div className="pg-home-scroll no-scrollbar h-full overflow-y-auto px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-32">
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <header className="flex items-center justify-between px-1">
        <div><p className="text-[10px] font-bold tracking-[.18em] text-primary">КОРПОРАТИВНАЯ ПЛАТФОРМА</p><h1 className="mt-1 font-display text-2xl font-bold tracking-tight">Первогорный</h1></div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={()=>setTab('profile')} aria-label="Мой профиль" className="flex size-10 items-center justify-center overflow-hidden rounded-2xl border border-border bg-background/60 text-primary shadow-sm">{mine.avatarUrl?<img src={mine.avatarUrl} alt="" className="size-full object-cover"/>:<UserRound className="size-5"/>}</button>
          <button type="button" onClick={()=>setTab('settings')} aria-label="Настройки" className="flex size-10 items-center justify-center rounded-2xl border border-border bg-background/60 text-primary shadow-sm"><Settings className="size-5"/></button>
        </div>
      </header>

      <button type="button" onClick={()=>openMenuSection(setTab,'company')} className="pg-home-company glass-strong glass-sheen w-full rounded-[1.6rem] p-4 text-left transition hover:-translate-y-0.5 active:scale-[.99]">
        <div className="flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-2xl bg-primary/15 text-primary"><Building2 className="size-6"/></span><span className="min-w-0 flex-1"><span className="block text-xs font-bold tracking-wider text-primary">КОМПАНИЯ</span><span className="mt-0.5 block font-display text-lg font-bold">Первогорный</span></span><ChevronRight className="size-5 text-muted-foreground"/></div>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Новости, сотрудники, проекты и внутренняя жизнь компании.</p>
      </button>

      <section className="glass-strong glass-sheen rounded-[1.6rem] p-4">
        <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold tracking-[.18em] text-primary">СТАТИСТИКА · ПОСЛЕДНИЙ МЕСЯЦ</p><h2 className="mt-1 font-display text-xl font-bold">Общая динамика</h2><p className="mt-1 text-xs text-muted-foreground">{stats?.chartScope==='company'?'Средняя оценка сотрудников':'Ваша оценка Agent'}</p></div><ChartNoAxesCombined className="size-6 text-primary"/></div>
        <MiniScoreChart points={stats?.chart||[]}/>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[['Всего заданий',stats?.totals?.tasks??'—',ClipboardList],['Всего штрафов',stats?.totals?.fines??'—',ShieldAlert],['Всего сообщений',stats?.totals?.messages??0,Users]].map(([label,value,Icon]:any)=><div key={label} className="rounded-2xl bg-background/50 p-3"><Icon className="size-4 text-primary"/><p className="mt-2 text-xl font-bold tabular-nums">{value}</p><p className="mt-1 text-[10px] leading-tight text-muted-foreground">{label}</p></div>)}
        </div>
      </section>

      <section className="glass-strong rounded-[1.6rem] p-4">
        <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold tracking-[.18em] text-primary">ОЦЕНКА AGENT</p><h2 className="mt-1 font-display text-xl font-bold">Ваша результативность</h2></div><Sparkles className="size-6 text-primary"/></div>
        <div className="mt-3 flex items-end justify-between gap-3"><div><p className="text-xs text-muted-foreground">Общая оценка</p><p className="mt-1 font-display text-5xl font-bold tabular-nums">{mine.overall??'—'}<span className="ml-1 text-sm font-semibold text-muted-foreground">{mine.overall==='∞'?'':'/100'}</span></p></div><span className="rounded-xl bg-primary/10 px-3 py-2 text-xs font-bold text-primary">{mine.isOwner?'БЕЗЛИМИТ':mine.overall==='∞'?'БЕЗЛИМИТ':'ШКАЛА 0–100'}</span></div>
        <div className="mt-3 space-y-2">{criteria.map(item=><div key={item.id} className="flex items-center justify-between gap-3 text-xs"><span className="text-muted-foreground">{item.title}</span><b className="tabular-nums">{item.score===null?'Нет данных':item.score+'/100'}</b></div>)}</div>
        <button type="button" onClick={()=>openMenuSection(setTab,'stats')} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-bold text-primary-foreground">Подробнее <ArrowRight className="size-4"/></button>
      </section>

      <section className="pg-home-agent glass-strong glass-sheen rounded-[1.6rem] p-4">
        <div className="flex items-start gap-3"><span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20"><Bot className="size-6"/></span><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><h2 className="font-display text-xl font-bold">Agent</h2><span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">ВАШ ПОМОЩНИК</span></div><p className="mt-1 text-sm leading-relaxed text-muted-foreground">Помогает разобраться в делах компании и объясняет ваши показатели. Оценки строятся по данным сервера.</p></div></div>
        <button type="button" onClick={()=>setTab('agent')} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-bold text-primary-foreground">Открыть Agent <ArrowRight className="size-4"/></button>
      </section>

      <section className="glass rounded-[1.6rem] p-4">
        <div className="mb-3 flex items-center justify-between"><div><h2 className="font-display text-lg font-bold">Новости</h2><p className="text-xs text-muted-foreground">Публикации и события календаря на сегодня</p></div><Newspaper className="size-5 text-primary"/></div>
        <div className="space-y-2">
          {newsAndEvents.map(item=><button key={item.id} type="button" onClick={()=>openMenuSection(setTab,item.kind==='event'?'events':'company')} className="flex w-full items-start gap-3 rounded-2xl bg-background/45 p-3 text-left transition hover:bg-primary/5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">{item.kind==='event'?<CalendarDays className="size-4"/>:<Newspaper className="size-4"/>}</span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{item.title}</span><span className="mt-1 block line-clamp-2 text-xs text-muted-foreground">{item.description|| (item.kind==='event'?'Событие из календаря':'Новость компании')}</span><span className="mt-1 block text-[10px] font-semibold text-primary">{item.kind==='event'?'СЕГОДНЯ · КАЛЕНДАРЬ':'НОВОСТЬ'}</span></span>
            <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground"/>
          </button>)}
          {!newsAndEvents.length?<p className="rounded-xl bg-background/45 p-3 text-sm text-muted-foreground">Пока нет новых публикаций или событий на сегодня.</p>:null}
        </div>
      </section>

      <section className="glass-strong rounded-[1.6rem] border border-primary/20 p-4">
        <div className="flex items-start gap-3"><span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Gem className="size-6"/></span><div className="min-w-0 flex-1"><p className="text-[10px] font-bold tracking-[.18em] text-primary">ПОДПИСКА</p><h2 className="mt-1 font-display text-xl font-bold">Первогорный PRO</h2><p className="mt-1 text-sm text-muted-foreground">Дополнительные возможности, товары и услуги компании.</p></div></div>
        <div className="mt-3 grid grid-cols-1 gap-2 text-xs text-muted-foreground sm:grid-cols-2">{['Доступ к канцелярии','Пластилин и краски','Услуги Пузырькова','Сезонные скидки и преимущества','Охранник без отдельного разрешения'].map(x=><span key={x} className="flex items-center gap-2 rounded-xl bg-background/45 p-2"><CheckCircle2 className="size-3.5 shrink-0 text-primary"/>{x}</span>)}</div>
        <button type="button" onClick={()=>openMenuSection(setTab,'store')} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full border border-primary/25 bg-primary/8 text-sm font-bold text-primary">Подробнее о PRO <ArrowRight className="size-4"/></button>
      </section>

      <section className="glass-strong rounded-[1.6rem] p-4">
        <div className="mb-3 flex items-center justify-between"><div><h2 className="font-display text-lg font-bold">Ваши задания</h2><p className="text-xs text-muted-foreground">Совместные и индивидуальные назначения</p></div><ClipboardList className="size-5 text-primary"/></div>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-background/50 p-1">
          {([['all','Все'],['shared','Совместные'],['personal','Личные']] as const).map(([id,label])=><button key={id} type="button" onClick={()=>setTaskFilter(id)} className={`rounded-lg px-2 py-2 text-xs font-semibold transition ${taskFilter===id?'bg-primary text-primary-foreground shadow':'text-muted-foreground'}`}>{label}</button>)}
        </div>
        <div className="mt-3 space-y-2">
          {visibleTasks.slice(0,12).map(task=><article key={task.assignment_id} className="rounded-2xl bg-background/45 p-3">
            <button type="button" onClick={()=>setExpandedTask(expandedTask===task.assignment_id?null:task.assignment_id)} className="flex w-full items-center gap-2 text-left"><span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><ClipboardList className="size-4"/></span><span className="min-w-0 flex-1"><b className="block truncate text-sm">{task.title}</b><span className="mt-1 block text-[10px] text-muted-foreground">{task.is_shared?'Совместное задание':'Индивидуальное задание'} · {taskStatus(task.assignment_status)}</span></span><ChevronRight className={`size-4 shrink-0 text-muted-foreground transition-transform ${expandedTask===task.assignment_id?'rotate-90':''}`}/></button>
            {expandedTask===task.assignment_id?<div className="mt-3 border-t border-border/60 pt-3"><p className="whitespace-pre-wrap text-sm text-muted-foreground">{task.description}</p><p className="mt-2 text-[11px] text-muted-foreground">Срок: {task.due_at?new Date(task.due_at).toLocaleString('ru-RU'):'не указан'}</p>
              {task.is_shared&&task.participants?.length?<div className="mt-3"><p className="mb-2 text-xs font-semibold">Участники</p><div className="flex flex-wrap gap-2">{task.participants.map(person=><button key={person.user_id} type="button" onClick={()=>setSelectedProfile(person.user_id)} className="rounded-full border border-border bg-background/70 px-3 py-1.5 text-xs font-semibold">{person.name}</button>)}</div></div>:null}
            </div>:null}
          </article>)}
          {!visibleTasks.length?<p className="rounded-xl bg-background/45 p-3 text-sm text-muted-foreground">{loading?'Загружаем задания…':'Заданий в этой категории пока нет.'}</p>:null}
        </div>
        {tasks.length>12?<button type="button" onClick={()=>setTab('tasks')} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-border py-3 text-sm font-semibold">Все задания <ArrowRight className="size-4"/></button>:null}
      </section>
      {error?<p className="rounded-xl bg-destructive/10 p-3 text-xs text-destructive">{error}</p>:null}
    </div>
    {selectedProfile?<ProfileOverlay userId={selectedProfile} onClose={()=>setSelectedProfile(null)}/>:null}
  </div>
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
