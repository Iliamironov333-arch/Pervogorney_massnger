'use client'

import { useMemo, useState } from 'react'
import { ArrowLeft, ChevronRight, Gem, Info, Lock, Search, X, BriefcaseBusiness, CheckCircle2, Plus, Sofa, Coffee, Waves, Crown, UserRound, Send } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useApp } from '../app-provider'
import { GlassCard, IconButton } from '../ui'
import { companyLeagues, gamesStores, menuCategories, type MenuCategory } from './menu-data'

export function MenuView() {
  const { chats, openChat, setTab } = useApp()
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

  const openAgent = () => {
    const agent = chats.find((c) => c.kind === 'agent')
    if (!agent) return
    setTab('chats')
    openChat(agent.id)
  }

  return (
    <div className="no-scrollbar h-full overflow-y-auto px-4 pt-[max(env(safe-area-inset-top),1.25rem)] pb-32 lg:px-10 lg:pb-10">
      <div className="mx-auto flex max-w-5xl flex-col gap-5">
        {open ? (
          <CategoryDetail category={open} onBack={() => setOpenId(null)} onAgent={openAgent} />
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

function CategoryDetail({ category, onBack, onAgent }: { category: MenuCategory; onBack: () => void; onAgent: () => void }) {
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

      {category.id === 'games' ? <GamesShopView /> : null}
      {category.id === 'leagues' ? <LeagueDirectory /> : null}
      {category.id === 'professions' ? <ProfessionsView /> : null}
      {category.id === 'projects' ? <ProjectsView /> : null}

      {category.restricted ? (
        <GlassCard className="flex items-start gap-3 p-4 text-sm leading-relaxed">
          <Lock aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
          <p>Раздел доступен только уполномоченным лицам. Права доступа назначаются через систему ролей.</p>
        </GlassCard>
      ) : null}
      {category.note && category.id !== 'leagues' && category.id !== 'games' ? (
        <GlassCard className="flex items-start gap-3 p-4 text-sm leading-relaxed">
          <Info aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
          <p>{category.note}</p>
        </GlassCard>
      ) : null}
      {category.id === 'agent' ? (
        <button type="button" onClick={onAgent} className="flex h-12 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition active:scale-[0.98]">
          Открыть чат с Agent
        </button>
      ) : null}
      {category.id !== 'games' && category.id !== 'leagues' && category.id !== 'professions' && category.id !== 'projects' ? (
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
  const matches = (value: string) => value.toLocaleLowerCase('ru-RU').includes(query.trim().toLocaleLowerCase('ru-RU'))
  const visible = companyLeagues.map((league) => {
    const leagueMatches = matches(league.name)
    const matchingLevels = league.levels.filter((level) => matches(level.name))
    return { ...league, levels: query.trim() ? (leagueMatches ? league.levels : matchingLevels) : league.levels, matched: leagueMatches || matchingLevels.length > 0 }
  }).filter((league) => !query.trim() || league.matched)
  if (showRanks) return <RanksPage onBack={() => setShowRanks(false)} />
  return <section className="flex flex-col gap-3">
    <div className="glass glass-sheen rounded-3xl p-4">
      <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Ранговая система</p>
      <h2 className="mt-1 text-xl font-bold">Лиги и уровни</h2>
      <p className="mt-2 text-sm text-muted-foreground">Лиги синхронизируются с документами босса.</p>
      <div className="glass mt-3 flex h-11 items-center gap-2 rounded-full px-4">
        <Search className="size-4 text-muted-foreground" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Найти лигу или уровень" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
        {query ? <button type="button" onClick={() => setQuery('')} aria-label="Очистить поиск"><X className="size-4" /></button> : null}
      </div>
      <button type="button" onClick={() => setShowRanks(true)} className="mt-3 flex w-full items-center justify-between rounded-2xl border border-primary/20 bg-primary/8 px-4 py-3 text-left">
        <span><span className="block font-semibold">Посмотреть ранги</span><span className="block text-xs text-muted-foreground">Советник, секретарь, дворецкий, модератор и министр</span></span><ChevronRight className="size-4 text-primary" />
      </button>
    </div>
    {visible.length === 0 ? <p className="glass rounded-2xl p-4 text-center text-sm text-muted-foreground">Подходящих лиг и уровней не найдено.</p> : visible.map((league) => <article id={`league-${league.id}`} key={league.id} className="glass glass-sheen scroll-mt-4 overflow-hidden rounded-3xl">
      <button type="button" onClick={() => setExpanded((current) => current.includes(league.id) ? current.filter((id) => id !== league.id) : [...current, league.id])} aria-expanded={expanded.includes(league.id)} className="flex w-full items-center gap-3 p-4 text-left">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-sm font-bold text-primary">{league.rank}</span>
        <span className="min-w-0 flex-1"><span className="block font-semibold">{league.name}</span><span className="block text-xs text-muted-foreground">{league.subtitle}</span></span>
        <span className="text-xs text-muted-foreground">{league.levels.length} ур.</span><ChevronRight className={cn('size-4 text-muted-foreground transition-transform', expanded.includes(league.id) && 'rotate-90')} />
      </button>
      {(expanded.includes(league.id) || Boolean(query.trim() && league.matched)) ? <ol className="divide-y divide-border border-t border-border/70">{league.levels.map((level, index) => {
        const highlighted = query.trim() && (matches(level.name) || matches(league.name))
        return <li key={`${league.id}-${level.name}-${index}`} className={cn('flex items-center gap-3 px-4 py-3', highlighted && 'bg-primary/10')}>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-foreground/5 text-xs font-semibold text-muted-foreground">{index + 1}</span>
          <span className="min-w-0 flex-1 text-sm font-medium">{level.name}</span>
          {level.cups !== undefined ? <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold tabular-nums text-primary">{level.cups.toLocaleString('ru-RU')} куб.</span> : null}
          {highlighted ? <span className="text-[10px] font-semibold text-primary">НАЙДЕНО</span> : null}
        </li>
      })}</ol> : null}
    </article>)}
  </section>
}

function RanksPage({ onBack }: { onBack: () => void }) {
  const ranks = ['Советник', 'Секретарь', 'Дворецкий', 'Модератор', 'Министр']
  return <section className="flex flex-col gap-3">
    <header className="flex items-center gap-3"><IconButton label="Назад к лигам" onClick={onBack} className="glass"><ArrowLeft className="size-5" /></IconButton><div><h2 className="text-xl font-bold">Служебные ранги</h2><p className="text-sm text-muted-foreground">Отдельная система доверия и полномочий</p></div></header>
    {ranks.map((rank, index) => <article key={rank} className="glass glass-sheen flex items-center gap-3 rounded-2xl p-4"><span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-sm font-bold text-primary">{index + 1}</span><span className="font-semibold">{rank}</span></article>)}
  </section>
}

const professionInfo = [
  { name: 'Разведчик', duties: 'Изучает территорию, ищет подходящие места, сообщает о находках и рисках.', income: 'Оплата за разведывательные задания и подтверждённые отчёты.', icon: Search },
  { name: 'Охранник', duties: 'Следит за порядком, помогает сохранять имущество и сообщает владельцу о проблемах.', income: 'Оплата за дежурства и выполненные поручения.', icon: ShieldCheck },
  { name: 'Строитель', duties: 'Создаёт, собирает и обслуживает комнаты, мебель и объекты проектов.', income: 'Оплата за строительные этапы и принятый результат.', icon: Hammer },
  { name: 'Разнорабочий', duties: 'Помогает в разных направлениях, выполняет несколько типов поручений.', income: 'Оплата за каждую подтверждённую задачу; можно совмещать несколько профессий.', icon: BriefcaseBusiness },
]

function ProfessionsView() {
  const [current, setCurrent] = useState<string[]>(['Разнорабочий'])
  const [chosen, setChosen] = useState<string[]>(['Разнорабочий'])
  const [confirm, setConfirm] = useState(false)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const toggle = (name: string) => setChosen((items) => items.includes(name) ? items.filter((item) => item !== name) : [...items, name])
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
      <div className="flex items-center justify-between gap-2"><div><p className="text-xs uppercase tracking-wider text-muted-foreground">Моя профессия</p><h2 className="mt-1 text-xl font-bold">Разнорабочий</h2></div><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">По умолчанию</span></div>
      <p className="mt-2 text-sm text-muted-foreground">Новый сотрудник начинает как разнорабочий. В этой профессии разрешено совмещать несколько направлений.</p>
      <div className="mt-3 flex flex-wrap gap-2">{current.map((name) => <span key={name} className="rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">{name} · выбрано</span>)}</div>
      <div className="mt-4 flex flex-col gap-2">{professionInfo.map((p) => <button key={p.name} type="button" onClick={() => toggle(p.name)} className={cn('flex items-center gap-3 rounded-2xl border p-3 text-left transition',chosen.includes(p.name)?'border-primary/40 bg-primary/10':'border-border/70 bg-background/20')}><span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><p.icon className="size-5"/></span><span className="min-w-0 flex-1"><span className="block font-semibold">{p.name}</span><span className="block text-xs text-muted-foreground">{p.name === 'Разнорабочий' ? 'Можно совместить с другими профессиями' : 'Выбрать направление'}</span></span>{chosen.includes(p.name)?<span className="text-xs font-bold text-primary">Выбрано</span>:<span className="text-xs text-muted-foreground">Выбрать</span>}</button>)}</div>
      <button type="button" disabled={!chosen.length || (chosen.length===current.length && chosen.every((p)=>current.includes(p)))} onClick={()=>setConfirm(true)} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary font-semibold text-primary-foreground disabled:opacity-40"><CheckCircle2 className="size-4"/>Выбрать профессию</button>
      {status?<p className="mt-3 rounded-xl bg-primary/10 p-3 text-sm text-primary">{status}</p>:null}
    </div>
    {professionInfo.map((p) => <article key={p.name} className="glass glass-sheen rounded-3xl p-4"><div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><p.icon className="size-5"/></span><h3 className="font-bold">{p.name}</h3></div><p className="mt-3 text-sm leading-relaxed"><b>Обязанности:</b> {p.duties}</p><p className="mt-2 text-sm leading-relaxed"><b>Доход:</b> {p.income}</p></article>)}
    <div className="glass rounded-2xl p-4"><h3 className="font-semibold">Профессиональный профиль</h3><p className="mt-1 text-sm text-muted-foreground">Здесь будут отображаться стаж, выполненные поручения, рейтинг и история назначений.</p><div className="mt-3 grid grid-cols-3 gap-2">{[['Стаж','—'],['Задания','0'],['Рейтинг','—']].map(([label,value])=><div key={label} className="rounded-xl bg-foreground/5 p-2 text-center"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-bold">{value}</p></div>)}</div></div>
    {confirm?<div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4"><div className="glass-strong glass-sheen w-full max-w-sm rounded-3xl p-5 shadow-2xl"><h3 className="text-lg font-bold">Подтвердить изменение?</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Вы уверены, что хотите подтвердить и отправить заявку владельцу на изменение профессии?</p><p className="mt-3 rounded-xl bg-primary/10 p-3 text-sm font-semibold text-primary">{chosen.join(', ')}</p><div className="mt-4 grid grid-cols-2 gap-2"><button type="button" onClick={()=>setConfirm(false)} className="rounded-full border border-border px-3 py-3 text-sm font-semibold">Отмена</button><button type="button" disabled={busy} onClick={()=>void submit()} className="rounded-full bg-primary px-3 py-3 text-sm font-semibold text-primary-foreground">{busy?'Отправка…':'Да, отправить'}</button></div></div></div>:null}
  </section>
}

const rooms = [
  { id:'boss', name:'Комната босса', people:1, hammocks:1, tables:2, aromas:2, icon:Crown, items:['Гамак босса','Столик ×2','Еловый аромат ×2','Сундук'] },
  { id:'common', name:'Общая комната сотрудников', people:5, hammocks:2, tables:1, aromas:1, icon:Users, items:['Общий гамак','Гамак сотрудников','Столик','Еловый аромат','Сундук'] },
  { id:'spa', name:'Комната SPA', people:3, hammocks:1, tables:1, aromas:1, icon:Waves, items:['Гамак SPA','Большой стол','Еловый аромат','Сундук'] },
  { id:'butler', name:'Комната дворецкого', people:1, hammocks:1, tables:1, aromas:1, icon:UserRound, items:['Гамак дворецкого','Столик','Еловый аромат','Сундук'] },
]

function ProjectsView() {
  const [activeRoom,setActiveRoom]=useState('boss')
  const [customItem,setCustomItem]=useState('')
  const [kind,setKind]=useState('existing')
  const [selected,setSelected]=useState('Еловый аромат')
  const [roomProposal,setRoomProposal]=useState('')
  const [notice,setNotice]=useState('')
  const [confirm,setConfirm]=useState(false)
  const [busy,setBusy]=useState(false)
  const room=rooms.find((r)=>r.id===activeRoom)??rooms[0]
  async function send(type:string,payload:Record<string,unknown>){
    setBusy(true);setNotice('')
    try{const response=await fetch('/api/company-requests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type,payload})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Не удалось отправить заявку');setNotice('Предложение отправлено владельцу.');setConfirm(false);setCustomItem('');setRoomProposal('')}
    catch(e){setNotice(e instanceof Error?e.message:'Ошибка отправки')}finally{setBusy(false)}
  }
  return <section className="flex flex-col gap-3">
    <div className="glass glass-sheen rounded-3xl p-4"><p className="text-xs uppercase tracking-wider text-muted-foreground">Проект · зона отдыха</p><h2 className="mt-1 text-xl font-bold">Снежный отель и комнаты</h2><p className="mt-2 text-sm text-muted-foreground">Все четыре комнаты отмечены как полностью реализованные.</p><div className="mt-3 flex items-center justify-between"><span className="text-sm font-semibold">Общая реализация</span><span className="font-bold text-primary">100%</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-foreground/10"><div className="h-full w-full rounded-full bg-primary"/></div></div>
    <div className="grid grid-cols-2 gap-2">{rooms.map((r)=> <button key={r.id} type="button" onClick={()=>setActiveRoom(r.id)} className={cn('glass glass-sheen rounded-2xl p-3 text-left',activeRoom===r.id&&'border-primary/40 bg-primary/10')}><span className="flex items-center gap-2"><r.icon className="size-4 text-primary"/><b className="text-sm">{r.name}</b></span><span className="mt-2 block text-xs text-muted-foreground">{r.people} мест · {r.items.length} позиций</span><span className="mt-2 block text-sm font-bold text-primary">100% готово</span></button>)}</div>
    <article className="glass glass-sheen rounded-3xl p-4"><div className="flex items-center justify-between gap-2"><div><h3 className="text-lg font-bold">{room.name}</h3><p className="text-xs text-muted-foreground">Вместимость: {room.people} игроков</p></div><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">100%</span></div><div className="mt-3 grid grid-cols-2 gap-2">{[['Гамаки',room.hammocks],['Столики',room.tables],['Еловый аромат',room.aromas],['Сундуки',1]].map(([label,count])=><div key={String(label)} className="rounded-xl bg-foreground/5 p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-lg font-bold">{count} шт.</p></div>)}</div><div className="mt-3 flex flex-wrap gap-2">{room.items.map((item)=> <span key={item} className="rounded-full border border-border/70 px-3 py-1.5 text-xs">{item}</span>)}</div>
      <button type="button" onClick={()=>{setKind('existing');setConfirm(true)}} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground"><Plus className="size-4"/>Предложить добавить предмет</button>
      <button type="button" onClick={()=>{setRoomProposal('');setConfirm(true);setKind('room')}} className="mt-2 flex h-11 w-full items-center justify-center rounded-full border border-primary/25 text-sm font-semibold text-primary">Предложить добавить комнату</button>
    </article>
    {notice?<p className="rounded-2xl bg-primary/10 p-3 text-sm text-primary">{notice}</p>:null}
    {confirm?<div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4"><div className="glass-strong glass-sheen max-h-[85vh] w-full max-w-sm overflow-y-auto rounded-3xl p-5 shadow-2xl"><h3 className="text-lg font-bold">{kind==='room'?'Предложить новую комнату':'Предложить предмет'}</h3>{kind==='room'?<input value={roomProposal} onChange={(e)=>setRoomProposal(e.target.value)} placeholder="Название новой комнаты" className="mt-3 w-full rounded-xl bg-foreground/5 p-3 text-sm outline-none"/>:<><p className="mt-2 text-sm text-muted-foreground">Комната: {room.name}</p><div className="mt-3 flex flex-col gap-2">{['Еловый аромат','Гамак','Столик','Сундук'].map((item)=><label key={item} className="flex items-center gap-2 rounded-xl bg-foreground/5 p-3 text-sm"><input type="radio" checked={selected===item} onChange={()=>setSelected(item)} />{item}</label>)}</div><label className="mt-3 flex items-center gap-2 text-sm"><input type="radio" checked={kind==='new'} onChange={()=>setKind('new')}/>Предложить совершенно новый предмет</label>{kind==='new'?<input value={customItem} onChange={(e)=>setCustomItem(e.target.value)} placeholder="Название нового предмета" className="mt-3 w-full rounded-xl bg-foreground/5 p-3 text-sm outline-none"/>:null}<label className="mt-3 block text-xs text-muted-foreground">Или впишите свой предмет<input value={customItem} onChange={(e)=>setCustomItem(e.target.value)} placeholder="Название предмета" className="mt-2 w-full rounded-xl bg-foreground/5 p-3 text-sm outline-none"/></label></>}
      <div className="mt-4 grid grid-cols-2 gap-2"><button type="button" onClick={()=>setConfirm(false)} className="rounded-full border border-border px-3 py-3 text-sm font-semibold">Отмена</button><button type="button" disabled={busy||(kind==='room'&&!roomProposal.trim())||(kind!=='room'&&kind==='new'&&!customItem.trim())} onClick={()=>void send(kind==='room'?'project_room':'project_item',kind==='room'?{name:roomProposal}:{room:room.name,item:customItem.trim()||selected,newItem:kind==='new'})} className="rounded-full bg-primary px-3 py-3 text-sm font-semibold text-primary-foreground">{busy?'Отправка…':'Отправить предложение'}</button></div></div></div>:null}
  </section>
}

function GamesShopView() {
  const [storeId, setStoreId] = useState('tolan')
  const [search, setSearch] = useState('')
  const selectedStore = gamesStores.find((store) => store.id === storeId) ?? gamesStores[0]
  const catalog = selectedStore.sharedCatalog
    ? gamesStores.find((store) => store.id === selectedStore.sharedCatalog)?.products ?? []
    : selectedStore.products
  const filtered = catalog.filter((product) =>
    `${product.name} ${product.category}`.toLowerCase().includes(search.trim().toLowerCase()),
  )

  return (
    <section className="flex flex-col gap-4">
      <div className="glass glass-sheen rounded-3xl p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Каталог товаров</p>
            <h2 className="mt-1 text-xl font-bold">Магазины Games</h2>
          </div>
          <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/12 text-primary"><Gem className="size-5" /></span>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">Все цены указаны в изумрудах. Выбери магазин, чтобы посмотреть его ассортимент.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {gamesStores.map((store) => {
          const active = store.id === storeId
          const count = store.sharedCatalog ? gamesStores.find((item) => item.id === store.sharedCatalog)?.products.length ?? 0 : store.products.length
          return (
            <button key={store.id} type="button" onClick={() => { setStoreId(store.id); setSearch('') }} aria-pressed={active}
              className={cn('glass glass-sheen flex min-h-20 flex-col items-start justify-between rounded-2xl p-3 text-left transition active:scale-[0.98]', active && 'border-primary/50 bg-primary/10 shadow-md shadow-primary/10')}>
              <span className="font-semibold">{store.name}</span>
              <span className="text-xs text-muted-foreground">{count} товаров{store.sharedCatalog ? ' · общий каталог' : ''}</span>
            </button>
          )
        })}
      </div>
      <div className="glass glass-sheen flex h-11 items-center gap-2 rounded-full px-4">
        <Search aria-hidden className="size-4 text-muted-foreground" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Найти товар или категорию" aria-label="Поиск товаров" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
        {search ? <button type="button" onClick={() => setSearch('')} aria-label="Очистить поиск"><X className="size-4" /></button> : null}
      </div>
      <div className="flex items-center justify-between px-1">
        <div><h3 className="text-lg font-bold">{selectedStore.name}</h3><p className="text-sm text-muted-foreground">{selectedStore.description}</p></div>
        <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{filtered.length} позиций</span>
      </div>
      {filtered.length === 0 ? <div className="glass rounded-2xl p-5 text-center text-sm text-muted-foreground">Ничего не найдено</div> : (
        <div className="flex flex-col gap-2">
          {filtered.map((product) => <article key={product.id} className="glass glass-sheen flex items-center gap-3 rounded-2xl p-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Gem className="size-4.5" /></span>
            <div className="min-w-0 flex-1"><p className="font-semibold leading-snug">{product.name}</p></div>
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1.5 text-sm font-bold tabular-nums text-primary">{product.price}<Gem className="size-3.5" /></span>
          </article>)}
        </div>
      )}
      <div className="glass rounded-2xl p-3 text-xs leading-relaxed text-muted-foreground">Все товары магазина показаны единым списком. Оформление покупок и списание изумрудов пока не подключены.</div>
    </section>
  )
}
