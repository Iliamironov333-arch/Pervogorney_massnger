'use client'

import { useEffect, useState } from 'react'
import { Mic, MicOff, PhoneOff, Video, VideoOff, Volume2, VolumeX } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Chat } from '@/lib/pg/types'
import { Avatar } from '../ui'

export function CallOverlay({ chat, video, onEnd }: { chat: Chat; video: boolean; onEnd: () => void }) {
  const [muted, setMuted] = useState(false)
  const [camera, setCamera] = useState(video)
  const [speaker, setSpeaker] = useState(true)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onEnd()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onEnd])

  const controls = [
    { label: muted ? 'Включить микрофон' : 'Выключить микрофон', on: !muted, icon: muted ? MicOff : Mic, toggle: () => setMuted((v) => !v) },
    { label: camera ? 'Выключить камеру' : 'Включить камеру', on: camera, icon: camera ? Video : VideoOff, toggle: () => setCamera((v) => !v) },
    { label: speaker ? 'Выключить динамик' : 'Включить динамик', on: speaker, icon: speaker ? Volume2 : VolumeX, toggle: () => setSpeaker((v) => !v) },
  ]

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Звонок: ${chat.title}`}
      className="animate-in fade-in fixed inset-0 z-50 flex flex-col items-center justify-between bg-foreground/40 px-6 pt-[max(env(safe-area-inset-top),3rem)] pb-[max(env(safe-area-inset-bottom),2.5rem)] text-background backdrop-blur-2xl duration-300"
    >
      <div className="flex flex-col items-center gap-4 pt-10 text-center">
        <span className="relative">
          <span className="animate-ping absolute inset-0 rounded-full bg-primary/50" />
          <Avatar initials={chat.initials} tone={chat.tone} kind={chat.kind} size={128} />
        </span>
        <h2 className="font-display text-3xl font-bold text-balance">{chat.title}</h2>
        <p className="text-base opacity-80">{video ? 'Видеовызов…' : 'Вызов…'}</p>
        <p className="rounded-full bg-background/15 px-3 py-1 text-xs opacity-80">Соединение WebRTC подключается на этапе 6</p>
      </div>
      <div className="flex items-center gap-4">
        {controls.map(({ label, on, icon: Icon, toggle }) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            aria-pressed={on}
            onClick={toggle}
            className={cn(
              'flex size-16 items-center justify-center rounded-full border border-background/25 backdrop-blur-xl transition active:scale-95',
              on ? 'bg-background/20' : 'bg-background text-foreground',
            )}
          >
            <Icon className="size-6" />
          </button>
        ))}
        <button
          type="button"
          aria-label="Завершить звонок"
          onClick={onEnd}
          autoFocus
          className="flex size-16 items-center justify-center rounded-full bg-destructive text-background shadow-lg transition active:scale-95"
        >
          <PhoneOff className="size-6" />
        </button>
      </div>
    </div>
  )
}
