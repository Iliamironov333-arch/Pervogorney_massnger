'use client'

import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft, ArrowRight, Building2, Check, Clock3, Gem, ImagePlus, Loader2,
  Newspaper, Plus, Percent, Scale, Send, ShieldCheck, Sparkles, Trash2, Trophy, Users, X,
} from 'lucide-react'
import { uploadCompanyNewsImage } from '@/lib/pg/upload-company-news-image'
import { CompanyTelegramModeratorAdmin } from './company-telegram-moderator-admin'

type CompanyNews = {
  id: string
  title: string
  description: string
  image_url: string | null
  is_featured?: boolean
  published_at?: string | null
  created_at?: string
  author_name?: string
  status?: 'pending' | 'published' | 'rejected'
  rejection_reason?: string | null
}
type CompanyStats = { employees: number; fines: number; cups: number; percent: number; emeralds: number }

const number = (value: unknown) => Number(value || 0).toLocaleString('ru-RU')
const dateLabel = (value?: string | null) => value
  ? new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(value))
  : ''

async function requestJson(url: string, init?: RequestInit) {
  const response = await fetch(url, { cache: 'no-store', ...init })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Не удалось выполнить запрос')
  return data
}

function ImageField({ imageUrl, uploading, onFile }: {
  imageUrl: string
  uploading: boolean
  onFile: (file: File | null) => void
}) {
  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold">Изображение новости</label>
      <label className="flex min-h-28 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed border-border bg-foreground/[0.03] transition hover:bg-foreground/[0.06]">
        {imageUrl ? (
          <img src={imageUrl} alt="Предпросмотр новости" className="max-h-48 w-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-2 p-4 text-sm text-muted-foreground">
            {uploading ? <Loader2 className="size-6 animate-spin" /> : <ImagePlus className="size-6" />}
            {uploading ? 'Загружаем изображение…' : 'Выбрать фотографию'}
          </span>
        )}
        <input type="file" accept="image/*" className="sr-only" disabled={uploading} onChange={(event) => onFile(event.target.files?.[0] || null)} />
      </label>
      {imageUrl ? <button type="button" onClick={() => onFile(null)} className="text-xs font-medium text-muted-foreground">Удалить изображение</button> : null}
    </div>
  )
}

export function CompanyView() {
  const [news, setNews] = useState<CompanyNews[]>([])
  const [staffNews, setStaffNews] = useState<CompanyNews[]>([])
  const [submissions, setSubmissions] = useState<CompanyNews[]>([])
  const [stats, setStats] = useState<CompanyStats>({ employees: 0, fines: 0, cups: 0, percent: 0, emeralds: 0 })
  const [loading, setLoading] = useState(true)
  const [canManage, setCanManage] = useState(false)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<CompanyNews | null>(null)
  const [composerOpen, setComposerOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [uploading, setUploading] = useState(false)
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState('')
  const slider = useRef<HTMLDivElement>(null)
  const [activeSlide, setActiveSlide] = useState(0)

  async function load() {
    try {
      const data = await requestJson('/api/company-news')
      setNews(Array.isArray(data.news) ? data.news : [])
      setStaffNews(Array.isArray(data.staffNews) ? data.staffNews : [])
      setSubmissions(Array.isArray(data.submissions) ? data.submissions : [])
      setCanManage(data.canManage === true)
      setStats(data.stats || { employees: 0, fines: 0, cups: 0, percent: 0, emeralds: 0 })
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить компанию')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => void load(), 30000)
    return () => window.clearInterval(timer)
  }, [])

  async function chooseImage(file: File | null) {
    if (!file) { setImageUrl(''); return }
    setUploading(true)
    setNotice('')
    try { setImageUrl(await uploadCompanyNewsImage(file)) }
    catch (reason) { setNotice(reason instanceof Error ? reason.message : 'Не удалось загрузить изображение') }
    finally { setUploading(false) }
  }

  async function submitNews() {
    if (!title.trim() || !description.trim() || uploading || sending) return
    setSending(true)
    setNotice('')
    try {
      await requestJson('/api/company-news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'submit', title, description, imageUrl }),
      })
      setTitle('')
      setDescription('')
      setImageUrl('')
      setComposerOpen(false)
      setNotice('Заявка отправлена руководителю на рассмотрение.')
      await load()
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : 'Не удалось отправить заявку')
    } finally { setSending(false) }
  }

  if (selected) {
    return (
      <section className="space-y-4 pb-24">
        <button type="button" onClick={() => setSelected(null)} className="glass flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold transition hover:bg-white/40">
          <ArrowLeft className="size-4" /> Назад к компании
        </button>
        {selected.image_url ? <img src={selected.image_url} alt="" className="max-h-[420px] w-full rounded-3xl border border-white/40 object-cover shadow-xl" /> : null}
        <article className="glass glass-sheen rounded-3xl p-5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="rounded-full bg-primary/10 px-3 py-1 font-semibold text-primary">НОВОСТИ ПЕРВОГОРНОГО</span>
            {dateLabel(selected.published_at || selected.created_at)}
          </div>
          <h2 className="mt-3 font-display text-2xl font-bold tracking-tight">{selected.title}</h2>
          {selected.author_name ? <p className="mt-2 text-xs text-muted-foreground">Автор: {selected.author_name}</p> : null}
          <p className="mt-5 whitespace-pre-wrap text-sm leading-7">{selected.description}</p>
        </article>
        <div className="glass flex items-center gap-3 rounded-2xl p-4 text-sm text-muted-foreground">
          <Sparkles className="size-5 shrink-0 text-primary" />
          Следите за обновлениями — новые материалы появляются здесь после публикации.
        </div>
      </section>
    )
  }

  const statCards = [
    { label: 'Всего штрафов', value: stats.fines, icon: Scale },
    { label: 'Всего кубков', value: stats.cups, icon: Trophy },
    { label: 'Всего процентов', value: stats.percent, icon: Percent },
    { label: 'Всего изумрудов', value: stats.emeralds, icon: Gem },
  ]

  return (
    <section className="space-y-5 pb-24">
      <div className="space-y-1 px-1">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Первогорный · корпоративный портал</p>
        <h2 className="font-display text-2xl font-bold tracking-tight">Главная компании</h2>
        <p className="text-sm text-muted-foreground">Новости, достижения и жизнь Первогорного.</p>
      </div>

      {error ? <div role="alert" className="rounded-2xl bg-destructive/10 p-3 text-sm text-destructive">{error}</div> : null}
      {loading ? <div className="glass rounded-3xl p-8 text-center text-sm text-muted-foreground"><Loader2 className="mx-auto mb-2 size-5 animate-spin" />Загружаем новости и статистику…</div> : null}

      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div><h3 className="text-lg font-bold">Главные новости</h3><p className="text-xs text-muted-foreground">Самое важное в компании</p></div>
          {news.length > 1 ? <span className="text-xs tabular-nums text-muted-foreground">{activeSlide + 1} / {news.length}</span> : null}
        </div>
        {news.length ? (
          <div className="relative">
            <div ref={slider} onScroll={(event) => {
              const node = event.currentTarget
              setActiveSlide(Math.max(0, Math.min(news.length - 1, Math.round(node.scrollLeft / Math.max(node.clientWidth, 1)))))
            }} className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth rounded-[28px]">
              {news.map((item) => (
                <article key={item.id} className="relative h-[340px] w-full shrink-0 snap-center overflow-hidden rounded-[28px] border border-white/40 bg-slate-900 shadow-xl shadow-slate-900/15">
                  {item.image_url ? <img src={item.image_url} alt="" className="absolute inset-0 size-full object-cover" /> : <div className="absolute inset-0 bg-gradient-to-br from-slate-700 via-slate-800 to-primary/50" />}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/5" />
                  <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4">
                    <span className="rounded-full border border-white/20 bg-black/25 px-3 py-1 text-[10px] font-bold tracking-wider text-white backdrop-blur-xl">{item.is_featured ? 'ГЛАВНОЕ СОБЫТИЕ' : 'НОВОСТИ КОМПАНИИ'}</span>
                    <Newspaper className="size-5 text-white/85" />
                  </div>
                  <div className="absolute inset-x-0 bottom-0 flex items-end gap-3 p-5">
                    <div className="min-w-0 flex-1 text-white">
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-white/70">{dateLabel(item.published_at)}</p>
                      <h4 className="line-clamp-2 font-display text-xl font-bold leading-tight">{item.title}</h4>
                      <p className="mt-2 line-clamp-1 text-xs text-white/80">{item.description}</p>
                    </div>
                    <button type="button" onClick={() => setSelected(item)} className="shrink-0 rounded-full border border-white/30 bg-white/15 px-4 py-2.5 text-xs font-semibold text-white shadow-lg backdrop-blur-xl transition hover:bg-white/25 active:scale-95">
                      Подробнее <ArrowRight className="ml-1 inline size-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
            {news.length > 1 ? <div className="mt-3 flex items-center justify-center gap-1.5">{news.map((item, index) => <button key={item.id} type="button" aria-label={`Новость ${index + 1}`} onClick={() => slider.current?.scrollTo({ left: (slider.current.clientWidth + 12) * index, behavior: 'smooth' })} className={`h-1.5 rounded-full transition-all ${activeSlide === index ? 'w-6 bg-primary' : 'w-1.5 bg-foreground/20'}`} />)}</div> : null}
          </div>
        ) : (
          <div className="glass glass-sheen flex min-h-52 flex-col items-center justify-center rounded-[28px] p-6 text-center">
            <Newspaper className="size-9 text-primary/70" />
            <h4 className="mt-3 font-semibold">Пока нет опубликованных новостей</h4>
            <p className="mt-1 max-w-xs text-sm text-muted-foreground">Когда руководство опубликует первую новость, она появится здесь.</p>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2 px-1"><Building2 className="size-5 text-primary" /><div><h3 className="text-lg font-bold">Показатели компании</h3><p className="text-xs text-muted-foreground">Общие данные без личного баланса босса</p></div></div>
        <div className="grid grid-cols-2 gap-3">
          {statCards.map((item) => <div key={item.label} className="glass glass-sheen rounded-3xl border border-white/45 p-4 shadow-lg shadow-slate-900/5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary"><item.icon className="size-4.5" /></span>
            <p className="mt-3 font-display text-2xl font-bold tabular-nums">{number(item.value)}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{item.label}</p>
          </div>)}
        </div>
        <div className="glass flex items-center justify-between rounded-2xl px-4 py-3">
          <span className="flex items-center gap-2 text-sm text-muted-foreground"><Users className="size-4" />Сотрудников в компании</span>
          <strong className="tabular-nums">{number(stats.employees)}</strong>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2 px-1"><Users className="size-5 text-primary" /><div><h3 className="text-lg font-bold">Новости от сотрудников</h3><p className="text-xs text-muted-foreground">Материалы, прошедшие проверку руководителя</p></div></div>
        {staffNews.length ? <div className="space-y-2">{staffNews.map((item) => <button type="button" key={item.id} onClick={() => setSelected(item)} className="glass glass-sheen flex w-full items-center gap-3 rounded-2xl p-3 text-left transition hover:bg-white/35">
          {item.image_url ? <img src={item.image_url} alt="" className="size-20 shrink-0 rounded-xl object-cover" /> : <span className="flex size-20 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Newspaper className="size-6" /></span>}
          <span className="min-w-0 flex-1"><span className="block line-clamp-2 font-semibold">{item.title}</span><span className="mt-1 block line-clamp-2 text-xs text-muted-foreground">{item.description}</span><span className="mt-1 block text-[10px] text-muted-foreground">{item.author_name} · {dateLabel(item.published_at)}</span></span>
          <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
        </button>)}</div> : <div className="glass rounded-2xl p-4 text-sm text-muted-foreground">Пока нет опубликованных материалов от сотрудников.</div>}
        {!canManage ? <button type="button" onClick={() => { setNotice(''); setComposerOpen(true) }} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:brightness-105 active:scale-[0.99]">
          <Plus className="size-4" /> Добавить новость
        </button> : null}
        {submissions.length ? <div className="glass rounded-2xl p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Мои заявки</p>
          <div className="space-y-2">{submissions.map((item) => <div key={item.id} className="flex items-start gap-2 text-sm">
            {item.status === 'pending' ? <Clock3 className="mt-0.5 size-4 text-amber-500" /> : <X className="mt-0.5 size-4 text-destructive" />}
            <div className="min-w-0 flex-1"><p className="font-medium">{item.title}</p><p className="text-xs text-muted-foreground">{item.status === 'pending' ? 'На рассмотрении' : 'Отклонена'}{item.rejection_reason ? ' · ' + item.rejection_reason : ''}</p></div>
          </div>)}</div>
        </div> : null}
      </div>

      {composerOpen ? <div className="fixed inset-0 z-[140] flex items-end justify-center bg-black/50 p-3 backdrop-blur-sm sm:items-center">
        <div role="dialog" aria-modal="true" aria-labelledby="company-news-form-title" className="glass-strong glass-sheen max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[28px] border border-white/40 p-5 shadow-2xl">
          <div className="flex items-center justify-between"><div><h3 id="company-news-form-title" className="text-xl font-bold">Новая новость</h3><p className="text-xs text-muted-foreground">Заявка будет отправлена руководителю</p></div><button type="button" onClick={() => setComposerOpen(false)} aria-label="Закрыть" className="rounded-full p-2"><X className="size-5" /></button></div>
          <div className="mt-4 space-y-4">
            <ImageField imageUrl={imageUrl} uploading={uploading} onFile={(file) => void chooseImage(file)} />
            <label className="block space-y-1.5"><span className="text-sm font-semibold">Название</span><input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="Название новости" className="h-12 w-full rounded-2xl border border-border bg-background/50 px-4 outline-none focus:border-primary" /></label>
            <label className="block space-y-1.5"><span className="text-sm font-semibold">Описание</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} rows={5} placeholder="Расскажите, что произошло…" className="w-full resize-y rounded-2xl border border-border bg-background/50 p-4 outline-none focus:border-primary" /></label>
            {notice ? <p role="status" className="text-sm text-muted-foreground">{notice}</p> : null}
            <button type="button" disabled={!title.trim() || !description.trim() || uploading || sending} onClick={() => void submitNews()} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary font-semibold text-primary-foreground disabled:opacity-50">
              {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Отправить на публикацию
            </button>
          </div>
        </div>
      </div> : null}
      {notice && !composerOpen ? <p role="status" className="rounded-xl bg-primary/10 p-3 text-sm text-primary">{notice}</p> : null}
    </section>
  )
}

export function CompanyNewsAdmin() {
  const [news, setNews] = useState<CompanyNews[]>([])
  const [pending, setPending] = useState<CompanyNews[]>([])
  const [allowed, setAllowed] = useState(false)
  const [checked, setChecked] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [featured, setFeatured] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  async function load() {
    try {
      const data = await requestJson('/api/company-news')
      setNews(data.news || [])
      setPending(data.pending || [])
      setAllowed(data.canManage === true)
    } catch (reason) { setNotice(reason instanceof Error ? reason.message : 'Не удалось загрузить новости') }
    finally { setChecked(true) }
  }
  useEffect(() => { void load() }, [])

  async function chooseImage(file: File | null) {
    if (!file) { setImageUrl(''); return }
    setUploading(true)
    try { setImageUrl(await uploadCompanyNewsImage(file)) }
    catch (reason) { setNotice(reason instanceof Error ? reason.message : 'Ошибка загрузки изображения') }
    finally { setUploading(false) }
  }

  async function publish() {
    if (!title.trim() || !description.trim() || uploading || busy) return
    setBusy(true); setNotice('')
    try {
      await requestJson('/api/company-news', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'create', title, description, imageUrl, featured }) })
      setTitle(''); setDescription(''); setImageUrl('')
      setNotice('Новость опубликована.')
      await load()
    } catch (reason) { setNotice(reason instanceof Error ? reason.message : 'Не удалось опубликовать') }
    finally { setBusy(false) }
  }

  async function review(id: string, decision: 'approve' | 'reject') {
    try {
      await requestJson('/api/company-news', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'review', id, decision }) })
      await load()
    } catch (reason) { setNotice(reason instanceof Error ? reason.message : 'Не удалось рассмотреть заявку') }
  }

  async function remove(id: string) {
    if (!window.confirm('Удалить эту новость?')) return
    try { await requestJson('/api/company-news?id=' + encodeURIComponent(id), { method: 'DELETE' }); await load() }
    catch (reason) { setNotice(reason instanceof Error ? reason.message : 'Не удалось удалить новость') }
  }

  if (!checked) return <div className="glass rounded-2xl p-4 text-sm text-muted-foreground">Проверяем права доступа…</div>
  if (!allowed) return null

  return <section className="glass glass-sheen space-y-4 rounded-3xl border border-white/50 p-4 shadow-xl shadow-slate-900/10">
    <div className="flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary"><ShieldCheck className="size-5" /></span><div><h3 className="font-bold">Новости компании</h3><p className="text-xs text-muted-foreground">Публикации и проверка материалов сотрудников</p></div></div>
    <CompanyTelegramModeratorAdmin />
    <div className="space-y-3 rounded-2xl border border-border/70 bg-background/25 p-3">
      <h4 className="font-semibold">Создать главную новость</h4>
      <ImageField imageUrl={imageUrl} uploading={uploading} onFile={(file) => void chooseImage(file)} />
      <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="Название новости" className="h-11 w-full rounded-xl border border-border bg-background/50 px-3 text-sm outline-none focus:border-primary" />
      <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} rows={4} placeholder="Полное описание новости" className="w-full rounded-xl border border-border bg-background/50 p-3 text-sm outline-none focus:border-primary" />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={featured} onChange={(event) => setFeatured(event.target.checked)} className="size-4 accent-primary" />Показывать как главную новость</label>
      <button type="button" disabled={!title.trim() || !description.trim() || uploading || busy} onClick={() => void publish()} className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Опубликовать новость
      </button>
    </div>
    {notice ? <p role="status" className="rounded-xl bg-primary/10 p-3 text-sm text-primary">{notice}</p> : null}
    <div className="space-y-2">
      <div className="flex items-center justify-between"><h4 className="font-semibold">Заявки сотрудников</h4><span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">{pending.length}</span></div>
      {pending.length ? pending.map((item) => <article key={item.id} className="rounded-2xl border border-border/70 bg-background/25 p-3">
        {item.image_url ? <img src={item.image_url} alt="" className="mb-3 max-h-48 w-full rounded-xl object-cover" /> : null}
        <p className="font-semibold">{item.title}</p><p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{item.description}</p>
        <p className="mt-2 text-xs text-muted-foreground">Автор: {item.author_name} · {dateLabel(item.created_at)}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => void review(item.id, 'approve')} className="flex h-10 items-center justify-center gap-1.5 rounded-full bg-emerald-600 text-xs font-bold text-white"><Check className="size-4" /> Опубликовать</button>
          <button type="button" onClick={() => void review(item.id, 'reject')} className="flex h-10 items-center justify-center gap-1.5 rounded-full bg-destructive/10 text-xs font-bold text-destructive"><X className="size-4" /> Отклонить</button>
        </div>
      </article>) : <p className="rounded-xl bg-background/30 p-3 text-sm text-muted-foreground">Новых заявок нет.</p>}
    </div>
    {news.length ? <div className="space-y-2"><h4 className="font-semibold">Опубликованные новости</h4>{news.map((item) => <div key={item.id} className="flex items-center gap-3 rounded-xl bg-background/25 p-2">
      {item.image_url ? <img src={item.image_url} alt="" className="size-12 rounded-lg object-cover" /> : <Newspaper className="size-6 text-muted-foreground" />}
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{item.title}</span>
      <button type="button" onClick={() => void remove(item.id)} aria-label="Удалить новость" className="rounded-full p-2 text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></button>
    </div>)}</div> : null}
  </section>
}
