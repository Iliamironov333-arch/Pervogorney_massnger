'use client'

import { useState, type FormEvent } from 'react'
import { ShieldAlert } from 'lucide-react'
import { uploadPersistentAvatar } from '@/lib/pg/upload-avatar'

export function SettingsSupport() {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  async function submitReport(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setNotice('')
    try {
      const r = await fetch('/api/error-reports', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, description, imageUrl: imageUrl || null }) })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || 'Не удалось отправить отчёт')
      setTitle(''); setDescription(''); setImageUrl('')
      setNotice('Отчёт об ошибке отправлен владельцу.')
    } catch (e) { setNotice(e instanceof Error ? e.message : 'Ошибка отправки') }
    finally { setBusy(false) }
  }
  return <section className="glass glass-sheen rounded-3xl p-4">
    <h3 className="flex items-center gap-2 font-bold"><ShieldAlert className="size-4 text-primary"/>Поддержка платформы</h3>
    <p className="mt-1 text-sm text-muted-foreground">Нашли неисправность или некорректную работу функции? Отправьте отчёт владельцу.</p>
    <form onSubmit={submitReport} className="mt-3 flex flex-col gap-3">
      <label className="text-sm font-medium">Название ошибки<input required minLength={3} maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Например, не сохраняется тема" className="mt-1 h-11 w-full rounded-xl border border-border bg-background/60 px-3"/></label>
      <label className="text-sm font-medium">Описание<textarea required minLength={10} maxLength={4000} rows={4} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Что произошло и в каком разделе?" className="mt-1 w-full rounded-xl border border-border bg-background/60 px-3 py-2"/></label>
      <label className="text-sm font-medium">Снимок экрана (необязательно)<input type="file" accept="image/*" className="mt-1 block w-full text-xs" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;setBusy(true);try{const uploaded=await uploadPersistentAvatar(file);setImageUrl(uploaded)}catch(err){setNotice(err instanceof Error?err.message:'Ошибка загрузки изображения')}finally{setBusy(false);e.target.value=''}}}/>{imageUrl?<span className="mt-1 block text-xs text-primary">Изображение прикреплено</span>:null}</label>
      <button type="submit" disabled={busy} className="h-11 rounded-full bg-primary font-semibold text-primary-foreground disabled:opacity-50">{busy?'Отправка…':'Отправить отчёт'}</button>
    </form>
    {notice?<p role="status" className="mt-3 rounded-xl bg-primary/10 px-3 py-2 text-sm text-foreground">{notice}</p>:null}
  </section>
}
