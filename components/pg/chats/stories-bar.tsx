'use client'

import { useCallback, useEffect, useState } from 'react'
import { Plus, Send, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { people, stories as seedStories } from '@/lib/pg/data'
import { useApp } from '../app-provider'
import { Avatar, IconButton } from '../ui'

export function StoriesBar() {
  const [seen, setSeen] = useState<Set<string>>(
    () => new Set(seedStories.filter((s) => s.seen).map((s) => s.id)),
  )
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const [viewList, setViewList] = useState(seedStories)
  const me = people.me

  const ordered = [...seedStories].sort((a, b) => Number(seen.has(a.id)) - Number(seen.has(b.id)))
  const markSeen = useCallback(
    (id: string) => setSeen((prev) => (prev.has(id) ? prev : new Set(prev).add(id))),
    [],
  )
  const openStory = (id: string) => {
    setViewList(ordered)
    setOpenIndex(ordered.findIndex((o) => o.id === id))
  }

  return (
    <>
      <ul aria-label="Истории" className="no-scrollbar -mx-3 flex gap-3 overflow-x-auto px-3 pt-1 pb-3">
        <li className="shrink-0">
          <button
            type="button"
            disabled
            title="Публикация историй — этап 5"
            className="flex w-16 flex-col items-center gap-1.5 text-xs disabled:cursor-not-allowed"
          >
            <span className="relative">
              <Avatar initials={me.initials} tone={me.tone} size={60} ring="seen" />
              <span className="absolute right-0 bottom-0 flex size-5 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground">
                <Plus aria-hidden className="size-3" strokeWidth={3} />
              </span>
            </span>
            <span className="w-full truncate text-center text-muted-foreground">Моя история</span>
          </button>
        </li>
        {ordered.map((s) => {
          const p = people[s.personId]
          return (
            <li key={s.id} className="shrink-0">
              <button
                type="button"
                onClick={() => openStory(s.id)}
                className="flex w-16 flex-col items-center gap-1.5 text-xs"
              >
                <Avatar initials={p.initials} tone={p.tone} size={60} ring={seen.has(s.id) ? 'seen' : 'unseen'} />
                <span className={cn('w-full truncate text-center', seen.has(s.id) && 'text-muted-foreground')}>
                  {p.name.split(' ')[0]}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {openIndex !== null ? (
        <StoryViewer
          stories={viewList}
          index={openIndex}
          onSeen={markSeen}
          onChange={setOpenIndex}
        />
      ) : null}
    </>
  )
}

function StoryViewer({
  stories,
  index,
  onSeen,
  onChange,
}: {
  stories: typeof seedStories
  index: number
  onSeen: (id: string) => void
  onChange: (i: number | null) => void
}) {
  const { chats, sendMessage } = useApp()
  const [reply, setReply] = useState('')
  const [sent, setSent] = useState(false)
  const story = stories[index]
  const person = people[story.personId]

  const typing = reply.length > 0

  useEffect(() => {
    onSeen(story.id)
    setSent(false)
  }, [story.id, onSeen])

  useEffect(() => {
    if (typing) return
    const t = setTimeout(() => onChange(index + 1 < stories.length ? index + 1 : null), 5000)
    return () => clearTimeout(t)
  }, [index, typing, stories.length, onChange])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onChange(null)
      if (e.key === 'ArrowRight') onChange(index + 1 < stories.length ? index + 1 : null)
      if (e.key === 'ArrowLeft') onChange(Math.max(0, index - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, stories.length, onChange])

  const sendReply = () => {
    const chat = chats.find((c) => c.personId === story.personId)
    if (!chat || !reply.trim()) return
    sendMessage(chat.id, `Ответ на историю: ${reply.trim()}`)
    setReply('')
    setSent(true)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`История: ${person.name}`}
      className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-foreground/60 backdrop-blur-xl duration-300"
    >
      <div className="relative flex h-full w-full max-w-md flex-col overflow-hidden bg-gradient-to-br from-primary to-accent text-primary-foreground sm:h-[88dvh] sm:rounded-4xl">
        <div className="flex gap-1 px-3 pt-[max(env(safe-area-inset-top),0.75rem)]">
          {stories.map((s, i) => (
            <span key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-primary-foreground/30">
              {i < index ? <span className="block h-full bg-primary-foreground" /> : null}
              {i === index ? <span key={story.id} className="animate-story block h-full bg-primary-foreground" /> : null}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-3 px-4 pt-3">
          <Avatar initials={person.initials} tone="ink" size={36} />
          <span className="flex-1 text-sm font-semibold">{person.name}</span>
          <IconButton label="Закрыть историю" onClick={() => onChange(null)} className="text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground">
            <X className="size-5" />
          </IconButton>
        </div>
        <div className="relative flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
          <button type="button" aria-label="Предыдущая история" className="absolute inset-y-0 left-0 w-1/3" onClick={() => onChange(Math.max(0, index - 1))} />
          <button type="button" aria-label="Следующая история" className="absolute inset-y-0 right-0 w-1/3" onClick={() => onChange(index + 1 < stories.length ? index + 1 : null)} />
          <p className="font-display text-3xl leading-tight font-bold text-balance">{story.text}</p>
          {story.caption ? (
            <span className="rounded-full bg-primary-foreground/20 px-4 py-1.5 text-sm font-medium backdrop-blur">{story.caption}</span>
          ) : null}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            sendReply()
          }}
          className="flex items-center gap-2 px-4 pb-[max(env(safe-area-inset-bottom),1rem)]"
        >
          <label htmlFor="story-reply" className="sr-only">
            Ответить на историю
          </label>
          <input
            id="story-reply"
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder={sent ? 'Ответ отправлен' : 'Ответить…'}
            className="h-12 flex-1 rounded-full border border-primary-foreground/40 bg-primary-foreground/10 px-5 text-sm text-primary-foreground outline-none placeholder:text-primary-foreground/70"
          />
          <IconButton type="submit" label="Отправить ответ" className="size-12 bg-primary-foreground/20 text-primary-foreground hover:bg-primary-foreground/30 hover:text-primary-foreground">
            <Send className="size-5" />
          </IconButton>
        </form>
      </div>
    </div>
  )
}
