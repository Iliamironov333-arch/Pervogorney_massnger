'use client'

import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react'
import { initialChats, initialMessages, ME_ID, people } from '@/lib/pg/data'
import { authClient } from '@/lib/auth/client'
import type { Chat, Message, MessageAttachment, MotionMode, TabId, ThemeId } from '@/lib/pg/types'

interface Appearance {
  theme: ThemeId
  accent: string | null
  motion: MotionMode
  wallpaperDim: number
  wallpaperBlur: number
}

interface AppState {
  tab: TabId
  setTab: (tab: TabId) => void
  chats: Chat[]
  messages: Record<string, Message[]>
  activeChatId: string | null
  chatsLoading: boolean
  openChat: (id: string | null) => void
  loadMessages: (chatId: string, topicId?: string | null) => Promise<void>
  createChat: (userId: string) => Promise<void>
  sendMessage: (chatId: string, text: string, replyToId?: string, silent?: boolean, topicId?: string | null) => void
  sendAttachment: (chatId: string, attachment: MessageAttachment, replyToId?: string, caption?: string, topicId?: string | null, silent?: boolean) => void
  replaceAttachment: (chatId: string, messageId: string, attachment: MessageAttachment) => Promise<void>
  deleteMessages: (chatId: string, ids: string[], deleteForEveryone?: boolean) => Promise<void>
  editMessage: (chatId: string, messageId: string, text: string) => Promise<void>
  togglePin: (chatId: string, id: string) => void
  toggleReaction: (chatId: string, id: string, emoji: string) => Promise<void>
  updateChat: (chatId: string, patch: Partial<Chat>) => void
  removeChat: (chatId: string) => void
  appearance: Appearance
  setAppearance: (patch: Partial<Appearance>) => void
  totalUnread: number
}

const AppContext = createContext<AppState | null>(null)
const nowTime = () => new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase() || 'П'

export function AppProvider({ children }: { children: ReactNode }) {
  const { data: session } = authClient.useSession()
  const userId = session?.user?.id
  const [tab, setTab] = useState<TabId>('chats')
  const [chats, setChats] = useState<Chat[]>(initialChats)
  const [messages, setMessages] = useState<Record<string, Message[]>>(initialMessages)
  const [activeChatId, setActiveChatId] = useState<string | null>(null)
  const activeChatRef = useRef<string | null>(null)
  const activeTopicRef = useRef<string | null | undefined>(undefined)
  useEffect(() => { activeChatRef.current = activeChatId }, [activeChatId])
  const [chatsLoading, setChatsLoading] = useState(true)
  const [appearance, setAppearanceState] = useState<Appearance>({
    theme: 'light', accent: null, motion: 'full', wallpaperDim: 10, wallpaperBlur: 0,
  })
  const [appearanceReady, setAppearanceReady] = useState(false)

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem('pervogorny:appearance')
      if (raw) {
        const saved = JSON.parse(raw) as Partial<Appearance>
        setAppearanceState((prev) => ({ ...prev, ...saved }))
      }
    } catch (error) { console.warn('Appearance settings could not be restored', error) }
    finally { setAppearanceReady(true) }
  }, [])

  useEffect(() => {
    if (!appearanceReady) return
    try { window.localStorage.setItem('pervogorny:appearance', JSON.stringify(appearance)) }
    catch (error) { console.warn('Appearance settings could not be saved', error) }
  }, [appearance, appearanceReady])

  const setAppearance = useCallback((patch: Partial<Appearance>) => {
    setAppearanceState((prev) => ({ ...prev, ...patch }))
  }, [])

  const updateChat = useCallback((chatId: string, patch: Partial<Chat>) => {
    setChats((prev) => prev.map((chat) => chat.id === chatId ? { ...chat, ...patch } : chat))
  }, [])

  const removeChat = useCallback((chatId: string) => {
    setChats((prev) => prev.filter((chat) => chat.id !== chatId))
    setMessages((prev) => { const next = { ...prev }; delete next[chatId]; return next })
    setActiveChatId((current) => current === chatId ? null : current)
  }, [])

  const fetchMessages = useCallback(async (chatId: string, topicId?: string | null) => {
    const topicQuery = topicId === undefined ? '' : `&topicId=${encodeURIComponent(topicId ?? '')}`
    const response = await fetch(`/api/chats/${encodeURIComponent(chatId)}/messages?limit=100${topicQuery}`, { cache: 'no-store' })
    if (!response.ok) throw new Error('Не удалось загрузить сообщения')
    const data = await response.json() as { messages: (Message & { authorName?: string })[] }
    const normalized = data.messages.map((message) => {
      if (message.authorName && message.authorId !== userId) {
        people[message.authorId] = { id: message.authorId, name: message.authorName, initials: initials(message.authorName), tone: 'accent', position: 'Пользователь' }
      }
      return { ...message, authorId: message.authorId === userId ? ME_ID : message.authorId }
    })
    setMessages((prev) => ({ ...prev, [chatId]: normalized }))
  }, [userId])

  const refreshChats = useCallback(async () => {
    if (!userId) {
      setChats([])
      setMessages({})
      setChatsLoading(false)
      return
    }
    try {
      const response = await fetch('/api/chats', { cache: 'no-store' })
      if (!response.ok) throw new Error('Не удалось загрузить чаты')
      const data = await response.json() as { chats: Array<Record<string, any>> }
      const nextChats: Chat[] = data.chats.map((row) => {
        const title = String(row.title || 'Переписка')
        if (row.personId) {
          people[String(row.personId)] = { id: String(row.personId), name: title, initials: initials(title), tone: 'accent', position: 'Пользователь' }
        }
        return {
          id: String(row.id), kind: row.kind as Chat['kind'], title,
          initials: initials(title), tone: row.kind === 'agent' || row.kind === 'saved' ? 'primary' : 'accent',
          personId: row.personId ? String(row.personId) : undefined,
          peerLastSeenAt: row.peerLastSeenAt ? new Date(row.peerLastSeenAt).toISOString() : null,
          peerLastReadAt: row.peerLastReadAt ? new Date(row.peerLastReadAt).toISOString() : null,
          peerPresenceVisible: row.peerPresenceVisible === true,
          peerPresenceLabel: typeof row.peerPresenceLabel === 'string' ? row.peerPresenceLabel : null,
          pinned: !!row.pinned, muted: !!row.muted, archived: !!row.archived,
          unread: Number(row.unread || 0), members: Number(row.members || 0),
          description: row.description || undefined, avatarUrl: row.avatar_url || undefined, username: row.username || undefined,
        }
      })
      setChats(nextChats)
      setMessages((prev) => {
        const next = { ...prev }
        for (const row of data.chats) {
          if (String(row.id) === activeChatRef.current) continue
          const last = row.last_message as (Message | null)
          if (last) {
            const peerReadAt = row.peerLastReadAt ? new Date(row.peerLastReadAt).getTime() : 0
            const messageAt = last.createdAt ? new Date(last.createdAt).getTime() : Number.POSITIVE_INFINITY
            const read = last.authorId === userId && peerReadAt > 0 && peerReadAt >= messageAt
            next[String(row.id)] = [{ ...last, authorId: last.authorId === userId ? ME_ID : last.authorId, status: last.authorId === userId ? (read ? 'read' : 'delivered') : undefined }]
          }
          else if (!next[String(row.id)]) next[String(row.id)] = []
        }
        return next
      })
    } catch (error) {
      console.error('Chat refresh failed', error)
    } finally {
      setChatsLoading(false)
    }
  }, [userId])

  useEffect(() => {
    setChatsLoading(true)
    setActiveChatId(null)
    activeChatRef.current = null
    setMessages({})
    void refreshChats()
  }, [refreshChats])

  useEffect(() => {
    if (!userId) return
    const timer = window.setInterval(() => {
      void refreshChats()
      if (activeChatId) void fetchMessages(activeChatId, activeTopicRef.current).catch(() => undefined)
    }, 2500)
    return () => window.clearInterval(timer)
  }, [userId, activeChatId, refreshChats, fetchMessages])

  useEffect(() => {
    if (!userId) return
    const ping = () => {
      if (document.visibilityState !== 'visible') return
      void fetch('/api/presence', { method: 'POST', cache: 'no-store', keepalive: true }).catch(() => undefined)
    }
    ping()
    const timer = window.setInterval(ping, 30_000)
    document.addEventListener('visibilitychange', ping)
    window.addEventListener('focus', ping)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', ping)
      window.removeEventListener('focus', ping)
    }
  }, [userId])

  const openChat = useCallback((id: string | null) => {
    setActiveChatId(id)
    activeTopicRef.current = undefined
    if (!id) return
    updateChat(id, { unread: 0 })
    void fetchMessages(id).catch((error) => console.error(error))
  }, [fetchMessages, updateChat])

  const loadMessages = useCallback(async (chatId: string, topicId?: string | null) => {
    activeTopicRef.current = topicId
    await fetchMessages(chatId, topicId)
  }, [fetchMessages])

  const createChat = useCallback(async (peerId: string) => {
    const response = await fetch('/api/chats', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'personal', memberIds: [peerId] }),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Не удалось создать чат')
    await refreshChats()
    setActiveChatId(String(data.id))
    await fetchMessages(String(data.id)).catch(() => undefined)
  }, [fetchMessages, refreshChats])

  const sendMessage = useCallback((chatId: string, text: string, replyToId?: string, silent = false, topicId?: string | null) => {
    const tempId = `pending-${crypto.randomUUID()}`
    const optimistic: Message = { id: tempId, authorId: ME_ID, text, time: nowTime(), createdAt: new Date().toISOString(), status: 'sending', replyToId }
    setMessages((prev) => ({ ...prev, [chatId]: [...(prev[chatId] ?? []), optimistic] }))
    updateChat(chatId, { draft: undefined })
    void (async () => {
      try {
        const response = await fetch(`/api/chats/${encodeURIComponent(chatId)}/messages`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, replyToId, silent, topicId }),
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Не удалось отправить сообщение')
        const message = { ...data.message, authorId: ME_ID, status: 'sent' as const }
        setMessages((prev) => ({ ...prev, [chatId]: (prev[chatId] ?? []).map((item) => item.id === tempId ? message : item) }))
        void refreshChats()
      } catch (error) {
        console.error('Send message failed', error)
        setMessages((prev) => ({ ...prev, [chatId]: (prev[chatId] ?? []).map((item) => item.id === tempId ? { ...item, status: 'error' } : item) }))
      }
    })()
  }, [refreshChats, updateChat])

  const sendAttachment = useCallback((chatId: string, attachment: MessageAttachment, replyToId?: string, caption = '', topicId?: string | null, silent = false) => {
    const tempId = `pending-${crypto.randomUUID()}`
    const optimistic: Message = {
      id: tempId, authorId: ME_ID, text: caption, time: nowTime(), createdAt: new Date().toISOString(),
      kind: attachment.type, attachment, status: 'sending', replyToId,
    }
    setMessages((prev) => ({ ...prev, [chatId]: [...(prev[chatId] ?? []), optimistic] }))
    void (async () => {
      try {
        const response = await fetch(`/api/chats/${encodeURIComponent(chatId)}/messages`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: caption, replyToId, attachment, topicId, silent }),
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Не удалось сохранить вложение')
        const message = { ...data.message, authorId: ME_ID, status: 'sent' as const }
        setMessages((prev) => ({ ...prev, [chatId]: (prev[chatId] ?? []).map((item) => item.id === tempId ? message : item) }))
        void refreshChats()
      } catch (error) {
        console.error('Send attachment failed', error)
        setMessages((prev) => ({ ...prev, [chatId]: (prev[chatId] ?? []).map((item) => item.id === tempId ? { ...item, status: 'error' } : item) }))
      }
    })()
  }, [refreshChats])

  const replaceAttachment = useCallback(async (chatId: string, messageId: string, attachment: MessageAttachment) => {
    const response = await fetch(`/api/chats/${encodeURIComponent(chatId)}/messages`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messageId, attachment }),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Не удалось обновить вложение')
    const message = { ...data.message, authorId: ME_ID, status: 'sent' as const }
    setMessages((prev) => ({
      ...prev,
      [chatId]: (prev[chatId] ?? []).map((item) => item.id === messageId ? message : item),
    }))
    void refreshChats()
  }, [refreshChats])

  const editMessage = useCallback(async (chatId: string, messageId: string, text: string) => {
    const response = await fetch(`/api/chats/${encodeURIComponent(chatId)}/messages`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messageId, text }),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Не удалось изменить сообщение')
    const message = { ...data.message, authorId: ME_ID, status: 'sent' as const }
    setMessages((prev) => ({
      ...prev,
      [chatId]: (prev[chatId] ?? []).map((item) => item.id === messageId ? message : item),
    }))
    void refreshChats()
  }, [refreshChats])

  const deleteMessages = useCallback(async (chatId: string, ids: string[], deleteForEveryone = false) => {
    const response = await fetch(`/api/chats/${encodeURIComponent(chatId)}/messages`, {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids, deleteForEveryone }),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Не удалось удалить сообщения')
    setMessages((prev) => ({ ...prev, [chatId]: (prev[chatId] ?? []).filter((message) => !ids.includes(message.id)) }))
  }, [])

  const togglePin = useCallback(async (chatId: string, id: string) => {
    const current = messages[chatId]?.find((message) => message.id === id)
    const action = current?.pinned ? 'unpin' : 'pin'
    const response = await fetch(`/api/chats/${encodeURIComponent(chatId)}/features`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, messageId: id }),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Не удалось изменить закрепление')
    setMessages((prev) => ({ ...prev, [chatId]: (prev[chatId] ?? []).map((m) => m.id === id ? { ...m, pinned: action === 'pin' } : m) }))
  }, [messages])

  const toggleReaction = useCallback(async (chatId: string, id: string, emoji: string) => {
    const response = await fetch(`/api/chats/${encodeURIComponent(chatId)}/reactions`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messageId: id, emoji }),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Не удалось сохранить реакцию')
    setMessages((prev) => ({ ...prev, [chatId]: (prev[chatId] ?? []).map((message) => message.id === id ? { ...message, reactions: data.reactions } : message) }))
  }, [])

  useEffect(() => {
    const root = document.documentElement
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const systemDark = media.matches
      const { theme } = appearance
      root.dataset.theme = theme === 'auto' || theme === 'custom' ? (systemDark ? 'dark' : 'light') : theme
      root.dataset.motion = appearance.motion
      if (appearance.accent) {
        root.style.setProperty('--primary', appearance.accent)
        root.style.setProperty('--bubble-out', appearance.accent)
      } else {
        root.style.removeProperty('--primary')
        root.style.removeProperty('--bubble-out')
      }
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [appearance])

  const totalUnread = useMemo(() => chats.filter((chat) => !chat.archived && !chat.muted).reduce((sum, chat) => sum + chat.unread, 0), [chats])
  const value: AppState = {
    tab, setTab, chats, messages, activeChatId, chatsLoading, openChat, loadMessages, createChat,
    sendMessage, sendAttachment, replaceAttachment, deleteMessages, editMessage, togglePin, toggleReaction, updateChat, removeChat,
    appearance, setAppearance, totalUnread,
  }
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside AppProvider')
  return context
}
