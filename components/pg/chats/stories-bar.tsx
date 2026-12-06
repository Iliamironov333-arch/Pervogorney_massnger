'use client'

import { useEffect, useState } from 'react'
import { Plus, X, ChevronLeft, ChevronRight } from 'lucide-react'
import { Avatar, IconButton } from '../ui'
import { authClient } from '@/lib/auth/client'

type StoryItem = {
  id: string
  userId: string
  authorName: string
  avatarUrl?: string | null
  text: string
  caption?: string | null
  createdAt: string
}

export function StoriesBar() {
  const { data: session } = authClient.useSession()
  const [stories, setStories] = useState<StoryItem[]>([])
  const [myName, setMyName] = useState(session?.user?.name || 'Моя история')
  const [myAvatar, setMyAvatar] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [text, setText] = useState('')
  const [caption, setCaption] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [active, setActive] = useState<number | null>(null)

  async function loadStories() {
    try {
      const response = await fetch('/api/stories', { cache: 'no-store' })
      const data = await response.json()
      if (response.ok) setStories(data.stories || [])
    } catch { /* история остаётся доступной для повторной загрузки */ }
  }

  async function loadProfile() {
    try {
      const response = await fetch('/api/profile', { cache: 'no-store' })
      const data = await response.json()
      if (response.ok && data.profile) {
        setMyName(data.profile.display_name || session?.user?.name || 'Моя история')
        setMyAvatar(data.profile.avatar_url || null)
      }
    } catch { /* профиль остаётся доступным из сессии */ }
  }

  useEffect(() => {
    void loadStories()
    void loadProfile()
    const timer = window.setInterval(() => void loadStories(), 5 * 60_000)
    return () => window.clearInterval(timer)
  }, [session?.user?.id])

  async function publish() {
    setBusy(true); setError('')
    try {
      const response = await fetch('/api/stories', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, caption }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось опубликовать историю')
      setCreateOpen(false); setText(''); setCaption('')
      await loadStories()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Ошибка публикации')
    } finally { setBusy(false) }
  }

  const currentUserId = session?.user?.id
  return (
    <>
      <div className="no-scrollbar -mx-3 flex gap-3 overflow-x-auto px-3 pt-1 pb-2" aria-label="Истории">
        <button type="button" onClick={() => setCreateOpen(true)} className="flex w-16 shrink-0 flex-col items-center gap-1.5 text-xs">
          <span className="relative">
            <Avatar initials={(myName || 'П').split(/\s+/).slice(0,2).map((part)=>part[0]).join('').toUpperCase()} tone="accent" size={60} ring="seen" src={myAvatar} />
            <span className="absolute right-0 bottom-0 flex size-5 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground"><Plus className="size-3" strokeWidth={3}/></span>
          </span>
          <span className="w-full truncate text-center font-medium">Создать историю</span>
        </button>
        {stories.filter((item) => item.userId !== currentUserId).map((item) => (
          <button key={item.id} type="button" onClick={() => setActive(stories.findIndex((story) => story.id === item.id))} className="flex w-16 shrink-0 flex-col items-center gap-1.5 text-xs">
            <Avatar initials={(item.authorName || 'С').split(/\s+/).slice(0,2).map((part)=>part[0]).join('').toUpperCase()} tone="accent" size={60} ring="unseen" src={item.avatarUrl}/>
            <span className="w-full truncate text-center">{item.authorName.split(' ')[0]}</span>
          </button>
        ))}
        {stories.some((item) => item.userId === currentUserId) ? (
          <button type="button" onClick={() => setActive(stories.findIndex((item) => item.userId === currentUserId))} className="flex w-16 shrink-0 flex-col items-center gap-1.5 text-xs">
            <Avatar initials={(myName || 'П').split(/\s+/).slice(0,2).map((part)=>part[0]).join('').toUpperCase()} tone="accent" size={60} ring="seen" src={myAvatar}/>
            <span className="w-full truncate text-center">Мои истории</span>
          </button>
        ) : null}
      </div>

      {createOpen ? <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Создать историю">
        <div className="glass-strong glass-sheen w-full max-w-md rounded-3xl p-5 shadow-2xl">
          <div className="flex items-center justify-between"><h2 className="text-xl font-bold">Создать историю</h2><IconButton label="Закрыть" onClick={() => setCreateOpen(false)}><X className="size-5"/></IconButton></div>
          <label className="mt-4 block text-sm font-medium">Текст истории<textarea value={text} onChange={(e)=>setText(e.target.value)} maxLength={500} rows={5} placeholder="Что хотите рассказать?" className="mt-2 w-full resize-none rounded-2xl border border-border bg-background/60 p-3 outline-none focus:border-primary"/></label>
          <div className="mt-1 text-right text-xs text-muted-foreground">{text.length}/500</div>
          <label className="mt-3 block text-sm font-medium">Подпись (необязательно)<input value={caption} onChange={(e)=>setCaption(e.target.value)} maxLength={80} placeholder="Короткая подпись" className="mt-2 h-11 w-full rounded-xl border border-border bg-background/60 px-3 outline-none focus:border-primary"/></label>
          {error ? <p role="alert" className="mt-3 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p> : null}
          <button type="button" disabled={busy || !text.trim()} onClick={()=>void publish()} className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground disabled:opacity-40">{busy?'Публикуем…':'Опубликовать историю'}</button>
        </div>
      </div> : null}

      {active !== null && stories[active] ? <StoryViewer story={stories[active]} onClose={()=>setActive(null)} onPrevious={()=>setActive((value)=>value!==null&&value>0?value-1:null)} onNext={()=>setActive((value)=>value!==null&&value<stories.length-1?value+1:null)}/> : null}
    </>
  )
}

function StoryViewer({ story, onClose, onPrevious, onNext }: { story: StoryItem; onClose: () => void; onPrevious: () => void; onNext: () => void }) {
  return <div className="fixed inset-0 z-[105] flex items-center justify-center bg-foreground/70 p-0 backdrop-blur-xl sm:p-5" role="dialog" aria-modal="true" aria-label="История">
    <div className="relative flex h-full w-full max-w-md flex-col justify-between overflow-hidden bg-gradient-to-br from-primary to-accent p-5 text-primary-foreground sm:h-[86dvh] sm:rounded-4xl">
      <div className="flex items-center gap-3 pt-[max(env(safe-area-inset-top),0.5rem)]">
        <Avatar initials={(story.authorName||'С').split(/\s+/).slice(0,2).map((part)=>part[0]).join('').toUpperCase()} tone="ink" size={40} src={story.avatarUrl}/>
        <div className="min-w-0 flex-1"><p className="font-semibold">{story.authorName}</p><p className="text-xs text-primary-foreground/70">{new Date(story.createdAt).toLocaleString('ru-RU')}</p></div>
        <IconButton label="Закрыть историю" onClick={onClose} className="text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"><X className="size-5"/></IconButton>
      </div>
      <div className="flex flex-1 items-center justify-center px-6 text-center"><div><p className="font-display text-3xl font-bold leading-tight">{story.text}</p>{story.caption?<p className="mt-4 inline-flex rounded-full bg-primary-foreground/20 px-4 py-2 text-sm">{story.caption}</p>:null}</div></div>
      <div className="flex items-center justify-between pb-[max(env(safe-area-inset-bottom),0.5rem)]"><button type="button" onClick={onPrevious} className="flex items-center gap-1 rounded-full bg-primary-foreground/15 px-4 py-2 text-sm"><ChevronLeft className="size-4"/>Назад</button><button type="button" onClick={onNext} className="flex items-center gap-1 rounded-full bg-primary-foreground/15 px-4 py-2 text-sm">Далее<ChevronRight className="size-4"/></button></div>
    </div>
  </div>
}
