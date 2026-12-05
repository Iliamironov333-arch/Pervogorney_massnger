'use client'

import { useEffect, useMemo, useState } from 'react'
import { Check, Search, Users, UserRoundPlus } from 'lucide-react'
import { useApp } from '../app-provider'
import { Sheet } from '../sheet'
import { Avatar } from '../ui'

type Contact = { id: string; name: string; avatarUrl?: string | null; statusText?: string | null }

export function NewChatSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { chats, createChat } = useApp()
  const [contacts, setContacts] = useState<Contact[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [mode, setMode] = useState<'personal' | 'group'>('personal')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [groupName, setGroupName] = useState('')

  useEffect(() => {
    if (!open) return
    setLoading(true)
    setError('')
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

  async function createGroup() {
    if (selectedIds.length < 2) { setError('Выберите минимум двух участников'); return }
    setCreating('group'); setError('')
    try {
      const response = await fetch('/api/chats', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'group', memberIds: selectedIds, title: groupName.trim() || 'Новая группа' }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось создать группу')
      onClose()
      window.location.reload()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Не удалось создать группу') }
    finally { setCreating(null) }
  }

  async function openContact(contact: Contact) {
    setCreating(contact.id)
    setError('')
    try {
      await createChat(contact.id)
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось открыть переписку')
    } finally {
      setCreating(null)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Создать чат">
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-foreground/5 p-1">
        <button type="button" onClick={() => { setMode('personal'); setError('') }} className={`rounded-xl px-3 py-2.5 text-sm font-semibold ${mode === 'personal' ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground'}`}>Личная переписка</button>
        <button type="button" onClick={() => { setMode('group'); setError('') }} className={`rounded-xl px-3 py-2.5 text-sm font-semibold ${mode === 'group' ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground'}`}>Новая группа</button>
      </div>
      {mode === 'group' ? <div className="glass glass-sheen mt-3 rounded-2xl p-3"><label className="mb-1 block text-xs text-muted-foreground">Название группы</label><input value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="Например, Команда проекта" className="w-full bg-transparent text-base outline-none" /><p className="mt-2 text-xs text-muted-foreground">Отметьте участников группы. Нужно выбрать минимум двух.</p></div> : null}
      <div className="glass-strong glass-sheen flex h-12 items-center gap-2 rounded-full px-4">
        <Search className="size-4.5 text-muted-foreground" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Найти пользователя" className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground" />
      </div>
      <p className="px-3 pt-4 pb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Зарегистрированные пользователи</p>
      {error && <p role="alert" className="mx-2 mb-2 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      {loading ? <p className="px-4 py-8 text-center text-sm text-muted-foreground">Загружаем список…</p> : visible.length ? (
        <ul className="flex flex-col gap-1">
          {visible.map((contact) => {
            const existing = chats.find((chat) => chat.personId === contact.id)
            return (
              <li key={contact.id}>
                <button type="button" disabled={!!creating} onClick={() => mode === 'group' ? setSelectedIds((ids) => ids.includes(contact.id) ? ids.filter((id) => id !== contact.id) : [...ids, contact.id]) : void openContact(contact)} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-foreground/6 disabled:opacity-60">
                  <Avatar initials={contact.name.split(/\s+/).slice(0,2).map((part)=>part[0]).join('').toUpperCase()} tone="accent" size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{contact.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{contact.statusText || 'Пользователь Первогорного'}</span>
                  </span>
                  <span className="text-xs font-semibold text-primary">{mode === 'group' ? selectedIds.includes(contact.id) ? <Check className="size-5" /> : 'Выбрать' : creating===contact.id?'Открываем…':existing?'Открыть':'Написать'}</span>
                </button>
              </li>
            )
          })}
        </ul>
      ) : <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
        <UserRoundPlus className="size-8 text-muted-foreground" />
        <p className="text-sm font-medium">{query ? 'Пользователь не найден' : 'Пока нет других зарегистрированных пользователей'}</p>
        <p className="text-xs text-muted-foreground">Новые участники появятся здесь после регистрации.</p>
      </div>}
      {mode === 'group' ? <button type="button" disabled={creating === 'group' || selectedIds.length < 2} onClick={() => void createGroup()} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary font-semibold text-primary-foreground shadow-lg shadow-primary/20 disabled:opacity-40"><Users className="size-4" />{creating === 'group' ? 'Создаём…' : `Создать группу · ${selectedIds.length}`}</button> : null}
    </Sheet>
  )
}
