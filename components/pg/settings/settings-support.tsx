'use client'

import { useState, type FormEvent } from 'react'
import { MessageCircle, Send, ShieldAlert } from 'lucide-react'
import { useApp } from '../app-provider'
import { uploadPersistentAvatar } from '@/lib/pg/upload-avatar'

export function SettingsSupport() {
  const { chats, createChat, openChat, setTab } = useApp()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  async function talkToAgent() {
    setBusy(true)
    setNotice('')
    try {
      // Refresh the system chat: Settings can open before the chat list loads.
      const response = await fetch('/api/chats', { cache: 'no-store' })
      const data = await response.json() as { chats?: Array<{ id: string; kind: string }>; error?: string }
      if (!response.ok) throw new Error(data.error || 'Не удалось открыть ИИ-агента')
      const agent = data.chats?.find((item) => item.kind === 'agent')
      if (!agent?.id) throw new Error('Чат с ИИ-агентом не найден')
      setTab('chats')
      openChat(agent.id)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Не удалось открыть ИИ-агента')
    } finally {
      setBusy(false)
    }
  }
  async function talkToBoss() {
    setBusy(true); setNotice('')
    try {
      const r = await fetch('/api/support/boss', { cache: 'no-store' })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || 'Не удалось открыть чат')
      setTab('chats')
      if (d.isOwner) {
        const saved = chats.find((item) => item.kind === 'saved')
        if (saved) openChat(saved.id)
      } else {
        await createChat(d.userId)
      }
    } catch (e) { setNotice(e instanceof Error ? e.message : 'Ошибка открытия чата') }
    finally { setBusy(false) }
  }
  async function submitReport(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setNotice('')
    try {
      const r = await fetch('/api/error-reports', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, description, imageUrl: imageUrl || null }) })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || 'Не удалось отправить')
      setTitle(''); setDescription(''); setImageUrl('')
      setNotice('Сообщение об ошибке отправлено владельцу.')
    } catch (e) { setNotice(e instanceof Error ? e.message : 'Ошибка отправки') }
    finally { setBusy(false) }
  }
  return <section className="glass glass-sheen rounded-3xl p-4">
    <h3 className="font-bold">Поддержка</h3>
    <p className="mt-1 text-sm text-muted-foreground">Выберите, с кем связаться.</p>
    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
      <button type="button" onClick={() => void talkToAgent()} className="flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"><MessageCircle className="size-4"/>Написать ИИ-агенту</button>
      <button type="button" disabled={busy} onClick={() => void talkToBoss()} className="flex items-center justify-center gap-2 rounded-full border border-primary/30 px-4 py-3 text-sm font-semibold"><Send className="size-4"/>Написать боссу</button>
    </div>
    <div className="mt-5 border-t border-border pt-4">
      <h3 className="flex items-center gap-2 font-semibold"><ShieldAlert className="size-4 text-primary"/>Сообщить об ошибке</h3>
      <form onSubmit={submitReport} className="mt-3 flex flex-col gap-3">
        <label className="text-sm font-medium">Название ошибки<input required minLength={3} maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Например, не сохраняется тема" className="mt-1 h-11 w-full rounded-xl border border-border bg-background/60 px-3"/></label>
        <label className="text-sm font-medium">Описание<textarea required minLength={10} maxLength={4000} rows={4} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Что произошло и как повторить?" className="mt-1 w-full rounded-xl border border-border bg-background/60 px-3 py-2"/></label>
        <label className="text-sm font-medium">Фото (необязательно)<input type="file" accept="image/*" className="mt-1 block w-full text-xs" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;setBusy(true);try{const uploaded=await uploadPersistentAvatar(file);setImageUrl(uploaded)}catch(err){setNotice(err instanceof Error?err.message:'Ошибка загрузки фото')}finally{setBusy(false);e.target.value=''}}}/>{imageUrl?<span className="mt-1 block text-xs text-primary">Фото прикреплено</span>:null}</label>
        <button type="submit" disabled={busy} className="h-11 rounded-full bg-primary font-semibold text-primary-foreground disabled:opacity-50">{busy?'Отправка…':'Отправить сообщение'}</button>
      </form>
    </div>
    {notice?<p role="status" className="mt-3 rounded-xl bg-primary/10 px-3 py-2 text-sm text-foreground">{notice}</p>:null}
  </section>
}
