'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { initialChats, initialMessages, ME_ID, people } from '@/lib/pg/data'
import { authClient } from '@/lib/auth/client'
import type {
  Chat,
  Message,
  MotionMode,
  TabId,
  ThemeId,
} from '@/lib/pg/types'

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
  openChat: (id: string | null) => void
  sendMessage: (chatId: string, text: string, replyToId?: string) => void
  deleteMessages: (chatId: string, ids: string[]) => void
  togglePin: (chatId: string, id: string) => void
  toggleReaction: (chatId: string, id: string, emoji: string) => void
  updateChat: (chatId: string, patch: Partial<Chat>) => void
  appearance: Appearance
  setAppearance: (patch: Partial<Appearance>) => void
  totalUnread: number
}

const AppContext = createContext<AppState | null>(null)

const nowTime = () =>
  new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })

export function AppProvider({ children }: { children: ReactNode }) {
  const { data: session } = authClient.useSession()
  const [tab, setTab] = useState<TabId>('chats')
  const [chats, setChats] = useState<Chat[]>(initialChats)
  const [messages, setMessages] = useState(initialMessages)
  const [activeChatId, setActiveChatId] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    if (!session?.user) {
      people.me.name = 'Профиль'
      people.me.initials = 'П'
      setChats((prev) => [...prev])
      return () => { alive = false }
    }
    if (session.user.name) {
      people.me.name = session.user.name
      people.me.initials = session.user.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
    }
    fetch('/api/profile').then((r) => r.ok ? r.json() : null).then((data) => {
      if (!alive || !data?.profile?.display_name) return
      const displayName = String(data.profile.display_name)
      people.me.name = displayName
      people.me.initials = displayName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
      setChats((prev) => [...prev])
    }).catch(() => undefined)
    return () => { alive = false }
  }, [session?.user?.id, session?.user?.name])
  const [appearance, setAppearanceState] = useState<Appearance>({
    theme: 'light',
    accent: null,
    motion: 'full',
    wallpaperDim: 10,
    wallpaperBlur: 0,
  })

  const setAppearance = useCallback(
    (patch: Partial<Appearance>) =>
      setAppearanceState((prev) => ({ ...prev, ...patch })),
    [],
  )

  const updateChat = useCallback((chatId: string, patch: Partial<Chat>) => {
    setChats((prev) => prev.map((c) => (c.id === chatId ? { ...c, ...patch } : c)))
  }, [])

  const openChat = useCallback(
    (id: string | null) => {
      setActiveChatId(id)
      if (id) updateChat(id, { unread: 0 })
    },
    [updateChat],
  )

  const patchMessage = useCallback(
    (chatId: string, id: string, fn: (m: Message) => Message) => {
      setMessages((prev) => ({
        ...prev,
        [chatId]: (prev[chatId] ?? []).map((m) => (m.id === id ? fn(m) : m)),
      }))
    },
    [],
  )

  const sendMessage = useCallback(
    (chatId: string, text: string, replyToId?: string) => {
      const id = `local-${Date.now()}`
      const message: Message = {
        id,
        authorId: ME_ID,
        text,
        time: nowTime(),
        status: 'sending',
        replyToId,
      }
      setMessages((prev) => ({ ...prev, [chatId]: [...(prev[chatId] ?? []), message] }))
      updateChat(chatId, { draft: undefined })
      const steps: Message['status'][] = ['sent', 'delivered', 'read']
      steps.forEach((status, i) => {
        setTimeout(() => patchMessage(chatId, id, (m) => ({ ...m, status })), 500 + i * 900)
      })
    },
    [patchMessage, updateChat],
  )

  const deleteMessages = useCallback((chatId: string, ids: string[]) => {
    setMessages((prev) => ({
      ...prev,
      [chatId]: (prev[chatId] ?? []).filter((m) => !ids.includes(m.id)),
    }))
  }, [])

  const togglePin = useCallback(
    (chatId: string, id: string) => patchMessage(chatId, id, (m) => ({ ...m, pinned: !m.pinned })),
    [patchMessage],
  )

  const toggleReaction = useCallback(
    (chatId: string, id: string, emoji: string) =>
      patchMessage(chatId, id, (m) => {
        const reactions = [...(m.reactions ?? [])]
        const idx = reactions.findIndex((r) => r.emoji === emoji)
        if (idx === -1) reactions.push({ emoji, count: 1, mine: true })
        else {
          const r = reactions[idx]
          const count = r.mine ? r.count - 1 : r.count + 1
          if (count <= 0) reactions.splice(idx, 1)
          else reactions[idx] = { ...r, count, mine: !r.mine }
        }
        return { ...m, reactions }
      }),
    [patchMessage],
  )

  useEffect(() => {
    const root = document.documentElement
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const systemDark = media.matches
      const { theme } = appearance
      const resolved =
        theme === 'auto' || theme === 'custom' ? (systemDark ? 'dark' : 'light') : theme
      root.dataset.theme = resolved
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

  const totalUnread = useMemo(
    () => chats.filter((c) => !c.archived && !c.muted).reduce((n, c) => n + c.unread, 0),
    [chats],
  )

  const value: AppState = {
    tab,
    setTab,
    chats,
    messages,
    activeChatId,
    openChat,
    sendMessage,
    deleteMessages,
    togglePin,
    toggleReaction,
    updateChat,
    appearance,
    setAppearance,
    totalUnread,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
