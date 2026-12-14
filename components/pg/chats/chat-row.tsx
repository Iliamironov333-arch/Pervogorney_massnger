'use client'

import { useRef } from 'react'
import { BadgeCheck, BellOff, Pin } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ME_ID, people } from '@/lib/pg/data'
import type { Chat, Message } from '@/lib/pg/types'
import { Avatar, Badge } from '../ui'
import { MessageStatusIcon } from './message-status'

export function previewText(m?: Message) {
  if (!m) return 'Нет сообщений'
  if (m.kind === 'voice') return 'Голосовое сообщение'
  if (m.kind === 'file') return m.file?.name ?? 'Файл'
  if (m.kind === 'poll') return `Опрос: ${m.poll?.question}`
  return m.text
}

export function ChatRow({
  chat,
  last,
  active,
  online,
  onOpen,
  onLongPress,
}: {
  chat: Chat
  last?: Message
  active: boolean
  online?: boolean
  onOpen: () => void
  onLongPress: (rect: DOMRect) => void
}) {
  const mine = last?.authorId === ME_ID
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const rowRef = useRef<HTMLButtonElement>(null)
  const didLongPress = useRef(false)
  const author =
    chat.kind === 'group' && last && last.kind !== 'service'
      ? mine
        ? 'Вы'
        : people[last.authorId]?.name.split(' ')[0]
      : null

  const clearHold = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current)
    holdTimer.current = null
  }

  return (
    <button
      ref={rowRef}
      type="button"
      onPointerDown={(event) => {
        if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return
        didLongPress.current = false
        clearHold()
        holdTimer.current = setTimeout(() => {
          didLongPress.current = true
          { const rect = rowRef.current?.getBoundingClientRect(); if (rect) onLongPress(rect) }
        }, 520)
      }}
      onPointerUp={clearHold}
      onPointerCancel={clearHold}
      onPointerLeave={clearHold}
      onContextMenu={(event) => {
        event.preventDefault()
        didLongPress.current = true
        clearHold()
        { const rect = rowRef.current?.getBoundingClientRect(); if (rect) onLongPress(rect) }
      }}
      onClick={(event) => {
        if (didLongPress.current) {
          event.preventDefault()
          event.stopPropagation()
          didLongPress.current = false
          return
        }
        onOpen()
      }}
      aria-current={active ? 'true' : undefined}
      className={cn(
        'flex min-h-[76px] w-full items-center gap-3 px-3 py-3 text-left transition-colors duration-200 touch-pan-y select-none [-webkit-touch-callout:none]',
        active ? 'bg-primary text-primary-foreground' : 'hover:bg-foreground/5 active:bg-foreground/8',
      )}
    >
      <Avatar initials={chat.initials} tone={chat.tone} kind={chat.kind} online={online} size={54} src={chat.avatarUrl} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[15px] font-semibold">{chat.title}</span>
          {chat.verified ? (
            <BadgeCheck aria-label="Официальный" className={cn('size-4 shrink-0', active ? '' : 'text-primary')} />
          ) : null}
          {chat.muted ? <BellOff aria-label="Без звука" className="size-3.5 shrink-0 opacity-60" /> : null}
          <span className={cn('ml-auto flex shrink-0 items-center gap-1 text-xs', active ? 'opacity-80' : 'text-muted-foreground')}>
            {mine && last?.status ? <MessageStatusIcon status={last.status} inverted={active} readAt={chat.peerLastReadAt} /> : null}
            {last?.time}
          </span>
        </span>
        <span className="mt-1 flex items-center gap-2">
          <span className={cn('line-clamp-1 flex-1 text-sm', active ? 'opacity-85' : 'text-muted-foreground')}>
            {chat.draft ? (
              <>
                <span className={cn('font-medium', active ? '' : 'text-destructive')}>Черновик: </span>
                {chat.draft}
              </>
            ) : (
              <>
                {author ? <span className={cn('font-medium', active ? '' : 'text-foreground/80')}>{author}: </span> : null}
                {previewText(last)}
              </>
            )}
          </span>
          {chat.unread > 0 ? (
            <Badge count={chat.unread} muted={chat.muted} />
          ) : chat.pinned ? (
            <Pin aria-label="Закреплён" className="size-3.5 shrink-0 rotate-45 opacity-50" />
          ) : null}
        </span>
      </span>
    </button>
  )
}
