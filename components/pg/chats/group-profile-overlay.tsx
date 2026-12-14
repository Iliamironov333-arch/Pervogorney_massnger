'use client'

import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import type { Chat } from '@/lib/pg/types'
import { Avatar } from '../ui'
import { uploadPersistentAvatar } from '@/lib/pg/upload-avatar'
import { openPlusGate } from '@/lib/pg/plus-gate'

export function GroupProfileOverlay({ chat, onClose, onSaved }: { chat: Chat; onClose: () => void; onSaved: (patch: Partial<Chat>) => void }) {
  const [data, setData] = useState<any>(null)
  const [title, setTitle] = useState(chat.title)
  const [description, setDescription] = useState(chat.description || '')
  const [username, setUsername] = useState(chat.username || '')
  const [avatarUrl, setAvatarUrl] = useState(chat.avatarUrl || '')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [inviteUrl, setInviteUrl] = useState('')
  const [topicTitle, setTopicTitle] = useState('')
  const [topics, setTopics] = useState<Array<{id:string;title:string}>>([])
  useEffect(() => {
    fetch('/api/chats/' + encodeURIComponent(chat.id), { cache: 'no-store' })
      .then(async (r) => {
        const d = await r.json()
        if (!r.ok) throw new Error(d.error || 'Не удалось загрузить профиль')
        setData(d)
        fetch('/api/chats/' + encodeURIComponent(chat.id) + '/features?action=topics').then(r=>r.ok?r.json():null).then(v=>setTopics(Array.isArray(v?.topics)?v.topics:[])).catch(()=>undefined)
        setTitle(d.chat.title || '')
        setDescription(d.chat.description || '')
        setUsername(d.chat.username || '')
        setAvatarUrl(d.chat.avatar_url || '')
      })
      .catch((e) => setNotice(e instanceof Error ? e.message : 'Ошибка загрузки'))
  }, [chat.id])
  const isOwner = data?.chat?.role === 'owner'
  const canEdit = isOwner || data?.chat?.can_change_info
  const canManageMembers = isOwner || (data?.chat?.role === 'admin' && data?.chat?.can_manage_members === true)
  async function save() {
    setBusy(true); setNotice('')
    try {
      const r = await fetch('/api/chats/' + encodeURIComponent(chat.id), {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, username, avatarUrl }),
      })
      const d = await r.json()
      if (!r.ok) { if (r.status === 403 && d.code === 'PLUS_REQUIRED') { openPlusGate('Дополнительные публичные ссылки'); return } throw new Error(d.error || 'Не удалось сохранить') }
      onSaved({ title: d.chat.title, description: d.chat.description, avatarUrl: d.chat.avatar_url || undefined, username: d.chat.username || undefined, initials: d.chat.title.slice(0, 2).toUpperCase() })
      setNotice('Изменения сохранены')
    } catch (e) { setNotice(e instanceof Error ? e.message : 'Ошибка сохранения') }
    finally { setBusy(false) }
  }
  async function setRole(memberId: string, role: 'admin' | 'member') {
    const r = await fetch('/api/chats/' + encodeURIComponent(chat.id), { method:'PATCH', headers:{'Content-Type':'application/json'}, body:JSON.stringify({memberId,role}) })
    const d = await r.json()
    if (!r.ok) { setNotice(d.error || 'Не удалось изменить роль'); return }
    setData((prev:any)=>({...prev,members:prev.members.map((m:any)=>m.user_id===memberId?{...m,role}:m)}))
    setNotice('Роль участника обновлена')
  }
  async function createInvite() {
    try {
      const r=await fetch('/api/chats/'+encodeURIComponent(chat.id)+'/features',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'invite',maxUses:20,expiresInSeconds:604800})})
      const d=await r.json()
      if(!r.ok) throw new Error(d.error || 'Не удалось создать ссылку')
      setInviteUrl(window.location.origin+'/invite/'+d.invite.token)
    } catch(e) { setNotice(e instanceof Error?e.message:'Ошибка создания ссылки') }
  }
  async function createTopic() {
    try {
      const r=await fetch('/api/chats/'+encodeURIComponent(chat.id)+'/features',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'topic',title:topicTitle})})
      const d=await r.json()
      if(!r.ok) throw new Error(d.error || 'Не удалось создать тему')
      setTopics(prev=>prev.some(x=>x.title===d.topic.title)?prev:[...prev,d.topic])
      setTopicTitle('')
      setNotice('Тема добавлена')
    } catch(e) { setNotice(e instanceof Error?e.message:'Ошибка создания темы') }
  }
  async function setPermission(memberId: string, key: 'canChangeInfo' | 'canInvite' | 'canDeleteMessages' | 'canPinMessages' | 'canManageMembers' | 'canPost' | 'canAnnounce', value: boolean) {
    const body = { memberId, [key]: value }
    const r = await fetch('/api/chats/' + encodeURIComponent(chat.id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const d = await r.json()
    if (!r.ok) { setNotice(d.error || 'Не удалось изменить права'); return }
    const fieldMap: Record<string,string> = { canChangeInfo:'can_change_info', canInvite:'can_invite', canDeleteMessages:'can_delete_messages', canPinMessages:'can_pin_messages', canManageMembers:'can_manage_members', canPost:'can_post', canAnnounce:'can_announce' }
    setData((prev: any) => ({ ...prev, members: prev.members.map((m: any) => m.user_id === memberId ? { ...m, [fieldMap[key]]: value } : m) }))
  }
  async function removeMember(memberId:string) {
    if(!window.confirm('Удалить участника из группы?')) return
    const r=await fetch('/api/chats/'+encodeURIComponent(chat.id),{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({userId:memberId})})
    const d=await r.json()
    if(!r.ok){setNotice(d.error||'Не удалось удалить участника');return}
    setData((prev:any)=>({...prev,members:prev.members.filter((m:any)=>m.user_id!==memberId)}))
    setNotice('Участник удалён')
  }
  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-3" role="dialog" aria-modal="true" aria-label="Профиль группы">
      <div className="glass-strong glass-sheen max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-3xl p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">{chat.kind === 'group' ? 'Профиль группы' : 'Профиль канала'}</h2>
          <button type="button" onClick={onClose} className="rounded-full p-2 hover:bg-foreground/10" aria-label="Закрыть"><X className="size-5" /></button>
        </div>
        {!data ? <p className="py-8 text-sm text-muted-foreground">Загружаем данные…</p> : <>
          <div className="mt-4 flex items-center gap-3">
            <Avatar initials={title.slice(0, 2).toUpperCase() || 'Г'} tone="accent" kind={chat.kind} size={64} src={avatarUrl} />
            <div className="min-w-0 flex-1"><p className="font-semibold">{title}</p><p className="text-xs text-muted-foreground">{data.members?.length || 0} участников</p></div>
          </div>
          {canEdit ? <>
            <label className="mt-4 block text-sm font-medium">Название<input value={title} onChange={e => setTitle(e.target.value)} maxLength={80} className="mt-1 h-11 w-full rounded-xl border border-border bg-background/60 px-3" /></label>
            <label className="mt-3 block text-sm font-medium">Описание<textarea value={description} onChange={e => setDescription(e.target.value)} maxLength={300} rows={3} className="mt-1 w-full rounded-xl border border-border bg-background/60 px-3 py-2" /></label>
            <label className="mt-3 block text-sm font-medium">Юзернейм<input value={username} onChange={e => setUsername(e.target.value)} placeholder="my_group" maxLength={32} className="mt-1 h-11 w-full rounded-xl border border-border bg-background/60 px-3" /></label>
            <label className="mt-3 flex items-center gap-3 rounded-xl border border-border p-3 text-sm font-medium">Изменить аватар<input type="file" accept="image/*" className="min-w-0 flex-1 text-xs" onChange={async e => {
              const file = e.target.files?.[0]
              if (!file) return
              setBusy(true)
              try {
                const uploaded = await uploadPersistentAvatar(file)
                setAvatarUrl(uploaded)
              } catch (err) { setNotice(err instanceof Error ? err.message : 'Ошибка загрузки') }
              finally { setBusy(false); e.target.value = '' }
            }} /></label>
            <button type="button" disabled={busy} onClick={() => void save()} className="mt-4 h-11 w-full rounded-full bg-primary font-semibold text-primary-foreground disabled:opacity-50">{busy ? 'Сохраняем…' : 'Сохранить профиль'}</button>
          </> : <p className="mt-4 text-sm text-muted-foreground">Изменять информацию могут владелец и участники с соответствующим разрешением.</p>}
          <div className="mt-5 border-t border-border pt-4"><h3 className="font-semibold">Пригласительная ссылка</h3>
            {(isOwner || data.chat.can_invite) ? <div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={()=>void createInvite()} className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Создать ссылку на 20 входов · 7 дней</button>{inviteUrl?<button type="button" onClick={()=>{void navigator.clipboard.writeText(inviteUrl);setNotice('Ссылка скопирована')}} className="rounded-full border border-border px-4 py-2 text-sm">Скопировать ссылку</button>:null}</div>:<p className="mt-1 text-xs text-muted-foreground">Нет разрешения создавать ссылки.</p>}
            {inviteUrl?<p className="mt-2 break-all rounded-xl bg-foreground/5 p-3 text-xs">{inviteUrl}</p>:null}
          </div>
          <div className="mt-5 border-t border-border pt-4"><h3 className="font-semibold">Темы и обсуждения</h3>
            <div className="mt-2 flex flex-wrap gap-2">{topics.map(t=><span key={t.id} className="rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">{t.title}</span>)}</div>
            {isOwner?<div className="mt-3 flex gap-2"><input value={topicTitle} onChange={e=>setTopicTitle(e.target.value)} maxLength={60} placeholder="Новая тема" className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-background/60 px-3 text-sm"/><button type="button" disabled={topicTitle.trim().length<2} onClick={()=>void createTopic()} className="rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-40">Добавить</button></div>:null}
          </div>
          <div className="mt-5 border-t border-border pt-4"><h3 className="font-semibold">Участники и права</h3>
            <div className="mt-3 space-y-3">{(data.members || []).map((m: any) => <div key={m.user_id} className="rounded-2xl border border-border/70 p-3">
              <div className="flex items-center justify-between gap-2"><span className="font-medium">{m.name}</span><span className="text-xs text-muted-foreground">{m.role === 'owner' ? 'Владелец' : m.role === 'admin' ? 'Администратор' : 'Участник'}</span></div>
              {isOwner && m.role !== 'owner' ? <div className="mt-2 flex flex-wrap gap-3 text-xs">
                <label className="flex items-center gap-2">Роль<select value={m.role} onChange={e=>void setRole(m.user_id,e.target.value as 'admin'|'member')} className="rounded-lg border border-border bg-background px-2 py-1"><option value="member">Участник</option><option value="admin">Администратор</option></select></label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={!!m.can_change_info} onChange={e => void setPermission(m.user_id, 'canChangeInfo', e.target.checked)} />Может менять настройки группы</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={!!m.can_invite} onChange={e => void setPermission(m.user_id, 'canInvite', e.target.checked)} />Может приглашать участников</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={!!m.can_delete_messages} onChange={e=>void setPermission(m.user_id,'canDeleteMessages',e.target.checked)}/>Может удалять сообщения</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={!!m.can_pin_messages} onChange={e=>void setPermission(m.user_id,'canPinMessages',e.target.checked)}/>Может закреплять сообщения</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={!!m.can_manage_members} onChange={e=>void setPermission(m.user_id,'canManageMembers',e.target.checked)}/>Может управлять участниками</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={!!m.can_post} onChange={e=>void setPermission(m.user_id,'canPost',e.target.checked)}/>Может писать сообщения</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={!!m.can_announce} onChange={e=>void setPermission(m.user_id,'canAnnounce',e.target.checked)}/>Может публиковать объявления</label>
              </div> : null}
              {canManageMembers && m.role !== 'owner' && (isOwner || m.role === 'member') ? <button type="button" onClick={()=>void removeMember(m.user_id)} className="mt-3 rounded-full bg-destructive/10 px-3 py-1.5 text-xs font-semibold text-destructive">Удалить участника</button> : null}
            </div>)}</div>
          </div>
        </>}
        {notice ? <p role="status" className="mt-3 rounded-xl bg-primary/10 px-3 py-2 text-sm text-foreground">{notice}</p> : null}
      </div>
    </div>
  )
}
