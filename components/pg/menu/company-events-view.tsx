'use client'

import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, ImagePlus, Trash2, X } from 'lucide-react'
import { uploadCompanyEventImage } from '@/lib/pg/upload-company-event-image'

type CompanyEvent = {
  id: string
  title: string
  description: string
  image_url: string | null
  starts_at: string
  ends_at: string | null
  all_day: boolean
  bonus_fruits: number
  bonus_cups: number
  bonus_percent: number
}

type CalendarView = 'month' | 'week' | 'day' | 'agenda'
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const pad = (n: number) => String(n).padStart(2, '0')
const keyOf = (date: Date) => date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
const dayStart = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
const addDays = (date: Date, count: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + count)
const monday = (date: Date) => addDays(dayStart(date), -((date.getDay() + 6) % 7))
const formatMonth = (date: Date) => new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' }).format(date)
const formatLongDate = (date: Date) => new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date)
const formatTime = (value: string) => new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' }).format(new Date(value))
const sameDay = (a: Date, b: Date) => keyOf(a) === keyOf(b)

function EventPill({ event, onClick }: { event: CompanyEvent; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="block w-full truncate rounded-lg bg-primary/12 px-2 py-1 text-left text-[11px] font-semibold text-primary transition hover:bg-primary/20">
    {!event.all_day ? formatTime(event.starts_at) + ' · ' : ''}{event.title}
  </button>
}

export function CompanyEventsView() {
  const [events, setEvents] = useState<CompanyEvent[]>([])
  const [view, setView] = useState<CalendarView>('month')
  const [cursor, setCursor] = useState(() => new Date())
  const [selectedDate, setSelectedDate] = useState(() => new Date())
  const [selectedEvent, setSelectedEvent] = useState<CompanyEvent | null>(null)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')

  async function load() {
    try {
      const response = await fetch('/api/company-events', { cache: 'no-store' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось загрузить календарь')
      setEvents(data.events || [])
      setNotice('')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Ошибка загрузки календаря')
    } finally { setLoading(false) }
  }

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => void load(), 60000)
    window.addEventListener('focus', load)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', load) }
  }, [])

  const monthCells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1)
    const start = monday(first)
    return Array.from({ length: 42 }, (_, index) => addDays(start, index))
  }, [cursor])

  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(monday(cursor), index)), [cursor])
  const eventsFor = (date: Date) => events.filter(event => sameDay(new Date(event.starts_at), date))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const shift = (direction: number) => {
    if (view === 'month') setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + direction, 1))
    else setCursor(addDays(cursor, direction * (view === 'week' ? 7 : 1)))
  }
  const goToday = () => { const today = new Date(); setCursor(today); setSelectedDate(today) }

  return <section className="flex flex-col gap-3">
    <div className="glass glass-sheen rounded-3xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2"><span className="flex size-10 items-center justify-center rounded-2xl bg-primary/12 text-primary"><CalendarDays className="size-5"/></span><div><h2 className="text-xl font-bold">Календарь мероприятий</h2><p className="text-xs capitalize text-muted-foreground">{formatMonth(cursor)}</p></div></div>
        <div className="flex items-center gap-1"><button type="button" onClick={goToday} className="rounded-full border border-border px-3 py-2 text-xs font-semibold">Сегодня</button><button type="button" aria-label="Предыдущий период" onClick={() => shift(-1)} className="rounded-full p-2 hover:bg-foreground/5"><ChevronLeft className="size-4"/></button><button type="button" aria-label="Следующий период" onClick={() => shift(1)} className="rounded-full p-2 hover:bg-foreground/5"><ChevronRight className="size-4"/></button></div>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-1 rounded-full bg-foreground/5 p-1">
        {([['month','Месяц'],['week','Неделя'],['day','День'],['agenda','Расписание']] as [CalendarView,string][]).map(([id,label]) => <button key={id} type="button" aria-pressed={view===id} onClick={() => setView(id)} className={view===id?'rounded-full bg-primary px-2 py-2 text-xs font-semibold text-primary-foreground shadow-sm':'rounded-full px-2 py-2 text-xs font-medium text-muted-foreground'}>{label}</button>)}
      </div>
    </div>

    {notice ? <p role="alert" className="rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">{notice}</p> : null}
    {loading ? <div className="glass rounded-2xl p-8 text-center text-sm text-muted-foreground">Загружаем календарь…</div> : null}

    {!loading && view === 'month' ? <div className="glass glass-sheen overflow-hidden rounded-3xl">
      <div className="grid grid-cols-7 border-b border-border/70 bg-foreground/[0.025]">{weekdays.map(day=><div key={day} className="py-2 text-center text-[11px] font-semibold text-muted-foreground">{day}</div>)}</div>
      <div className="grid grid-cols-7">
        {monthCells.map((date,index) => {
          const dayEvents=eventsFor(date), inMonth=date.getMonth()===cursor.getMonth(), today=sameDay(date,new Date())
          return <div key={keyOf(date)} role="button" tabIndex={0} onClick={()=>{setSelectedDate(date);setCursor(date);setView('day')}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setSelectedDate(date);setCursor(date);setView('day')}}} className={'min-h-24 border-b border-r border-border/60 p-1.5 text-left transition hover:bg-primary/[0.04] '+(!inMonth?'bg-foreground/[0.025] text-muted-foreground/50':'')+(today?' bg-primary/[0.055]':'')}>
            <span className={'mb-1 flex size-6 items-center justify-center rounded-full text-xs '+(today?'bg-primary font-bold text-primary-foreground':'font-medium')}>{date.getDate()}</span>
            <div className="flex flex-col gap-1">{dayEvents.slice(0,3).map(event=><EventPill key={event.id} event={event} onClick={()=>setSelectedEvent(event)}/>)}{dayEvents.length>3?<span className="px-1 text-[10px] font-semibold text-muted-foreground">+ ещё {dayEvents.length-3}</span>:null}</div>
          </div>
        })}
      </div>
    </div> : null}

    {!loading && view === 'week' ? <div className="glass glass-sheen overflow-hidden rounded-3xl">
      <div className="grid grid-cols-7 border-b border-border/70">{weekDays.map(date=><button key={keyOf(date)} onClick={()=>{setSelectedDate(date);setCursor(date);setView('day')}} className="py-3 text-center hover:bg-primary/5"><span className="block text-[10px] text-muted-foreground">{weekdays[(date.getDay()+6)%7]}</span><span className={'mx-auto mt-1 flex size-7 items-center justify-center rounded-full text-sm font-semibold '+(sameDay(date,new Date())?'bg-primary text-primary-foreground':'')}>{date.getDate()}</span></button>)}</div>
      <div className="grid min-h-52 grid-cols-7 divide-x divide-border/60">{weekDays.map(date=><div key={keyOf(date)} className="min-w-0 space-y-1 p-1.5">{eventsFor(date).map(event=><EventPill key={event.id} event={event} onClick={()=>setSelectedEvent(event)}/>)}</div>)}</div>
    </div> : null}

    {!loading && view === 'day' ? <div className="glass glass-sheen rounded-3xl p-4">
      <div className="mb-3 flex items-center justify-between"><button onClick={()=>setSelectedDate(addDays(selectedDate,-1))} className="rounded-full p-2 hover:bg-foreground/5"><ChevronLeft className="size-4"/></button><h3 className="text-sm font-bold capitalize">{formatLongDate(selectedDate)}</h3><button onClick={()=>setSelectedDate(addDays(selectedDate,1))} className="rounded-full p-2 hover:bg-foreground/5"><ChevronRight className="size-4"/></button></div>
      {eventsFor(selectedDate).length ? <div className="space-y-2">{eventsFor(selectedDate).map(event=><button key={event.id} onClick={()=>setSelectedEvent(event)} className="flex w-full items-start gap-3 rounded-2xl border border-border/70 p-3 text-left hover:bg-foreground/[0.03]">{event.image_url?<img src={event.image_url} alt="" className="size-14 rounded-xl object-cover"/>:<span className="flex size-14 items-center justify-center rounded-xl bg-primary/10 text-primary"><CalendarDays className="size-5"/></span>}<span className="min-w-0 flex-1"><b className="block">{event.title}</b><span className="mt-1 block text-xs text-muted-foreground">{event.all_day?'Весь день':formatTime(event.starts_at)}</span>{event.description?<span className="mt-1 block line-clamp-2 text-sm text-muted-foreground">{event.description}</span>:null}</span></button>)}</div>:<p className="rounded-2xl bg-foreground/[0.03] p-5 text-center text-sm text-muted-foreground">На этот день мероприятий нет.</p>}
    </div> : null}

    {!loading && view === 'agenda' ? <div className="space-y-2">{events.filter(event=>new Date(event.starts_at)>=new Date(new Date().setHours(0,0,0,0))).sort((a,b)=>a.starts_at.localeCompare(b.starts_at)).map(event=><button key={event.id} onClick={()=>setSelectedEvent(event)} className="glass glass-sheen flex w-full items-start gap-3 rounded-2xl p-3 text-left">{event.image_url?<img src={event.image_url} alt="" className="size-14 rounded-xl object-cover"/>:<span className="flex size-14 items-center justify-center rounded-xl bg-primary/10 text-primary"><CalendarDays className="size-5"/></span>}<span className="min-w-0 flex-1"><span className="text-xs font-semibold capitalize text-primary">{new Intl.DateTimeFormat('ru-RU',{weekday:'short',day:'numeric',month:'short'}).format(new Date(event.starts_at))} · {event.all_day?'Весь день':formatTime(event.starts_at)}</span><b className="mt-1 block">{event.title}</b>{event.description?<span className="mt-1 block line-clamp-2 text-sm text-muted-foreground">{event.description}</span>:null}</span></button>)}{events.filter(event=>new Date(event.starts_at)>=new Date(new Date().setHours(0,0,0,0))).length===0?<div className="glass rounded-2xl p-6 text-center text-sm text-muted-foreground">Предстоящих мероприятий пока нет.</div>:null}</div>:null}

    {selectedEvent ? <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" onClick={()=>setSelectedEvent(null)}><div className="glass-strong glass-sheen max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl p-4" onClick={e=>e.stopPropagation()}><div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-primary">Мероприятие</span><button onClick={()=>setSelectedEvent(null)} aria-label="Закрыть" className="rounded-full p-2 hover:bg-foreground/5"><X className="size-4"/></button></div>{selectedEvent.image_url?<img src={selectedEvent.image_url} alt="" className="mt-2 max-h-56 w-full rounded-2xl object-cover"/>:null}<h3 className="mt-3 text-xl font-bold">{selectedEvent.title}</h3><p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground"><Clock3 className="size-4"/>{formatLongDate(new Date(selectedEvent.starts_at))} · {selectedEvent.all_day?'Весь день':formatTime(selectedEvent.starts_at)}</p>{selectedEvent.description?<p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{selectedEvent.description}</p>:null}{selectedEvent.bonus_fruits||selectedEvent.bonus_cups||selectedEvent.bonus_percent?<p className="mt-3 rounded-xl bg-primary/8 p-3 text-sm">Дополнительная зарплата: {selectedEvent.bonus_fruits} фруктов · {selectedEvent.bonus_cups} кубков · {selectedEvent.bonus_percent}%</p>:null}</div></div>:null}
  </section>
}

export function CompanyEventsAdmin() {
  const [events,setEvents]=useState<CompanyEvent[]>([])
  const [allowed,setAllowed]=useState(false)
  const [checkedAccess,setCheckedAccess]=useState(false)
  const [title,setTitle]=useState('')
  const [description,setDescription]=useState('')
  const [date,setDate]=useState(new Date().toLocaleDateString('en-CA'))
  const [time,setTime]=useState('12:00')
  const [allDay,setAllDay]=useState(false)
  const [imageFile,setImageFile]=useState<File|null>(null)
  const [imageUrl,setImageUrl]=useState('')
  const [uploading,setUploading]=useState(false)
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')

  async function load(){const r=await fetch('/api/company-events',{cache:'no-store'});const d=await r.json();if(r.ok){setEvents(d.events||[]);setAllowed(d.canManage===true);setCheckedAccess(true)}}
  useEffect(()=>{void load()},[])

  async function chooseImage(file:File|null){setImageFile(file);setImageUrl('');if(!file)return;setUploading(true);setNotice('');try{const url=await uploadCompanyEventImage(file);setImageUrl(url)}catch(error){setImageFile(null);setNotice(error instanceof Error?error.message:'Не удалось загрузить фото')}finally{setUploading(false)}}
  async function create(){
    if(!title.trim()||!date)return
    setBusy(true);setNotice('')
    try{
      const startsAt=new Date(date+'T'+(allDay?'00:00':time)+':00').toISOString()
      const r=await fetch('/api/company-events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title,description,imageUrl,startsAt,allDay})})
      const d=await r.json();if(!r.ok)throw new Error(d.error||'Не удалось создать мероприятие')
      setTitle('');setDescription('');setImageFile(null);setImageUrl('');setNotice('Мероприятие добавлено в календарь');await load()
    }catch(error){setNotice(error instanceof Error?error.message:'Ошибка создания')}
    finally{setBusy(false)}
  }
  async function remove(id:string){const r=await fetch('/api/company-events?id='+encodeURIComponent(id),{method:'DELETE'});const d=await r.json();if(!r.ok){setNotice(d.error||'Не удалось удалить мероприятие');return}setNotice('Мероприятие удалено');await load()}

  if (!checkedAccess) return <div className="glass rounded-2xl p-4 text-sm text-muted-foreground">Проверяем права доступа…</div>
  if (!allowed) return <div className="glass rounded-2xl p-4 text-sm text-muted-foreground">Создавать мероприятия может только владелец компании.</div>

  return <section className="glass glass-sheen rounded-3xl p-4">
    <div className="flex items-center gap-2"><CalendarDays className="size-5 text-primary"/><div><h3 className="font-bold">Управление мероприятиями</h3><p className="text-xs text-muted-foreground">Создание событий для общего календаря</p></div></div>
    <div className="mt-4 space-y-3">
      <label className="block text-xs font-medium text-muted-foreground">Название<input value={title} onChange={e=>setTitle(e.target.value)} maxLength={160} placeholder="Например, зимний праздник" className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/30"/></label>
      <label className="block text-xs font-medium text-muted-foreground">Описание<textarea value={description} onChange={e=>setDescription(e.target.value)} rows={3} maxLength={3000} placeholder="Подробности мероприятия" className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/30"/></label>
      <label className="block text-xs font-medium text-muted-foreground">Дата<input type="date" value={date} onChange={e=>setDate(e.target.value)} className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm text-foreground"/></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={allDay} onChange={e=>setAllDay(e.target.checked)} className="size-4 accent-primary"/>На весь день</label>
      {!allDay?<label className="block text-xs font-medium text-muted-foreground">Время<input type="time" value={time} onChange={e=>setTime(e.target.value)} className="mt-1 w-full rounded-xl bg-foreground/5 p-3 text-sm text-foreground"/></label>:null}
      <label className="block cursor-pointer rounded-2xl border border-dashed border-border p-3 text-sm"><span className="flex items-center gap-2 font-semibold"><ImagePlus className="size-4 text-primary"/>Фото мероприятия · необязательно</span><span className="mt-1 block text-xs text-muted-foreground">{uploading?'Загружаем фото…':imageUrl?'Фото загружено':imageFile?.name||'Выберите изображение до 10 МБ'}</span><input type="file" accept="image/*" disabled={uploading} onChange={e=>void chooseImage(e.target.files?.[0]||null)} className="mt-2 block w-full text-xs"/></label>
      {imageUrl?<img src={imageUrl} alt="Фото мероприятия" className="max-h-44 w-full rounded-xl object-cover"/>:null}
      <button type="button" disabled={busy||uploading||!title.trim()||!date} onClick={()=>void create()} className="w-full rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-40">{busy?'Создаём…':'Добавить мероприятие'}</button>
    </div>
    {notice?<p role="status" className="mt-3 rounded-xl bg-primary/10 p-3 text-sm text-primary">{notice}</p>:null}
    <div className="mt-5 border-t border-border pt-4"><h4 className="text-sm font-bold">События в календаре · {events.length}</h4>{events.length?events.slice(0,10).map(event=><div key={event.id} className="mt-2 flex items-center gap-3 rounded-xl bg-foreground/[0.035] p-2">{event.image_url?<img src={event.image_url} alt="" className="size-10 rounded-lg object-cover"/>:<span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary"><CalendarDays className="size-4"/></span>}<div className="min-w-0 flex-1"><b className="block truncate text-sm">{event.title}</b><span className="text-xs text-muted-foreground">{new Date(event.starts_at).toLocaleString('ru-RU')}</span></div><button type="button" onClick={()=>void remove(event.id)} aria-label="Удалить мероприятие" className="rounded-full p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="size-4"/></button></div>):<p className="mt-2 text-sm text-muted-foreground">Мероприятий пока нет.</p>}</div>
  </section>
}
