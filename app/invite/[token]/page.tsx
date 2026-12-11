'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'

export default function InvitePage() {
  const params = useParams<{ token: string }>()
  const router = useRouter()
  const [invite, setInvite] = useState<any>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    fetch('/api/invites/'+encodeURIComponent(params.token),{cache:'no-store'})
      .then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Приглашение недоступно');setInvite(d.invite)})
      .catch(e=>setError(e instanceof Error?e.message:'Не удалось проверить ссылку'))
  },[params.token])
  async function join() {
    setBusy(true);setError('')
    try {
      const r=await fetch('/api/invites/'+encodeURIComponent(params.token),{method:'POST'})
      const d=await r.json()
      if(!r.ok)throw new Error(d.error||'Не удалось вступить')
      router.push('/?chat='+encodeURIComponent(d.chatId))
    } catch(e) {setError(e instanceof Error?e.message:'Не удалось вступить')}
    finally {setBusy(false)}
  }
  return <main className="flex min-h-[100dvh] items-center justify-center bg-background p-5">
    <section className="glass-strong glass-sheen w-full max-w-md rounded-[2rem] p-7 text-center shadow-2xl">
      <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-primary/12 text-2xl">✦</div>
      <p className="text-xs font-bold tracking-[0.18em] text-primary">ПЕРВОГОРНЫЙ</p>
      <h1 className="font-display mt-2 text-2xl font-bold">{invite?.title||'Приглашение в группу'}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{invite?invite.kind==='channel'?'Вас приглашают подписаться на канал':'Вас приглашают присоединиться к группе':'Проверяем ссылку приглашения…'}</p>
      {invite?<button type="button" disabled={busy} onClick={()=>void join()} className="mt-6 h-12 w-full rounded-full bg-primary font-semibold text-primary-foreground disabled:opacity-50">{busy?'Подключаем…':'Присоединиться'}</button>:null}
      {error?<p role="alert" className="mt-4 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>:null}
    </section>
  </main>
}
