'use client'

import { MessageCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useApp } from '../app-provider'
import { ChatList } from './chat-list'
import { Conversation } from './conversation'

export function ChatsView() {
  const { activeChatId, chats } = useApp()
  const activeChat = chats.find((c) => c.id === activeChatId) ?? null

  return (
    <div className="flex h-full">
      <section
        aria-label="Список чатов"
        className={cn(
          'h-full w-full lg:border-r lg:border-glass-border lg:w-96 lg:shrink-0',
          activeChat && 'hidden lg:block',
        )}
      >
        <ChatList />
      </section>
      <section
        aria-label="Переписка"
        className={cn('h-full min-w-0 flex-1', !activeChat && 'hidden lg:flex')}
      >
        {activeChat ? (
          <Conversation key={activeChat.id} chat={activeChat} />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-8">
            <div className="glass glass-sheen flex max-w-xs flex-col items-center gap-3 rounded-3xl px-8 py-10 text-center">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/12 text-primary">
                <MessageCircle aria-hidden className="size-7" />
              </span>
              <p className="font-display text-base font-semibold">Выберите переписку</p>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Личные сообщения, группы и каналы компании откроются здесь.
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
