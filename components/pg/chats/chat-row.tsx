'use client'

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
}: {
  chat: Chat
  last?: Message
  active: boolean
  online?: boolean
  onOpen: () => void
}) {
  const mine = last?.authorId === ME_ID
  const author =
    chat.kind === 'group' && last && last.kind !== 'service'
      ? mine
        ? 'Вы'
        : people[last.authorId]?.name.split(' ')[0]
      : null

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={active ? 'true' : undefined}
      className={cn(
        'flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors duration-200',
        active ? 'bg-primary text-primary-foreground' : 'hover:bg-foreground/5',
      )}
    >
      <Avatar initials={chat.initials} tone={chat.tone} kind={chat.kind} online={online} size={52} src={chat.avatarUrl} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[15px] font-semibold">{chat.title}</span>
          {chat.verified ? (
            <BadgeCheck aria-label="Официальный" className={cn('size-4 shrink-0', active ? '' : 'text-primary')} />
          ) : null}
          {chat.muted ? <BellOff aria-label="Без звука" className="size-3.5 shrink-0 opacity-60" /> : null}
          <span className={cn('ml-auto flex shrink-0 items-center gap-1 text-xs', active ? 'opacity-80' : 'text-muted-foreground')}>
            {mine && last?.status ? <MessageStatusIcon status={last.status} inverted={active} /> : null}
            {last?.time}
          </span>
        </span>
        <span className="mt-0.5 flex items-center gap-2">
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
