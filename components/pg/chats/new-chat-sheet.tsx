'use client'

import { useEffect, useMemo, useState } from 'react'
import { Check, Search, Users, UserRoundPlus, RadioTower } from 'lucide-react'
import { useApp } from '../app-provider'
import { Sheet } from '../sheet'
import { Avatar } from '../ui'
import { uploadPersistentAvatar } from '@/lib/pg/upload-avatar'
import { openPlusGate } from '@/lib/pg/plus-gate'

type Contact = { id: string; name: string; avatarUrl?: string | null; statusText?: string | null }
type CreateMode = 'personal' | 'group' | 'channel'

export function NewChatSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { chats, createChat } = useApp()
  const [contacts, setContacts] = useState<Contact[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [mode, setMode] = useState<CreateMode>('personal')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setLoading(true); setError('')
    fetch('/api/people', { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Не удалось загрузить пользователей')
        setContacts(data.users || [])
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Ошибка загрузки'))
      .finally(() => setLoading(false))
  }, [open])

  const visible = useMemo(() => contacts.filter((contact) => contact.name.toLowerCase().includes(query.trim().toLowerCase())), [contacts, query])

  function changeMode(next: CreateMode) {
    setMode(next); setError(''); setSelectedIds([]); setTitle(''); setDescription(''); setAvatarUrl(null)
  }

  async function createContainer() {
    if (mode === 'channel' && !title.trim()) { setError('Укажите название канала'); return }
    setCreating(mode); setError('')
    try {
      const response = await fetch('/api/chats', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: mode, memberIds: selectedIds, title: title.trim(), description: description.trim(), avatarUrl }),
      })
      const data = await response.json()
      if (!response.ok) { if (response.status === 403 && data.code === 'PLUS_REQUIRED') { openPlusGate('Увеличенный лимит групп и каналов'); return } throw new Error(data.error || 'Не удалось создать') }
      onClose()
      window.location.reload()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось создать')
    } finally { setCreating(null) }
  }

  async function openContact(contact: Contact) {
    setCreating(contact.id); setError('')
    try {
      await createChat(contact.id)
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось открыть переписку')
    } finally { setCreating(null) }
  }

  const isPersonal = mode === 'personal'
  return (
    <Sheet open={open} onClose={onClose} title="Новый чат" footer={mode !== 'personal' ? (
      <button type="button" disabled={!!creating || (mode === 'channel' && !title.trim())} onClick={() => void createContainer()} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary font-semibold text-primary-foreground shadow-lg shadow-primary/20 disabled:cursor-not-allowed disabled:opacity-40">
        {mode === 'group' ? <Users className="size-4" /> : <RadioTower className="size-4" />}
        {creating ? 'Создаём…' : mode === 'group' ? 'Создать группу · ' + selectedIds.length : 'Создать канал · ' + selectedIds.length + ' подписчиков'}
      </button>
    ) : null}>
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-foreground/5 p-1">
        <button type="button" onClick={() => changeMode('personal')} className={`rounded-xl px-2 py-2.5 text-xs font-semibold ${isPersonal ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground'}`}>Личный чат</button>
        <button type="button" onClick={() => changeMode('group')} className={`rounded-xl px-2 py-2.5 text-xs font-semibold ${mode === 'group' ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground'}`}>Группа</button>
        <button type="button" onClick={() => changeMode('channel')} className={`rounded-xl px-2 py-2.5 text-xs font-semibold ${mode === 'channel' ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground'}`}>Канал</button>
      </div>
      {mode === 'group' || mode === 'channel' ? <div className="glass glass-sheen mt-3 rounded-2xl p-3">
        <label className="mb-1 block text-xs text-muted-foreground">{mode === 'group' ? 'Название группы' : 'Название канала'}</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder={mode === 'group' ? 'Например, Команда проекта' : 'Название канала'} className="w-full bg-transparent text-base outline-none"/>
        <label className="mb-2 flex items-center gap-3 rounded-xl border border-border/70 bg-background/40 p-3 text-sm font-medium">
          <Avatar initials={(title || (mode === 'group' ? 'Группа' : 'Канал')).slice(0,2).toUpperCase()} tone="accent" size={44} src={avatarUrl} />
          <span className="flex-1">{avatarUrl ? 'Аватар добавлен' : 'Добавить аватарку сразу'}</span>
          <input type="file" accept="image/*" className="max-w-[130px] text-xs" onChange={async (event) => {
            const file = event.target.files?.[0]
            if (!file) return
            setCreating('avatar'); setError('')
            try { const uploaded = await uploadPersistentAvatar(file); setAvatarUrl(uploaded) }
            catch (cause) { setError(cause instanceof Error ? cause.message : 'Не удалось загрузить аватар') }
            finally { setCreating(null); event.target.value = '' }
          }} />
        </label>{mode === 'channel' ? <><label className="mb-1 mt-3 block text-xs text-muted-foreground">Описание канала</label><textarea value={description} onChange={(e)=>setDescription(e.target.value)} maxLength={300} rows={2} placeholder="О чём этот канал?" className="w-full resize-none bg-transparent text-sm outline-none"/></> : <><label className="mb-1 mt-3 block text-xs text-muted-foreground">Описание группы</label><textarea value={description} onChange={(e)=>setDescription(e.target.value)} maxLength={300} rows={2} placeholder="О чём эта группа?" className="w-full resize-none bg-transparent text-sm outline-none"/><p className="mt-2 text-xs text-muted-foreground">Можно создать группу сейчас и добавить участников позже.</p></>}
      </div> : null}
      <div className="glass-strong glass-sheen mt-3 flex h-12 items-center gap-2 rounded-full px-4">
        <Search className="size-4.5 text-muted-foreground"/>
        <input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Найти пользователя" className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"/>
      </div>
      <p className="px-3 pt-4 pb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">{isPersonal?'Личная переписка':mode==='group'?'Участники группы':'Подписчики канала'}</p>
      {error ? <p role="alert" className="mx-2 mb-2 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
      {loading ? <p className="px-4 py-8 text-center text-sm text-muted-foreground">Загружаем список…</p> : visible.length ? (
        <ul className="flex flex-col gap-1">
          {visible.map((contact) => {
            const existing = chats.find((chat) => chat.personId === contact.id)
            const selected = selectedIds.includes(contact.id)
            return <li key={contact.id}><button type="button" disabled={!!creating} onClick={() => isPersonal ? void openContact(contact) : setSelectedIds((ids)=>selected?ids.filter((id)=>id!==contact.id):[...ids,contact.id])} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-foreground/6 disabled:opacity-60">
              <Avatar initials={contact.name.split(/\s+/).slice(0,2).map((part)=>part[0]).join('').toUpperCase()} tone="accent" size={44} src={contact.avatarUrl}/>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{contact.name}</span><span className="block truncate text-xs text-muted-foreground">{contact.statusText || 'Пользователь Первогорного'}</span></span>
              <span className="text-xs font-semibold text-primary">{isPersonal ? creating===contact.id?'Открываем…':existing?'Открыть':'Написать' : selected?<Check className="size-5"/>:'Выбрать'}</span>
            </button></li>
          })}
        </ul>
      ) : <div className="flex flex-col items-center gap-2 px-6 py-10 text-center"><UserRoundPlus className="size-8 text-muted-foreground"/><p className="text-sm font-medium">{query?'Пользователь не найден':'Пока нет других зарегистрированных пользователей'}</p><p className="text-xs text-muted-foreground">Новые участники появятся здесь после регистрации.</p></div>}

    </Sheet>
  )
}
