'use client'

import { Megaphone, Users } from 'lucide-react'
import { people } from '@/lib/pg/data'
import { useApp } from '../app-provider'
import { Sheet } from '../sheet'
import { Avatar } from '../ui'

export function NewChatSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { chats, openChat } = useApp()
  const contacts = Object.values(people).filter((p) => !['me', 'official', 'agent'].includes(p.id))

  return (
    <Sheet open={open} onClose={onClose} title="Новая переписка">
      <ul className="flex flex-col gap-1 pb-2">
        {[
          { icon: Users, label: 'Создать группу', hint: 'Участники, права, темы — этап 4' },
          { icon: Megaphone, label: 'Создать канал', hint: 'Публикации и подписчики — этап 4' },
        ].map(({ icon: Icon, label, hint }) => (
          <li key={label}>
            <button
              type="button"
              disabled
              className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left disabled:cursor-not-allowed"
            >
              <span className="flex size-11 items-center justify-center rounded-full bg-primary/12 text-primary">
                <Icon aria-hidden className="size-5" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-primary">{label}</span>
                <span className="block text-xs text-muted-foreground">{hint}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="px-3 pt-2 pb-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        Сотрудники
      </p>
      <ul className="flex flex-col">
        {contacts.map((p) => {
          const chat = chats.find((c) => c.personId === p.id)
          return (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  if (chat) openChat(chat.id)
                  onClose()
                }}
                className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition hover:bg-foreground/6"
              >
                <Avatar initials={p.initials} tone={p.tone} size={44} online={p.online} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{p.position}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}
