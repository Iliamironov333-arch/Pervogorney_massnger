'use client'

import { useMemo, useState } from 'react'
import { Archive, ArrowLeft, Bell, BellOff, Check, Pin, Search, SquarePen, Trash2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { people } from '@/lib/pg/data'
import type { Chat } from '@/lib/pg/types'
import { useApp } from '../app-provider'
import { BrandMark, IconButton } from '../ui'
import { ChatRow } from './chat-row'
import { StoriesBar } from './stories-bar'
import { NewChatSheet } from './new-chat-sheet'

const folders: { id: string; label: string; match: (c: Chat) => boolean }[] = [
  { id: 'all', label: 'Все', match: () => true },
  { id: 'personal', label: 'Личные', match: (c) => c.kind === 'personal' || c.kind === 'saved' },
  { id: 'work', label: 'Рабочие', match: (c) => !!c.work },
  { id: 'groups', label: 'Группы', match: (c) => c.kind === 'group' },
  { id: 'channels', label: 'Каналы', match: (c) => c.kind === 'channel' },
  { id: 'unread', label: 'Непрочитанные', match: (c) => c.unread > 0 },
]

export function ChatList() {
  const { chats, messages, activeChatId, openChat, chatsLoading, updateChat, removeChat } = useApp()
  const [folder, setFolder] = useState('all')
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [showArchive, setShowArchive] = useState(false)
  const [newChatOpen, setNewChatOpen] = useState(false)
  const [actionChat, setActionChat] = useState<Chat | null>(null)
  const [deleteStep, setDeleteStep] = useState(0)
  const [actionError, setActionError] = useState('')

  const savePreference = async (patch: { pinned?: boolean; muted?: boolean; archived?: boolean; unread?: boolean }) => {
    if (!actionChat) return
    setActionError('')
    try {
      const response = await fetch(`/api/chats/${encodeURIComponent(actionChat.id)}/preferences`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось сохранить действие')
      updateChat(actionChat.id, {
        ...(typeof patch.pinned === 'boolean' ? { pinned: patch.pinned } : {}),
        ...(typeof patch.muted === 'boolean' ? { muted: patch.muted } : {}),
        ...(typeof patch.archived === 'boolean' ? { archived: patch.archived } : {}),
        ...(typeof patch.unread === 'boolean' ? { unread: patch.unread ? Math.max(1, actionChat.unread) : 0 } : {}),
      })
      setActionChat(null)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Не удалось сохранить действие')
    }
  }

  const confirmDelete = async () => {
    if (!actionChat) return
    setActionError('')
    try {
      const response = await fetch(`/api/chats/${encodeURIComponent(actionChat.id)}/preferences`, { method: 'DELETE' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось удалить чат')
      removeChat(actionChat.id)
      setActionChat(null)
      setDeleteStep(0)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Не удалось удалить чат')
    }
  }

  const archived = chats.filter((c) => c.archived)
  const archivedUnread = archived.reduce((n, c) => n + c.unread, 0)

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (q) {
      return chats.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          (messages[c.id] ?? []).some((m) => m.text.toLowerCase().includes(q)),
      )
    }
    const match = folders.find((f) => f.id === folder)?.match ?? (() => true)
    const base = chats.filter((c) => (showArchive ? c.archived : !c.archived) && match(c))
    return [...base.filter((c) => c.pinned), ...base.filter((c) => !c.pinned)]
  }, [chats, messages, folder, query, showArchive])

  const unreadIn = (id: string) => {
    const match = folders.find((f) => f.id === id)?.match ?? (() => true)
    return chats.filter((c) => !c.archived && match(c)).reduce((n, c) => n + c.unread, 0)
  }

  return (
    <div className="flex h-full flex-col">
      <header className="z-10 flex flex-col gap-3 px-3 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2">
        <div className="glass-strong glass-sheen flex h-14 items-center gap-1 rounded-full pr-1.5 pl-4">
          {searching ? (
            <>
              <Search aria-hidden className="size-5 shrink-0 text-muted-foreground" />
              <label className="sr-only" htmlFor="chat-search">
                Поиск по чатам и сообщениям
              </label>
              <input
                id="chat-search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Люди, чаты, сообщения"
                className="h-full min-w-0 flex-1 bg-transparent px-2 text-base outline-none placeholder:text-muted-foreground"
              />
              <IconButton
                label="Закрыть поиск"
                onClick={() => {
                  setSearching(false)
                  setQuery('')
                }}
              >
                <X className="size-5" />
              </IconButton>
            </>
          ) : showArchive ? (
            <>
              <IconButton label="Назад" onClick={() => setShowArchive(false)} className="-ml-2">
                <ArrowLeft className="size-5" />
              </IconButton>
              <h1 className="font-display flex-1 text-lg font-bold">Архив</h1>
            </>
          ) : (
            <>
              <h1 className="flex-1">
                <BrandMark className="md:hidden [&>span:last-child]:hidden" />
                <span className="font-display text-lg font-bold md:hidden">Чаты</span>
                <span className="font-display hidden text-lg font-bold md:inline">Чаты</span>
              </h1>
              <IconButton label="Поиск" onClick={() => setSearching(true)}>
                <Search className="size-5" />
              </IconButton>
              <IconButton
                label="Новая переписка"
                onClick={() => setNewChatOpen(true)}
                className="bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground hover:brightness-110"
              >
                <SquarePen className="size-4.5" />
              </IconButton>
            </>
          )}
        </div>

        {!searching && !showArchive ? <StoriesBar /> : null}

        {!searching && !showArchive ? (
          <div role="tablist" aria-label="Папки чатов" className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3">
            {folders.map((f) => {
              const active = folder === f.id
              const count = unreadIn(f.id)
              return (
                <button
                  key={f.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setFolder(f.id)}
                  className={cn(
                    'flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all duration-300',
                    active
                      ? 'bg-primary text-primary-foreground shadow-md shadow-primary/25'
                      : 'glass text-foreground/80 hover:text-foreground',
                  )}
                >
                  {f.label}
                  {count > 0 && f.id !== 'unread' ? (
                    <span
                      className={cn(
                        'rounded-full px-1.5 text-[11px] font-bold tabular-nums',
                        active ? 'bg-primary-foreground/25' : 'bg-foreground/10',
                      )}
                    >
                      {count}
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>
        ) : null}
      </header>

      <div className="no-scrollbar flex-1 overflow-y-auto px-3 pb-32 lg:pb-6">
        

        <div className="glass glass-sheen overflow-hidden rounded-3xl">
          {!searching && !showArchive && folder === 'all' && archived.length > 0 ? (
            <button
              type="button"
              onClick={() => setShowArchive(true)}
              className="flex w-full items-center gap-3 border-b border-border px-3 py-2.5 text-left transition hover:bg-foreground/5"
            >
              <span className="flex size-12 items-center justify-center rounded-full bg-foreground/10 text-muted-foreground">
                <Archive aria-hidden className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">Архив</span>
                <span className="block truncate text-sm text-muted-foreground">
                  {archived.map((c) => c.title).join(', ')}
                </span>
              </span>
              {archivedUnread > 0 ? <span className="text-xs font-bold">{archivedUnread}</span> : null}
            </button>
          ) : null}

          {visible.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-muted-foreground">
              {chatsLoading ? 'Загружаем ваши чаты…' : query ? 'Ничего не найдено' : 'Здесь пока нет переписок. Начните новый чат.'}
            </p>
          ) : (
            <ul>
              {visible.map((chat) => (
                <li key={chat.id}>
                  <ChatRow
                    chat={chat}
                    last={(messages[chat.id] ?? []).at(-1)}
                    active={chat.id === activeChatId}
                    online={chat.personId ? people[chat.personId]?.online : false}
                    onOpen={() => openChat(chat.id)}
                    onLongPress={() => { setActionError(''); setActionChat(chat) }}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {actionChat ? (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/35 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => { setActionChat(null); setDeleteStep(0) }}>
          <section
            role="dialog"
            aria-modal="true"
            aria-label={deleteStep ? 'Подтверждение удаления чата' : `Действия: ${actionChat.title}`}
            className="glass-strong glass-sheen w-full max-w-md rounded-t-[2rem] p-4 pb-[max(env(safe-area-inset-bottom),1rem)] shadow-2xl sm:rounded-[2rem]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-foreground/20 sm:hidden" />
            <div className="mb-3 flex items-center gap-3 px-1">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-display text-base font-bold">{deleteStep ? 'Удаление чата' : actionChat.title}</span>
                <span className="block text-xs text-muted-foreground">{deleteStep ? `Подтверждение ${deleteStep} из 3` : 'Управление перепиской'}</span>
              </span>
              <button type="button" aria-label="Закрыть" onClick={() => { setActionChat(null); setDeleteStep(0) }} className="flex size-9 items-center justify-center rounded-full bg-foreground/7"><X className="size-4" /></button>
            </div>
            {deleteStep === 0 ? (
              <div className="grid gap-1">
                <button type="button" onClick={() => void savePreference({ pinned: !actionChat.pinned })} className="flex min-h-12 items-center gap-3 rounded-2xl px-3 text-left text-sm font-medium hover:bg-foreground/6">
                  <Pin className="size-4.5" />{actionChat.pinned ? 'Открепить чат' : 'Закрепить вверху'}
                </button>
                <button type="button" onClick={() => void savePreference({ archived: !actionChat.archived })} className="flex min-h-12 items-center gap-3 rounded-2xl px-3 text-left text-sm font-medium hover:bg-foreground/6">
                  <Archive className="size-4.5" />{actionChat.archived ? 'Вернуть из архива' : 'Переместить в архив'}
                </button>
                <button type="button" onClick={() => void savePreference({ muted: !actionChat.muted })} className="flex min-h-12 items-center gap-3 rounded-2xl px-3 text-left text-sm font-medium hover:bg-foreground/6">
                  {actionChat.muted ? <Bell className="size-4.5" /> : <BellOff className="size-4.5" />}{actionChat.muted ? 'Включить уведомления' : 'Отключить уведомления'}
                </button>
                <button type="button" onClick={() => void savePreference({ unread: actionChat.unread === 0 })} className="flex min-h-12 items-center gap-3 rounded-2xl px-3 text-left text-sm font-medium hover:bg-foreground/6">
                  <Check className="size-4.5" />{actionChat.unread > 0 ? 'Отметить прочитанным' : 'Отметить непрочитанным'}
                </button>
                <div className="my-1 border-t border-border/70" />
                <button type="button" onClick={() => setDeleteStep(1)} className="flex min-h-12 items-center gap-3 rounded-2xl px-3 text-left text-sm font-semibold text-destructive hover:bg-destructive/8">
                  <Trash2 className="size-4.5" />Удалить чат…
                </button>
              </div>
            ) : (
              <div className="grid gap-3">
                <p className="rounded-2xl bg-foreground/5 p-4 text-sm leading-relaxed">
                  {deleteStep === 1
                    ? `Вы собираетесь удалить «${actionChat.title}» из своего списка чатов. Продолжить?`
                    : deleteStep === 2
                      ? 'После удаления переписка исчезнет из вашего списка. Для групп и каналов это означает выход из них; у остальных участников переписка останется.'
                      : 'Это последнее подтверждение. Вернуть чат в список автоматически не получится.'}
                </p>
                {actionError ? <p role="alert" className="text-sm text-destructive">{actionError}</p> : null}
                <div className="flex gap-2">
                  <button type="button" onClick={() => { setDeleteStep(0); setActionError('') }} className="h-11 flex-1 rounded-full bg-foreground/8 text-sm font-semibold">Отмена</button>
                  <button type="button" onClick={() => deleteStep < 3 ? setDeleteStep((step) => step + 1) : void confirmDelete()} className="h-11 flex-1 rounded-full bg-destructive text-sm font-semibold text-white">
                    {deleteStep < 3 ? 'Подтвердить и продолжить' : 'Да, удалить чат'}
                  </button>
                </div>
              </div>
            )}
            {actionError && deleteStep === 0 ? <p role="alert" className="mt-2 px-2 text-sm text-destructive">{actionError}</p> : null}
          </section>
        </div>
      ) : null}
      <NewChatSheet open={newChatOpen} onClose={() => setNewChatOpen(false)} />
    </div>
  )
}
