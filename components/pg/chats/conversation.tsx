'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Archive,
  ArrowLeft,
  Bookmark,
  Images,
  Flag,
  BadgeCheck,
  Bell,
  BellOff,
  Copy,
  Search,
  MoreVertical,
  Phone,
  Pencil,
  Pin,
  Trash2,
  Users,
  UserRound,
  Video,
  Sparkles,
  X,
  ListPlus,
  Paintbrush,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { ME_ID, people } from '@/lib/pg/data'
import type { Chat, Message } from '@/lib/pg/types'
import { useApp } from '../app-provider'
import { Avatar, IconButton } from '../ui'
import { MessageBubble } from './message-bubble'
import { Composer } from './composer'
import { CallOverlay } from './call-overlay'
import { ProfileOverlay } from '../profile/profile-view'
import { GroupProfileOverlay } from './group-profile-overlay'
import { VoiceRoomOverlay } from './voice-room-overlay'
import { previewText } from './chat-row'
import { uploadCloudinaryAttachment } from '@/lib/pg/cloudinary-upload'
import { ChatPersonalizationPage } from './chat-personalization-page'

function formatPresenceTime(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'неизвестно'
  const time = date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
  const now = new Date()
  if (date.toDateString() === now.toDateString()) return `сегодня в ${time}`
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (date.toDateString() === yesterday.toDateString()) return `вчера в ${time}`
  return date.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function subtitle(chat: Chat) {
  if (chat.kind === 'personal' && chat.personId) {
    const lastSeenTime = chat.peerLastSeenAt ? new Date(chat.peerLastSeenAt).getTime() : 0
    const isOnline = !!lastSeenTime && Date.now() - lastSeenTime <= 2 * 60 * 1000
    const presence = chat.peerPresenceVisible === undefined
      ? (people[chat.personId]?.online ? 'в сети' : (people[chat.personId]?.lastSeen ?? 'был(а) недавно'))
      : chat.peerPresenceVisible
        ? isOnline ? 'в сети' : chat.peerLastSeenAt ? `был(а) ${formatPresenceTime(chat.peerLastSeenAt)}` : 'ещё не заходил(а)'
        : chat.peerPresenceLabel ?? 'был(а) недавно'
    return presence
  }
  if (chat.kind === 'group') return `${chat.members} участников`
  if (chat.kind === 'channel') return `${chat.subscribers?.toLocaleString('ru-RU')} подписчиков`
  if (chat.kind === 'agent') return 'Рабочий чат · ИИ пока не подключён'
  return 'Заметки, файлы и ссылки для себя'
}

export function Conversation({ chat }: { chat: Chat }) {
  const { chats, messages, openChat, loadMessages, sendMessage, sendAttachment, replaceAttachment, deleteMessages, editMessage, togglePin, toggleReaction, updateChat, appearance } = useApp()
  const list = useMemo(() => messages[chat.id] ?? [], [messages, chat.id])
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [replyTo, setReplyTo] = useState<Message | null>(null)
  const [editingMessage, setEditingMessage] = useState<Message | null>(null)
  const [topics, setTopics] = useState<Array<{id:string;title:string}>>([])
  const [topicId, setTopicId] = useState<string | null>(null)
  const [topicCreateOpen, setTopicCreateOpen] = useState(false)
  const [topicTitle, setTopicTitle] = useState('')
  const [chatMenu, setChatMenu] = useState(false)
  const [personalizationOpen, setPersonalizationOpen] = useState(false)
  const [chatWallpaper, setChatWallpaper] = useState<{ wallpaperUrl: string | null; wallpaperKey: string | null } | null>(null)
  const [globalWallpaperUrl, setGlobalWallpaperUrl] = useState<string | null>(null)
  const [hasPlus, setHasPlus] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchMatches, setSearchMatches] = useState<string[] | null>(null)
  const [forwardMessageId, setForwardMessageId] = useState<string | null>(null)
  const [pollOpen, setPollOpen] = useState(false)
  const [announcementOpen,setAnnouncementOpen]=useState(false)
  const [announcementText,setAnnouncementText]=useState('')
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [scheduleText, setScheduleText] = useState('')
  const [scheduleAt, setScheduleAt] = useState('')
  const [scheduleSilent, setScheduleSilent] = useState(false)
  const [scheduledItems, setScheduledItems] = useState<Array<{id:string;text:string;sendAt:string;silent:boolean;topicId?:string|null;topicTitle?:string|null}>>([])
  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [cancelScheduleBusy, setCancelScheduleBusy] = useState<string | null>(null)
  const [pollQuestion, setPollQuestion] = useState('')
  const [pollOptions, setPollOptions] = useState(['Да', 'Нет'])
  const [pollClosesAt, setPollClosesAt] = useState('')
  const [pollRewardCups, setPollRewardCups] = useState('')
  const [pollRewardPercent, setPollRewardPercent] = useState('')
  const [pollRewardEmeralds, setPollRewardEmeralds] = useState('')
  const [canConfigurePollRewards, setCanConfigurePollRewards] = useState(false)
  const [pollMultiple, setPollMultiple] = useState(false)
  const [pollQuiz, setPollQuiz] = useState(false)
  const [pollAnonymous, setPollAnonymous] = useState(true)
  const [pollCorrectIndex, setPollCorrectIndex] = useState(0)
  const [autoDeleteOpen, setAutoDeleteOpen] = useState(false)
  const [sharedOpen, setSharedOpen] = useState(false)
  const [sharedTab, setSharedTab] = useState<'media'|'links'|'saved'>('media')
  const [sharedItems, setSharedItems] = useState<any[]>([])
  const [savedItems, setSavedItems] = useState<any[]>([])
  const [sharedLoading, setSharedLoading] = useState(false)
  const [autoDeleteSeconds, setAutoDeleteSeconds] = useState(0)
  const [profileOpen, setProfileOpen] = useState(false)
  const [groupProfileOpen, setGroupProfileOpen] = useState(false)
  const [voiceRoomOpen,setVoiceRoomOpen]=useState(false)
  const [call, setCall] = useState<{ id: string; mode: 'audio' | 'video'; initiator: boolean } | null>(null)
  const [callError, setCallError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [deleteRequest, setDeleteRequest] = useState<{ ids: string[]; allowEveryone: boolean } | null>(null)
  const [deleteForEveryone, setDeleteForEveryone] = useState(true)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [reportOpen, setReportOpen] = useState(false)
  const [reportDescription, setReportDescription] = useState('')
  const [reportMessageIds, setReportMessageIds] = useState<string[]>([])
  const [reportBusy, setReportBusy] = useState(false)
  const [reportError, setReportError] = useState('')
  const endRef = useRef<HTMLDivElement>(null)
  const closeCall = useCallback(() => setCall(null), [])
  const refreshPlusWallpapers = useCallback(async () => {
    try {
      const accountRequest = fetch('/api/plus/settings', { cache: 'no-store' })
      const chatRequest = chat.kind === 'personal'
        ? fetch(`/api/chats/${encodeURIComponent(chat.id)}/personalization`, { cache: 'no-store' })
        : Promise.resolve(null)
      const [accountResponse, chatResponse] = await Promise.all([accountRequest, chatRequest])
      const accountData = accountResponse.ok ? await accountResponse.json() : null
      const chatData = chatResponse && chatResponse.ok ? await chatResponse.json() : null
      setChatWallpaper(chatData?.personalization ?? null)
      setGlobalWallpaperUrl(accountData?.settings?.globalWallpaperUrl ?? null)
      setHasPlus(accountData?.hasPlus === true)
    } catch { setChatWallpaper(null); setGlobalWallpaperUrl(null) }
  }, [chat.id, chat.kind])
  useEffect(() => { void refreshPlusWallpapers() }, [refreshPlusWallpapers])

  useEffect(() => {
    if (!pollOpen) return
    let alive = true
    fetch(`/api/chats/${encodeURIComponent(chat.id)}/features?action=permissions`, { cache: 'no-store' })
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => { if (alive) setCanConfigurePollRewards(data?.canConfigurePollRewards === true) })
      .catch(() => { if (alive) setCanConfigurePollRewards(false) })
    return () => { alive = false }
  }, [pollOpen, chat.id])

  const reuploadAttachment = useCallback(async (messageId: string, file: File) => {
    const attachment = await uploadCloudinaryAttachment(file)
    await replaceAttachment(chat.id, messageId, attachment)
    setToast('Вложение загружено снова')
  }, [chat.id, replaceAttachment])

  useEffect(() => {
    if (chat.kind !== 'personal' || call) return
    let alive = true
    const checkIncoming = async () => {
      try {
        const response = await fetch(`/api/calls?chatId=${encodeURIComponent(chat.id)}`, { cache: 'no-store' })
        if (!response.ok) return
        const data = await response.json()
        if (alive && data.call) setCall({ id: data.call.id, mode: data.call.mode, initiator: false })
      } catch { /* The next poll retries. */ }
    }
    void checkIncoming()
    const timer = window.setInterval(() => void checkIncoming(), 1600)
    return () => { alive = false; window.clearInterval(timer) }
  }, [chat.id, chat.kind, call])

  const startCall = async (mode: 'audio' | 'video') => {
    setCallError(null)
    try {
      const response = await fetch('/api/calls', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chatId: chat.id, mode }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось начать звонок')
      setCall({ id: data.call.id, mode, initiator: true })
    } catch (error) {
      setCallError(error instanceof Error ? error.message : 'Ошибка звонка')
    }
  }

  const byId = useMemo(() => Object.fromEntries(list.map((m) => [m.id, m])), [list])
  const pinned = list.filter((m) => m.pinned).at(-1)
  const visibleBase = list.filter((message) => (message.topicId ?? null) === topicId)
  const visible = searchQuery.trim().length >= 2
    ? searchMatches === null ? visibleBase.filter((message) => message.text.toLocaleLowerCase().includes(searchQuery.trim().toLocaleLowerCase())) : visibleBase.filter((message) => searchMatches.includes(message.id))
    : visibleBase
  const selectionMode = selected.length > 0
  const isChannel = chat.kind === 'channel'

  useEffect(() => {
    void loadMessages(chat.id, topicId).catch(() => undefined)
  }, [chat.id, topicId, loadMessages])

  useEffect(() => {
    if (chat.kind !== 'group' && chat.kind !== 'channel') { setTopics([]); setTopicId(null); return }
    setTopics([]); setTopicId(null)
    let alive = true
    fetch(`/api/chats/${encodeURIComponent(chat.id)}/features?action=topics`, { cache: 'no-store' })
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Не удалось загрузить темы'); return data.topics as Array<{id:string;title:string}> })
      .then((rows) => { if (alive) setTopics(rows) })
      .catch(() => { if (alive) setTopics([]) })
    return () => { alive = false }
  }, [chat.id, chat.kind])

  const createTopic = async () => {
    const title = topicTitle.trim()
    if (title.length < 2) return
    try {
      const response = await fetch(`/api/chats/${encodeURIComponent(chat.id)}/features`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'topic', title }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось создать тему')
      const created = data.topic as {id?:string;title:string}
      if (created.id) { setTopics((prev) => prev.some((item) => item.id === created.id) ? prev : [...prev, { id: created.id!, title: created.title }]); setTopicId(created.id) }
      setTopicTitle(''); setTopicCreateOpen(false); setToast('Тема создана')
    } catch (error) { setToast(error instanceof Error ? error.message : 'Не удалось создать тему') }
  }

  useEffect(() => {
    if (searchQuery.trim().length < 2) { setSearchMatches(null); return }
    let alive = true
    const timer = window.setTimeout(() => {
      fetch(`/api/chats/${encodeURIComponent(chat.id)}/features?action=search&q=${encodeURIComponent(searchQuery.trim())}&topicId=${encodeURIComponent(topicId ?? '')}`, { cache: 'no-store' })
        .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Поиск недоступен'); return data.messages as Array<{id:string}> })
        .then((rows) => { if (alive) setSearchMatches(rows.map((row) => row.id)) })
        .catch(() => { if (alive) setSearchMatches([]) })
    }, 220)
    return () => { alive = false; clearTimeout(timer) }
  }, [chat.id, searchQuery, topicId])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [list.length, topicId])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 1800)
    return () => clearTimeout(t)
  }, [toast])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (menuFor) setMenuFor(null)
      else if (chatMenu) setChatMenu(false)
      else if (selectionMode) setSelected([])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuFor, chatMenu, selectionMode])

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setToast('Скопировано')
    } catch {
      setToast('Не удалось скопировать')
    }
  }

  const toggleSelect = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  const requestMessageDelete = (ids: string[]) => {
    const allowEveryone = ids.length > 0 && ids.every((id) => byId[id]?.authorId === ME_ID)
    setDeleteForEveryone(allowEveryone)
    setDeleteError('')
    setDeleteRequest({ ids, allowEveryone })
  }

  const confirmMessageDelete = async () => {
    if (!deleteRequest) return
    setDeleteBusy(true)
    setDeleteError('')
    try {
      await deleteMessages(chat.id, deleteRequest.ids, deleteRequest.allowEveryone && deleteForEveryone)
      setSelected((prev) => prev.filter((id) => !deleteRequest.ids.includes(id)))
      setDeleteRequest(null)
      setMenuFor(null)
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Не удалось удалить сообщение')
    } finally {
      setDeleteBusy(false)
    }
  }

  const submitComplaint = async () => {
    if (!chat.personId || reportDescription.trim().length < 10) return
    setReportBusy(true)
    setReportError('')
    try {
      const response = await fetch('/api/error-reports', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportType: 'complaint', title: 'Жалоба на пользователя', description: reportDescription,
          chatId: chat.id, reportedUserId: chat.personId, messageIds: reportMessageIds,
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось отправить жалобу')
      setReportOpen(false)
      setReportDescription('')
      setReportMessageIds([])
      setToast('Жалоба отправлена владельцу компании')
    } catch (error) {
      setReportError(error instanceof Error ? error.message : 'Не удалось отправить жалобу')
    } finally {
      setReportBusy(false)
    }
  }

  const loadScheduled = useCallback(async () => {
    setScheduleLoading(true)
    try {
      const response = await fetch(`/api/chats/${encodeURIComponent(chat.id)}/features?action=scheduled`, { cache: 'no-store' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось загрузить отложенные сообщения')
      setScheduledItems(data.scheduled || [])
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Не удалось загрузить отложенные сообщения')
    } finally {
      setScheduleLoading(false)
    }
  }, [chat.id])

  useEffect(() => {
    if (scheduleOpen) void loadScheduled()
  }, [scheduleOpen, loadScheduled])

  const cancelScheduled = async (id: string) => {
    setCancelScheduleBusy(id)
    try {
      const response = await fetch(`/api/chats/${encodeURIComponent(chat.id)}/features`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancelSchedule', scheduledId: id }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось отменить отправку')
      setScheduledItems((items) => items.filter((item) => item.id !== id))
      setToast('Отложенная отправка отменена')
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Не удалось отменить отправку')
    } finally {
      setCancelScheduleBusy(null)
    }
  }

  const createScheduled = async () => {
    try {
      const response = await fetch(`/api/chats/${encodeURIComponent(chat.id)}/features`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({action:'schedule',text:scheduleText,sendAt:new Date(scheduleAt).toISOString(),silent:scheduleSilent,topicId}) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось запланировать отправку')
      setScheduleOpen(false); setScheduleText(''); setScheduleAt(''); setToast('Сообщение добавлено в отложенные')
    } catch (error) { setToast(error instanceof Error ? error.message : 'Не удалось запланировать отправку') }
  }

  const createAnnouncement = async () => {
    try {
      const response=await fetch(`/api/chats/${encodeURIComponent(chat.id)}/features`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'announcement',text:announcementText,topicId})})
      const data=await response.json()
      if(!response.ok)throw new Error(data.error||'Не удалось опубликовать объявление')
      setAnnouncementOpen(false);setAnnouncementText('');setToast('Объявление опубликовано');openChat(chat.id)
    } catch(error) {setToast(error instanceof Error?error.message:'Не удалось опубликовать объявление')}
  }

  const createPoll = async () => {
    const options = pollOptions.map((value) => value.trim()).filter(Boolean)
    try {
      const response = await fetch(`/api/chats/${encodeURIComponent(chat.id)}/features`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        action: 'poll', question: pollQuestion, options, multipleAnswers: pollMultiple && !pollQuiz, isQuiz: pollQuiz,
        anonymous: pollAnonymous, correctOptionIndex: pollQuiz ? pollCorrectIndex : null,
        closesAt: pollClosesAt || null,
        reward: pollQuiz && canConfigurePollRewards ? { cups: Number(pollRewardCups) || 0, percent: Number(pollRewardPercent) || 0, emeralds: Number(pollRewardEmeralds) || 0 } : null,
        topicId
      }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось создать опрос')
      setPollOpen(false); setPollQuestion(''); setPollOptions(['Да','Нет']); setPollMultiple(false); setPollQuiz(false); setPollAnonymous(true); setPollCorrectIndex(0); setPollClosesAt(''); setPollRewardCups(''); setPollRewardPercent(''); setPollRewardEmeralds(''); setToast('Опрос опубликован'); openChat(chat.id)
    } catch (error) { setToast(error instanceof Error ? error.message : 'Не удалось создать опрос') }
  }

  const votePoll = async (pollId: string, optionId: string) => {
    try {
      const response = await fetch(`/api/chats/${encodeURIComponent(chat.id)}/features`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'vote', pollId, optionId }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось записать голос')
      openChat(chat.id)
    } catch (error) { setToast(error instanceof Error ? error.message : 'Не удалось проголосовать') }
  }

  const loadShared = async (tab: 'media'|'links'|'saved') => {
    setSharedTab(tab); setSharedOpen(true); setSharedLoading(true)
    try {
      const action=tab==='saved'?'saved':'shared'
      const response=await fetch(`/api/chats/${encodeURIComponent(chat.id)}/features?action=${action}`,{cache:'no-store'})
      const data=await response.json()
      if(!response.ok)throw new Error(data.error||'Не удалось загрузить материалы')
      if(tab==='saved')setSavedItems(data.messages||[])
      else setSharedItems(data.items||[])
    } catch(error) { setToast(error instanceof Error?error.message:'Не удалось загрузить материалы') }
    finally { setSharedLoading(false) }
  }

  const setAutoDelete = async (seconds: number) => {
    try {
      const response = await fetch(`/api/chats/${encodeURIComponent(chat.id)}/features`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'autoDelete', seconds }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось изменить таймер')
      setAutoDeleteSeconds(seconds); setAutoDeleteOpen(false); setToast(seconds ? 'Таймер автоудаления включён' : 'Автоудаление выключено')
    } catch (error) { setToast(error instanceof Error ? error.message : 'Не удалось изменить таймер') }
  }

  const saveChatPreference = async (patch: { pinned?: boolean; muted?: boolean; archived?: boolean }) => {
    try {
      const response = await fetch(`/api/chats/${encodeURIComponent(chat.id)}/preferences`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось сохранить')
      updateChat(chat.id, patch)
      if (patch.archived) openChat(null)
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Не удалось сохранить действие')
    }
  }

  return (
    <div className="relative flex h-full w-full flex-col">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: `color-mix(in oklch, var(--background) ${appearance.wallpaperDim}%, transparent)`,
          backdropFilter: appearance.wallpaperBlur ? `blur(${appearance.wallpaperBlur}px)` : undefined,
        }}
      />

      <header className="relative z-20 px-3 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2">
        {selectionMode ? (
          <div className="glass-strong glass-sheen flex h-14 items-center gap-1 rounded-full px-1.5">
            <IconButton label="Отменить выделение" onClick={() => setSelected([])}>
              <X className="size-5" />
            </IconButton>
            <span className="font-display flex-1 font-semibold">Выбрано: {selected.length}</span>
            <IconButton
              label="Скопировать выбранные"
              onClick={() => {
                copy(selected.map((id) => byId[id]?.text).filter(Boolean).join('\n'))
                setSelected([])
              }}
            >
              <Copy className="size-5" />
            </IconButton>
            <IconButton
              label="Удалить выбранные"
              className="text-destructive hover:text-destructive"
              onClick={() => {
                requestMessageDelete(selected)
              }}
            >
              <Trash2 className="size-5" />
            </IconButton>
          </div>
        ) : (
          <div className="glass-strong glass-sheen flex h-14 items-center gap-1 rounded-full pr-1.5 pl-1.5">
            <IconButton label="К списку чатов" onClick={() => openChat(null)} className="lg:hidden">
              <ArrowLeft className="size-5" />
            </IconButton>
            {chat.kind === 'personal' && chat.personId ? (
              <button type="button" onClick={() => setProfileOpen(true)} aria-label={`Открыть профиль: ${chat.title}`} className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl px-1 py-1 text-left transition hover:bg-foreground/5 active:scale-[0.99]">
                <Avatar initials={chat.initials} tone={chat.tone} kind={chat.kind} size={40} src={chat.avatarUrl} online={people[chat.personId]?.online} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1 truncate text-[15px] font-semibold">
                    <span className="truncate">{chat.title}</span>
                    {chat.verified ? <BadgeCheck aria-label="Официальный" className="size-4 shrink-0 text-primary" /> : null}
                  </span>
                  <span className={cn('block truncate text-xs', people[chat.personId]?.online ? 'text-primary' : 'text-muted-foreground')}>{subtitle(chat)}</span>
                </span>
              </button>
            ) : (
              <>
                <Avatar initials={chat.initials} tone={chat.tone} kind={chat.kind} size={40} src={chat.avatarUrl} online={chat.personId ? people[chat.personId]?.online : false} className="ml-1" />
                <div className="min-w-0 flex-1 px-2">
                  <h2 className="flex items-center gap-1 truncate text-[15px] font-semibold"><span className="truncate">{chat.title}</span>{chat.verified ? <BadgeCheck aria-label="Официальный" className="size-4 shrink-0 text-primary" /> : null}</h2>
                  <p className={cn('truncate text-xs', chat.personId && people[chat.personId]?.online ? 'text-primary' : 'text-muted-foreground')}>{subtitle(chat)}</p>
                </div>
                {(chat.kind === 'group' || chat.kind === 'channel') ? <IconButton label="Профиль группы" onClick={() => setGroupProfileOpen(true)}><Users className="size-5" /></IconButton> : null}
              </>
            )}
            <IconButton label="Поиск в переписке" onClick={() => { setSearchOpen((value) => !value); setSearchQuery('') }}>
              <Search className="size-5" />
            </IconButton>
            {chat.kind === 'personal' ? (
              <>
                <IconButton label="Аудиозвонок" onClick={() => void startCall('audio')}>
                  <Phone className="size-5" />
                </IconButton>
                <IconButton label="Видеозвонок" onClick={() => void startCall('video')} className="hidden sm:inline-flex">
                  <Video className="size-5" />
                </IconButton>
              </>
            ) : chat.kind === 'group' ? (
              <IconButton label="Голосовая комната" onClick={() => setVoiceRoomOpen(true)}>
                <Video className="size-5" />
              </IconButton>
            ) : null}
            <div className="relative">
              <IconButton label="Действия с чатом" aria-expanded={chatMenu} aria-haspopup="menu" onClick={() => setChatMenu((v) => !v)}>
                <MoreVertical className="size-5" />
              </IconButton>
              {chatMenu ? (
                <>
                  <button type="button" tabIndex={-1} aria-label="Закрыть меню" className="fixed inset-0 z-10 cursor-default" onClick={() => setChatMenu(false)} />
                  <div role="menu" className="glass-strong animate-in fade-in zoom-in-95 absolute top-12 right-0 z-20 flex w-56 flex-col overflow-hidden rounded-3xl py-1 duration-200">
                    {[
                      ...(chat.kind === 'group' || chat.kind === 'channel' ? [{ icon: Flag, label: 'Новое объявление', run: () => setAnnouncementOpen(true) }] : []),
                      { icon: Images, label: 'Общие материалы и избранное', run: () => void loadShared('media') },
                      { icon: Trash2, label: 'Автоудаление сообщений', run: () => {
                        void fetch(`/api/chats/${encodeURIComponent(chat.id)}/features?action=settings`, { cache: 'no-store' }).then((response) => response.json()).then((data) => setAutoDeleteSeconds(Number(data.settings?.autoDeleteSeconds || 0))).catch(() => undefined)
                        setAutoDeleteOpen(true)
                      } },
                      ...(chat.kind === 'personal' ? [{ icon: UserRound, label: 'Открыть профиль', run: () => setProfileOpen(true) }, { icon: Paintbrush, label: 'Персональное оформление', run: () => setPersonalizationOpen(true) }] : [{ icon: Users, label: 'Профиль группы', run: () => setGroupProfileOpen(true) }]),
                      { icon: Pin, label: chat.pinned ? 'Открепить чат' : 'Закрепить чат', run: () => void saveChatPreference({ pinned: !chat.pinned }) },
                      { icon: chat.muted ? Bell : BellOff, label: chat.muted ? 'Включить звук' : 'Без звука', run: () => void saveChatPreference({ muted: !chat.muted }) },
                      {
                        icon: Archive,
                        label: chat.archived ? 'Вернуть из архива' : 'В архив',
                        run: () => {
                          void saveChatPreference({ archived: !chat.archived })
                        },
                      },
                      { icon: Trash2, label: 'Очистить историю', run: () => { if (list.length) { setDeleteForEveryone(false); setDeleteError(''); setDeleteRequest({ ids: list.map((message) => message.id), allowEveryone: false }) } } },
                      ...(chat.kind === 'personal' ? [{ icon: Flag, label: 'Пожаловаться', run: () => { setReportOpen(true); setChatMenu(false) } }] : []),
                    ].map(({ icon: Icon, label, run }) => (
                      <button
                        key={label}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          run()
                          setChatMenu(false)
                        }}
                        className="flex items-center gap-3 px-4 py-2.5 text-left text-sm font-medium transition hover:bg-foreground/6"
                      >
                        <Icon aria-hidden className="size-4.5" />
                        {label}
                      </button>
                    ))}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        )}

        {searchOpen ? (
        <div className="relative z-10 mx-3 mt-2 flex items-center gap-2 rounded-2xl border border-border bg-background/90 p-2 shadow-lg">
          <Search className="ml-2 size-4 text-muted-foreground" />
          <input autoFocus value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Найти сообщение в этой переписке" className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none" />
          <button type="button" onClick={() => { setSearchOpen(false); setSearchQuery(''); setSearchMatches(null) }} className="rounded-full p-2 hover:bg-foreground/8"><X className="size-4" /></button>
        </div>
      ) : null}
      {pinned && !selectionMode ? (
          <button
            type="button"
            onClick={() => document.getElementById(`msg-${pinned.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
            className="glass mt-2 flex w-full items-center gap-3 rounded-2xl px-4 py-2 text-left"
          >
            <span className="h-8 w-[3px] rounded-full bg-primary" />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-primary">Закреплённое сообщение</span>
              <span className="block truncate text-sm">{previewText(pinned)}</span>
            </span>
            <Pin aria-hidden className="size-4 rotate-45 text-muted-foreground" />
          </button>
        ) : null}

        {(chat.kind === 'group' || chat.kind === 'channel') ? (
          <div role="tablist" aria-label="Темы группы" className="no-scrollbar mt-2 flex items-center gap-2 overflow-x-auto">
            <button type="button" role="tab" aria-selected={topicId === null} onClick={() => setTopicId(null)} className={cn('shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition', topicId === null ? 'bg-primary text-primary-foreground' : 'glass text-foreground/80')}>Общие</button>
            {topics.map((item) => <button key={item.id} type="button" role="tab" aria-selected={topicId === item.id} onClick={() => setTopicId(item.id)} className={cn('shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition', topicId === item.id ? 'bg-primary text-primary-foreground' : 'glass text-foreground/80')}># {item.title}</button>)}
            <button type="button" onClick={() => setTopicCreateOpen(true)} aria-label="Создать тему" className="glass flex size-8 shrink-0 items-center justify-center rounded-full text-primary transition hover:bg-primary/10">+</button>
          </div>
        ) : null}
      </header>

      {menuFor ? (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Закрыть меню сообщения"
          className="fixed inset-0 z-[90] cursor-default bg-foreground/10 backdrop-blur-[2px]"
          onClick={() => setMenuFor(null)}
        />
      ) : null}

      <div className="no-scrollbar relative flex-1 overflow-y-auto px-3 py-2 sm:px-6" style={(() => {
        const rawPreset = chatWallpaper?.wallpaperKey
        const preset = rawPreset === 'day' ? 'light' : rawPreset === 'night' ? 'dark' : rawPreset
        const rootTheme = typeof document !== 'undefined' ? document.documentElement.dataset.theme : undefined
        const effectiveTheme = appearance.theme === 'auto' ? (rootTheme === 'dark' ? 'dark' : 'light') : appearance.theme
        const resolvedPreset = preset === 'auto' ? effectiveTheme : preset === 'brand' ? 'light' : preset
        const themeWallpapers: Record<string, string> = {
          light: '/images/wall-day.png',
          dark: '/images/wall-night.png',
          winter: '/images/wall-winter.png',
          newyear: '/images/wall-newyear.png',
        }
        if (chatWallpaper?.wallpaperUrl) return { backgroundImage: 'linear-gradient(rgba(0,0,0,.10), rgba(0,0,0,.10)), url("' + chatWallpaper.wallpaperUrl + '")', backgroundSize: 'cover', backgroundPosition: 'center' }
        if (preset && themeWallpapers[resolvedPreset]) return { backgroundImage: 'linear-gradient(rgba(0,0,0,.10), rgba(0,0,0,.10)), url("' + themeWallpapers[resolvedPreset] + '")', backgroundSize: 'cover', backgroundPosition: 'center' }
        return globalWallpaperUrl ? { backgroundImage: 'linear-gradient(rgba(0,0,0,.10), rgba(0,0,0,.10)), url("' + globalWallpaperUrl + '")', backgroundSize: 'cover', backgroundPosition: 'center' } : undefined
      })()}>
        <div className="mx-auto flex max-w-3xl flex-col gap-1.5">
          {chat.kind === 'agent' ? (
            <div className="glass mx-auto my-2 flex max-w-sm items-start gap-3 rounded-3xl px-4 py-3 text-sm leading-relaxed">
              <Sparkles aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
              <p>Это рабочий чат Agent. Здесь можно сохранять переписку и сообщения. ИИ пока не подключён.</p>
            </div>
          ) : null}

          {visible.length === 0 ? (
            <p className="glass mx-auto my-10 rounded-full px-4 py-2 text-sm text-muted-foreground">
              {topicId ? `В теме «${topics.find((item) => item.id === topicId)?.title ?? '…'}» пока нет сообщений` : 'Сообщений пока нет'}
            </p>
          ) : null}

          {visible.map((m, i) => {
            const prev = visible[i - 1]
            const mine = m.authorId === ME_ID
            const messageDate = m.createdAt ? new Date(m.createdAt) : null
            const previousDate = prev?.createdAt ? new Date(prev.createdAt) : null
            const dateKey = messageDate ? `${messageDate.getFullYear()}-${messageDate.getMonth()}-${messageDate.getDate()}` : ''
            const previousDateKey = previousDate ? `${previousDate.getFullYear()}-${previousDate.getMonth()}-${previousDate.getDate()}` : ''
            const showDate = !!messageDate && dateKey !== previousDateKey
            const today = new Date()
            const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
            const label = messageDate && dateKey === `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`
              ? 'Сегодня'
              : messageDate && dateKey === `${yesterday.getFullYear()}-${yesterday.getMonth()}-${yesterday.getDate()}`
                ? 'Вчера'
                : messageDate?.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: messageDate.getFullYear() === today.getFullYear() ? undefined : 'numeric' })
            return (
              <div key={m.id}>
                {showDate ? <div className="flex justify-center py-2"><span className="glass rounded-full px-3 py-1 text-xs font-semibold">{label}</span></div> : null}
                <div id={`msg-${m.id}`} className={cn(prev && prev.authorId !== m.authorId && 'mt-2')}>
                <MessageBubble
                  message={m}
                  mine={mine}
                  chatId={chat.id}
                  hasPlus={hasPlus}
                  onReupload={(file) => reuploadAttachment(m.id, file)}
                  channel={isChannel}
                  showAuthor={chat.kind === 'group' && !mine && prev?.authorId !== m.authorId}
                  replyTo={m.replyToId ? byId[m.replyToId] : undefined}
                  selected={selected.includes(m.id)}
                  selectionMode={selectionMode}
                  menuOpen={menuFor === m.id}
                  readAt={mine && chat.kind === 'personal' && m.createdAt && chat.peerLastReadAt && new Date(chat.peerLastReadAt).getTime() >= new Date(m.createdAt).getTime() ? chat.peerLastReadAt : null}
                  actions={{
                    onToggleMenu: () => setMenuFor((cur) => (cur === m.id ? null : m.id)),
                    onSelect: () => {
                      toggleSelect(m.id)
                      setMenuFor(null)
                    },
                    onReply: () => {
                      setReplyTo(m)
                      setMenuFor(null)
                    },
                    onCopy: () => {
                      copy(m.text)
                      setMenuFor(null)
                    },
                    onEdit: () => {
                      setEditingMessage(m)
                      setReplyTo(null)
                      setMenuFor(null)
                    },
                    onPin: () => {
                      void togglePin(chat.id, m.id).catch((error) => setToast(error instanceof Error ? error.message : 'Не удалось закрепить'))
                      setMenuFor(null)
                    },
                    onSave: () => {
                      void fetch(`/api/chats/${encodeURIComponent(chat.id)}/features`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'save', messageId: m.id }) })
                        .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Не удалось сохранить'); setToast('Сохранено в избранное') })
                        .catch((error) => setToast(error instanceof Error ? error.message : 'Не удалось сохранить'))
                      setMenuFor(null)
                    },
                    onForward: () => {
                      setForwardMessageId(m.id)
                      setMenuFor(null)
                    },
                    onDelete: () => {
                      requestMessageDelete([m.id])
                      setMenuFor(null)
                    },
                    onReact: (emoji) => {
                      void toggleReaction(chat.id, m.id, emoji).catch((error) => setToast(error instanceof Error ? error.message : 'Не удалось поставить реакцию'))
                      setMenuFor(null)
                    },
                    onVote: (pollId, optionId) => { void votePoll(pollId, optionId) },
                  }}
                />
                </div>
              </div>
            )
          })}
          <div ref={endRef} className="h-2" />
        </div>
      </div>

      <div className="relative z-10 mx-auto w-full max-w-3xl px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:px-6">
        {isChannel ? (
          <button
            type="button"
            onClick={() => updateChat(chat.id, { muted: !chat.muted })}
            className="glass-strong glass-sheen flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold text-primary"
          >
            {chat.muted ? <Bell aria-hidden className="size-4.5" /> : <BellOff aria-hidden className="size-4.5" />}
            {chat.muted ? 'Включить уведомления' : 'Выключить уведомления'}
          </button>
        ) : (
          <>
            {editingMessage ? (
              <div className="glass mb-2 flex items-center gap-3 rounded-2xl px-3 py-2">
                <Pencil aria-hidden className="size-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-primary">Редактирование сообщения</p>
                  <p className="truncate text-sm text-muted-foreground">{editingMessage.text}</p>
                </div>
                <IconButton label="Отменить редактирование" onClick={() => setEditingMessage(null)} className="size-8">
                  <X className="size-4" />
                </IconButton>
              </div>
            ) : null}
            <Composer
              key={`${chat.id}:${editingMessage?.id ?? 'new'}`}
              initialDraft={editingMessage?.text ?? chat.draft ?? ''}
              replyTo={replyTo}
              onCancelReply={() => setReplyTo(null)}
              onDraft={(draft) => { if (!editingMessage) updateChat(chat.id, { draft: draft || undefined }) }}
              onSend={(text) => {
                if (editingMessage) {
                  void editMessage(chat.id, editingMessage.id, text)
                    .then(() => { setEditingMessage(null); setToast('Сообщение изменено') })
                    .catch((error) => setToast(error instanceof Error ? error.message : 'Не удалось изменить сообщение'))
                } else {
                  sendMessage(chat.id, text, replyTo?.id, false, topicId)
                  setReplyTo(null)
                }
              }}
              onSendAttachment={(attachment, caption, silent = false) => {
                sendAttachment(chat.id, attachment, replyTo?.id, caption, topicId, silent)
                setReplyTo(null)
              }}
              onSendSilent={(text, attachment) => {
                if (attachment) sendAttachment(chat.id, attachment, replyTo?.id, text, topicId, true)
                else sendMessage(chat.id, text, replyTo?.id, true, topicId)
                setReplyTo(null)
              }}
              onSchedule={(draft) => { setScheduleText(draft); setScheduleAt(''); setScheduleOpen(true) }}
              onPoll={() => setPollOpen(true)}
            />
          </>
        )}
      </div>

      {callError ? <div role="alert" className="glass-strong animate-in fade-in absolute bottom-24 left-1/2 z-40 -translate-x-1/2 rounded-full px-4 py-2 text-sm text-destructive">{callError}</div> : null}

      {toast ? (
        <div role="status" className="absolute bottom-24 left-1/2 z-40 -translate-x-1/2 animate-in fade-in slide-in-from-bottom-2 rounded-full border border-primary/30 bg-background px-4 py-2 text-sm font-semibold text-foreground shadow-xl">
          {toast}
        </div>
      ) : null}

      {deleteRequest ? (
        <div className="pg-backdrop-enter fixed inset-0 z-[130] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm" onClick={() => !deleteBusy && setDeleteRequest(null)}>
          <section role="dialog" aria-modal="true" aria-label="Подтверждение удаления сообщения" className="pg-dialog-enter glass-strong glass-sheen w-full max-w-md rounded-3xl p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <h2 className="font-display text-lg font-bold">Удалить сообщение?</h2>
            <p className="mt-2 text-sm text-muted-foreground">Выбранных сообщений: {deleteRequest.ids.length}. Это действие нельзя отменить.</p>
            {deleteRequest.allowEveryone ? (
              <label className="mt-4 flex items-start gap-3 rounded-2xl bg-foreground/5 p-3 text-sm">
                <input type="checkbox" checked={deleteForEveryone} onChange={(event) => setDeleteForEveryone(event.target.checked)} className="mt-0.5 size-4 accent-primary" />
                <span><b className="block">Удалить также для собеседника</b><span className="text-xs text-muted-foreground">Сообщение исчезнет у всех участников переписки.</span></span>
              </label>
            ) : (
              <p className="mt-4 rounded-2xl bg-foreground/5 p-3 text-sm">Это сообщение будет удалено только из твоей истории. У отправителя оно останется.</p>
            )}
            {deleteError ? <p role="alert" className="mt-3 text-sm text-destructive">{deleteError}</p> : null}
            <div className="mt-5 flex gap-2"><button type="button" disabled={deleteBusy} onClick={() => setDeleteRequest(null)} className="h-11 flex-1 rounded-full bg-foreground/8 text-sm font-semibold">Отмена</button><button type="button" disabled={deleteBusy} onClick={() => void confirmMessageDelete()} className="h-11 flex-1 rounded-full bg-destructive text-sm font-semibold text-white disabled:opacity-50">{deleteBusy ? 'Удаляем…' : 'Удалить'}</button></div>
          </section>
        </div>
      ) : null}
      {reportOpen && chat.personId ? (
        <div className="pg-backdrop-enter fixed inset-0 z-[125] flex items-end justify-center bg-black/40 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => !reportBusy && setReportOpen(false)}>
          <section role="dialog" aria-modal="true" aria-label="Пожаловаться на пользователя" className="pg-dialog-enter glass-strong glass-sheen max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] shadow-2xl sm:rounded-3xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between"><div><h2 className="font-display text-lg font-bold">Пожаловаться</h2><p className="text-xs text-muted-foreground">Жалоба на {chat.title}</p></div><button type="button" aria-label="Закрыть" onClick={() => setReportOpen(false)} className="rounded-full p-2 hover:bg-foreground/8"><X className="size-4" /></button></div>
            <label className="mt-4 block text-sm font-semibold">Опиши ситуацию<textarea value={reportDescription} onChange={(event) => setReportDescription(event.target.value)} rows={4} maxLength={4000} placeholder="Что произошло? Почему ты считаешь, что это нарушение?" className="mt-2 w-full resize-y rounded-2xl border border-border bg-background/60 p-3 text-sm outline-none focus:border-primary" /></label>
            <div className="mt-4"><p className="text-sm font-semibold">Выбери сообщения для жалобы</p><p className="mt-1 text-xs text-muted-foreground">Отметь сообщения собеседника, которые помогут разобраться. Можно не выбирать.</p>
              <div className="mt-2 max-h-52 space-y-1 overflow-y-auto rounded-2xl border border-border/70 p-2">
                {list.filter((message) => message.authorId !== ME_ID && message.kind !== 'service').slice(-30).reverse().map((message) => (
                  <label key={message.id} className="flex cursor-pointer items-start gap-2 rounded-xl p-2 text-xs transition hover:bg-foreground/5">
                    <input type="checkbox" checked={reportMessageIds.includes(message.id)} onChange={(event) => setReportMessageIds((prev) => event.target.checked ? [...prev, message.id] : prev.filter((id) => id !== message.id))} className="mt-0.5 accent-primary" />
                    <span className="min-w-0 flex-1"><span className="block text-[10px] text-muted-foreground">{message.time}</span><span className="line-clamp-2">{message.text || message.attachment?.name || 'Вложение'}</span></span>
                  </label>
                ))}
              </div>
            </div>
            {reportError ? <p role="alert" className="mt-3 text-sm text-destructive">{reportError}</p> : null}
            <button type="button" disabled={reportBusy || reportDescription.trim().length < 10} onClick={() => void submitComplaint()} className="mt-4 h-12 w-full rounded-full bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-45">{reportBusy ? 'Отправляем…' : 'Отправить жалобу владельцу'}</button>
          </section>
        </div>
      ) : null}
      {topicCreateOpen ? (
        <div className="pg-backdrop-enter fixed inset-0 z-[136] flex items-end justify-center bg-black/40 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => setTopicCreateOpen(false)}>
          <section role="dialog" aria-modal="true" aria-label="Создать тему" className="pg-dialog-enter glass-strong glass-sheen w-full max-w-md rounded-t-3xl p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] shadow-2xl sm:rounded-3xl" onClick={(event) => event.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between"><h2 className="font-display text-lg font-bold">Новая тема</h2><button type="button" onClick={() => setTopicCreateOpen(false)} className="rounded-full p-2 hover:bg-foreground/8"><X className="size-4" /></button></div>
            <label className="block text-sm font-semibold">Название темы<input autoFocus value={topicTitle} onChange={(event) => setTopicTitle(event.target.value)} maxLength={60} placeholder="Например, Объявления" className="mt-2 h-11 w-full rounded-xl border border-border bg-background/60 px-3 text-sm outline-none focus:border-primary" /></label>
            <p className="mt-2 text-xs text-muted-foreground">У каждой темы будет отдельная лента сообщений.</p>
            <button type="button" disabled={topicTitle.trim().length < 2} onClick={() => void createTopic()} className="mt-4 h-11 w-full rounded-full bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-45">Создать тему</button>
          </section>
        </div>
      ) : null}
      {scheduleOpen ? (
        <div className="pg-backdrop-enter fixed inset-0 z-[136] flex items-end justify-center bg-black/40 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => setScheduleOpen(false)}>
          <section role="dialog" aria-modal="true" aria-label="Отложенная отправка" className="pg-dialog-enter glass-strong glass-sheen w-full max-w-md rounded-t-3xl p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] shadow-2xl sm:rounded-3xl" onClick={(event)=>event.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between"><h2 className="font-display text-lg font-bold">Отложенная отправка</h2><button type="button" onClick={()=>setScheduleOpen(false)} className="rounded-full p-2 hover:bg-foreground/8"><X className="size-4"/></button></div>
            <label className="block text-sm font-semibold">Текст сообщения<textarea value={scheduleText} onChange={e=>setScheduleText(e.target.value)} maxLength={4000} rows={4} placeholder="Что отправить позже?" className="mt-2 w-full rounded-xl border border-border bg-background/60 p-3 text-sm"/></label>
            <label className="mt-3 block text-sm font-semibold">Дата и время<input type="datetime-local" value={scheduleAt} onChange={e=>setScheduleAt(e.target.value)} className="mt-2 h-11 w-full rounded-xl border border-border bg-background/60 px-3 text-sm"/></label>
            <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={scheduleSilent} onChange={e=>setScheduleSilent(e.target.checked)} className="size-4 accent-primary"/>Отправить без звука</label>
            <button type="button" disabled={!scheduleText.trim()||!scheduleAt} onClick={()=>void createScheduled()} className="mt-4 h-11 w-full rounded-full bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-45">Запланировать</button>
            <div className="mt-5 border-t border-border/70 pt-4">
              <div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-semibold">Запланированные сообщения</h3><span className="text-xs text-muted-foreground">{scheduledItems.length}</span></div>
              {scheduleLoading ? <p className="py-4 text-center text-xs text-muted-foreground">Загружаем…</p> : scheduledItems.length ? (
                <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
                  {scheduledItems.map((item) => (
                    <div key={item.id} className="flex items-start gap-3 rounded-xl bg-foreground/5 p-3">
                      <div className="min-w-0 flex-1">
                        <p className="whitespace-pre-wrap break-words text-sm">{item.text}</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">{new Date(item.sendAt).toLocaleString('ru-RU')}{item.topicTitle ? ` · #${item.topicTitle}` : ''}{item.silent ? ' · без звука' : ''}</p>
                      </div>
                      <button type="button" disabled={cancelScheduleBusy === item.id} onClick={() => void cancelScheduled(item.id)} className="shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50">{cancelScheduleBusy === item.id ? '…' : 'Отменить'}</button>
                    </div>
                  ))}
                </div>
              ) : <p className="py-3 text-center text-xs text-muted-foreground">Нет запланированных сообщений.</p>}
            </div>
          </section>
        </div>
      ) : null}
      {announcementOpen ? (
        <div className="pg-backdrop-enter fixed inset-0 z-[136] flex items-end justify-center bg-black/40 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={()=>setAnnouncementOpen(false)}>
          <section role="dialog" aria-modal="true" aria-label="Новое объявление" className="pg-dialog-enter glass-strong glass-sheen w-full max-w-md rounded-t-3xl p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] shadow-2xl sm:rounded-3xl" onClick={e=>e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between"><h2 className="font-display text-lg font-bold">Новое объявление</h2><button type="button" onClick={()=>setAnnouncementOpen(false)} className="rounded-full p-2 hover:bg-foreground/8"><X className="size-4"/></button></div>
            <p className="mb-3 text-sm text-muted-foreground">Объявление будет отмечено отдельно в ленте переписки. Доступно владельцу, администраторам и сотрудникам с соответствующим разрешением.</p>
            <textarea value={announcementText} onChange={e=>setAnnouncementText(e.target.value)} maxLength={4000} rows={5} placeholder="Текст объявления…" className="w-full rounded-xl border border-border bg-background/60 p-3 text-sm"/>
            <button type="button" disabled={announcementText.trim().length<2} onClick={()=>void createAnnouncement()} className="mt-4 h-11 w-full rounded-full bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-45">Опубликовать объявление</button>
          </section>
        </div>
      ) : null}
      {pollOpen ? (
        <div className="pg-backdrop-enter fixed inset-0 z-[136] flex items-end justify-center bg-black/45 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => setPollOpen(false)}>
          <section role="dialog" aria-modal="true" aria-label="Создать опрос" className="pg-dialog-enter glass-strong glass-sheen max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] shadow-2xl sm:rounded-3xl" onClick={(event) => event.stopPropagation()}>
            <div className="mb-5 flex items-center justify-between"><div><h2 className="font-display text-xl font-bold">Создать опрос</h2><p className="mt-1 text-xs text-muted-foreground">Настройте вопрос и варианты ответа</p></div><button type="button" onClick={() => setPollOpen(false)} className="rounded-full p-2 hover:bg-foreground/8"><X className="size-4" /></button></div>
            <label className="block text-sm font-semibold">Вопрос<input value={pollQuestion} onChange={(event) => setPollQuestion(event.target.value)} maxLength={300} placeholder="О чём спросим?" className="mt-2 h-12 w-full rounded-2xl border border-border bg-background/65 px-4 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15" /></label>
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between"><span className="text-sm font-semibold">Варианты ответа</span><span className="text-xs text-muted-foreground">{pollOptions.length}/10</span></div>
              <div className="space-y-2">
                {pollOptions.map((option, index) => (
                  <div key={index} className="flex items-center gap-2 rounded-2xl border border-border/80 bg-background/45 p-2">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{index+1}</span>
                    <input value={option} onChange={(event) => setPollOptions((current) => current.map((value, i) => i === index ? event.target.value : value))} maxLength={100} placeholder={`Вариант ${index+1}`} className="h-9 min-w-0 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground" />
                    {pollOptions.length > 2 ? <button type="button" aria-label={`Удалить вариант ${index+1}`} onClick={() => { setPollOptions((current) => current.filter((_, i) => i !== index)); setPollCorrectIndex((current) => current >= index ? Math.max(0,current-1) : current) }} className="rounded-full p-2 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"><X className="size-4"/></button> : null}
                  </div>
                ))}
              </div>
              <button type="button" disabled={pollOptions.length >= 10} onClick={() => setPollOptions((current) => [...current, ''])} className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-primary/40 text-sm font-semibold text-primary transition hover:bg-primary/5 disabled:opacity-40"><ListPlus className="size-4"/>Добавить вариант</button>
            </div>
            <div className="mt-5 space-y-2 rounded-2xl bg-foreground/[0.035] p-3">
              <p className="px-1 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Параметры голосования</p>
              {[
                {label:'Анонимное голосование',hint:'Имена проголосовавших не показываются',value:pollAnonymous,change:setPollAnonymous},
                {label:'Разрешить несколько вариантов',hint:'Можно выбрать больше одного ответа',value:pollMultiple,change:(value:boolean)=>setPollMultiple(value)},
                {label:'Режим викторины',hint:'Нужно отметить правильный ответ',value:pollQuiz,change:(value:boolean)=>{setPollQuiz(value);if(value)setPollMultiple(false)}},
              ].map((item) => <label key={item.label} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-2 py-2.5 transition hover:bg-foreground/[0.035]"><span className="min-w-0"><span className="block text-sm font-semibold">{item.label}</span><span className="mt-0.5 block text-xs text-muted-foreground">{item.hint}</span></span><input type="checkbox" role="switch" checked={item.value} onChange={(event)=>item.change(event.target.checked)} className="peer sr-only"/><span aria-hidden className={`relative h-6 w-11 shrink-0 rounded-full transition ${item.value?'bg-primary':'bg-foreground/20'} after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition ${item.value?'after:translate-x-5':''}`}/></label>)}
            </div>
            {pollQuiz ? <div className="mt-4 rounded-2xl border border-primary/20 bg-primary/[0.045] p-3"><label className="block text-sm font-semibold">Правильный ответ<select value={pollCorrectIndex} onChange={(event)=>setPollCorrectIndex(Number(event.target.value))} className="mt-2 h-11 w-full rounded-xl border border-border bg-background/70 px-3 text-sm">{pollOptions.map((value,index)=><option key={index} value={index} disabled={!value.trim()}>{value.trim()||`Вариант ${index+1}`}</option>)}</select></label>
              {canConfigurePollRewards ? <div className="mt-4 border-t border-primary/15 pt-3"><p className="text-sm font-semibold">Награда за правильный ответ</p><p className="mt-1 text-xs text-muted-foreground">Только за верный ответ. Можно заполнить одно или несколько полей.</p><div className="mt-3 grid grid-cols-3 gap-2">{[{label:'Кубки',value:pollRewardCups,set:setPollRewardCups},{label:'Проценты',value:pollRewardPercent,set:setPollRewardPercent},{label:'Изумруды',value:pollRewardEmeralds,set:setPollRewardEmeralds}].map((item)=><label key={item.label} className="min-w-0 text-xs font-semibold">{item.label}<input type="number" min="0" max="100000" value={item.value} onChange={(event)=>item.set(event.target.value)} placeholder="0" className="mt-1 h-10 w-full rounded-xl border border-border bg-background/70 px-2 text-sm outline-none focus:border-primary"/></label>)}</div></div> : null}
            </div> : null}
            <div className="mt-4 rounded-2xl bg-foreground/[0.035] p-3"><label className="block text-sm font-semibold">Ограничение срока ответов</label><p className="mt-1 text-xs text-muted-foreground">После указанного времени голосование автоматически закроется.</p><input type="datetime-local" value={pollClosesAt} onChange={(event)=>setPollClosesAt(event.target.value)} className="mt-3 h-11 w-full rounded-xl border border-border bg-background/65 px-3 text-sm outline-none focus:border-primary"/>{pollClosesAt ? <button type="button" onClick={()=>setPollClosesAt('')} className="mt-2 text-xs font-semibold text-primary">Убрать ограничение срока</button> : null}</div>
            <button type="button" disabled={pollQuestion.trim().length<2 || pollOptions.filter((value)=>value.trim()).length<2 || pollOptions.some((value)=>!value.trim()) || (pollQuiz && !pollOptions[pollCorrectIndex]?.trim()) || (pollClosesAt && new Date(pollClosesAt).getTime()<=Date.now())} onClick={() => void createPoll()} className="mt-5 h-12 w-full rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/15 transition hover:brightness-110 disabled:opacity-40">Опубликовать опрос</button>
          </section>
        </div>
      ) : null}
      {autoDeleteOpen ? (
        <div className="pg-backdrop-enter fixed inset-0 z-[136] flex items-end justify-center bg-black/40 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => setAutoDeleteOpen(false)}>
          <section role="dialog" aria-modal="true" aria-label="Автоудаление сообщений" className="pg-dialog-enter glass-strong glass-sheen w-full max-w-md rounded-t-3xl p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] shadow-2xl sm:rounded-3xl" onClick={(event) => event.stopPropagation()}>
            <h2 className="font-display text-lg font-bold">Автоудаление сообщений</h2><p className="mt-1 text-sm text-muted-foreground">Сообщения будут скрываться из вашей истории после выбранного срока.</p>
            <div className="mt-4 space-y-2">{[{value:0,label:'Выключено'},{value:86400,label:'Через 1 день'},{value:604800,label:'Через 7 дней'},{value:2592000,label:'Через 30 дней'}].map((item)=><button key={item.value} type="button" onClick={()=>void setAutoDelete(item.value)} className={cn('flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-sm transition',autoDeleteSeconds===item.value?'bg-primary/12 text-primary':'hover:bg-foreground/5')}><span>{item.label}</span>{autoDeleteSeconds===item.value?<span className="font-bold">✓</span>:null}</button>)}</div>
            <button type="button" onClick={() => setAutoDeleteOpen(false)} className="mt-4 h-10 w-full rounded-full bg-foreground/8 text-sm font-semibold">Закрыть</button>
          </section>
        </div>
      ) : null}
      {sharedOpen ? (
        <div className="pg-backdrop-enter fixed inset-0 z-[137] flex items-end justify-center bg-black/45 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={()=>setSharedOpen(false)}>
          <section role="dialog" aria-modal="true" aria-label="Материалы переписки" className="pg-dialog-enter glass-strong glass-sheen flex max-h-[82dvh] w-full max-w-2xl flex-col rounded-t-3xl p-4 pb-[max(env(safe-area-inset-bottom),1rem)] shadow-2xl sm:rounded-3xl" onClick={e=>e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between"><h2 className="font-display text-lg font-bold">Материалы переписки</h2><button type="button" onClick={()=>setSharedOpen(false)} className="rounded-full p-2 hover:bg-foreground/8"><X className="size-4"/></button></div>
            <div className="mb-3 flex gap-1 rounded-full bg-foreground/5 p-1">
              {([{id:'media',label:'Медиа и файлы'},{id:'links',label:'Ссылки'},{id:'saved',label:'Избранное'}] as const).map(tab=><button key={tab.id} type="button" onClick={()=>void loadShared(tab.id)} className={cn('flex-1 rounded-full px-2 py-2 text-xs font-semibold transition',sharedTab===tab.id?'bg-primary text-primary-foreground':'text-muted-foreground')}>{tab.label}</button>)}
            </div>
            <div className="min-h-32 flex-1 overflow-y-auto">
              {sharedLoading?<p className="py-8 text-center text-sm text-muted-foreground">Загружаем…</p>:sharedTab==='saved'?
                (savedItems.length?<div className="space-y-2">{savedItems.map(item=><div key={item.id} className="rounded-2xl bg-foreground/5 p-3"><p className="whitespace-pre-wrap text-sm">{item.text||'Сохранённый материал'}</p>{item.attachment?.url?<a href={item.attachment.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex text-xs font-semibold text-primary underline">Открыть вложение</a>:null}<p className="mt-1 text-[11px] text-muted-foreground">{new Date(item.createdAt).toLocaleString('ru-RU')}</p></div>)}</div>:<p className="py-8 text-center text-sm text-muted-foreground">Избранное пока пусто.</p>)
                :sharedTab==='media'?
                (sharedItems.filter(item=>item.attachment).length?<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{sharedItems.filter(item=>item.attachment).map(item=><a key={item.id} href={item.attachment.url||'#'} target="_blank" rel="noreferrer" className="overflow-hidden rounded-2xl bg-foreground/5">{item.attachment.type==='image'?<img src={item.attachment.url} alt="Медиа переписки" className="aspect-square w-full object-cover"/>:item.attachment.type==='video'?<video src={item.attachment.url} className="aspect-square w-full object-cover"/>:<div className="flex aspect-square flex-col items-center justify-center gap-2 p-3 text-center"><Images className="size-7 text-primary"/><span className="text-xs">Аудио или файл</span></div>}<p className="truncate px-2 py-1 text-xs">{item.text||item.attachment.type}</p></a>)}</div>:<p className="py-8 text-center text-sm text-muted-foreground">В этой переписке пока нет медиа и файлов.</p>)
                :(sharedItems.filter(item=>/https?:\/\//i.test(item.text||'')).length?<div className="space-y-2">{sharedItems.filter(item=>/https?:\/\//i.test(item.text||'')).map(item=><div key={item.id} className="rounded-2xl bg-foreground/5 p-3"><p className="whitespace-pre-wrap break-words text-sm">{item.text}</p><p className="mt-1 text-[11px] text-muted-foreground">{new Date(item.createdAt).toLocaleString('ru-RU')}</p></div>)}</div>:<p className="py-8 text-center text-sm text-muted-foreground">Ссылок пока нет.</p>)}
            </div>
          </section>
        </div>
      ) : null}
      {forwardMessageId ? (
        <div className="pg-backdrop-enter fixed inset-0 z-[135] flex items-end justify-center bg-black/40 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => setForwardMessageId(null)}>
          <section role="dialog" aria-modal="true" aria-label="Переслать сообщение" className="pg-dialog-enter glass-strong glass-sheen max-h-[75dvh] w-full max-w-md overflow-y-auto rounded-t-3xl p-4 pb-[max(env(safe-area-inset-bottom),1rem)] shadow-2xl sm:rounded-3xl" onClick={(event) => event.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between"><h2 className="font-display text-lg font-bold">Переслать в чат</h2><button type="button" onClick={() => setForwardMessageId(null)} className="rounded-full p-2 hover:bg-foreground/8"><X className="size-4" /></button></div>
            <div className="space-y-1">
              {chats.filter((item) => item.id !== chat.id).map((target) => (
                <button key={target.id} type="button" onClick={() => {
                  const messageId = forwardMessageId
                  setForwardMessageId(null)
                  void fetch(`/api/chats/${encodeURIComponent(chat.id)}/features`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'forward', messageId, targetChatId: target.id }) })
                    .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Не удалось переслать'); setToast(`Переслано: ${target.title}`) })
                    .catch((error) => setToast(error instanceof Error ? error.message : 'Не удалось переслать'))
                }} className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition hover:bg-foreground/6">
                  <Avatar initials={target.initials} tone={target.tone} kind={target.kind} size={40} src={target.avatarUrl} />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{target.title}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      ) : null}
      {personalizationOpen && chat.kind === 'personal' ? <ChatPersonalizationPage chatId={chat.id} chatTitle={chat.title} onClose={() => { setPersonalizationOpen(false); void refreshPlusWallpapers() }} /> : null}
      {profileOpen && chat.personId ? <ProfileOverlay userId={chat.personId} onClose={() => setProfileOpen(false)} /> : null}
      {voiceRoomOpen && chat.kind === 'group' ? <VoiceRoomOverlay chat={chat} onClose={()=>setVoiceRoomOpen(false)} /> : null}
      {groupProfileOpen && (chat.kind === 'group' || chat.kind === 'channel') ? <GroupProfileOverlay chat={chat} onClose={() => setGroupProfileOpen(false)} onSaved={(patch) => updateChat(chat.id, patch)} /> : null}
      {call ? <CallOverlay chat={chat} callId={call.id} video={call.mode === 'video'} initiator={call.initiator} onEnd={closeCall} /> : null}
    </div>
  )
}
