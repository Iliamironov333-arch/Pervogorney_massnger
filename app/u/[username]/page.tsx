'use client'
import {useEffect,useState} from 'react'
import {useParams} from 'next/navigation'
import {ProfileOverlay} from '@/components/pg/profile/profile-view'
export default function PublicProfilePage(){
 const params=useParams<{username:string}>()
 const [userId,setUserId]=useState<string|null>(null)
 const [error,setError]=useState('')
 useEffect(()=>{let alive=true;fetch('/api/public-profile?username='+encodeURIComponent(params.username),{cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Профиль недоступен');return d.profile}).then(p=>{if(alive)setUserId(p.userId)}).catch(e=>{if(alive)setError(e instanceof Error?e.message:'Не удалось загрузить профиль')});return()=>{alive=false}},[params.username])
 if(error)return <main className="flex min-h-[100dvh] items-center justify-center bg-background p-6"><div className="glass max-w-md rounded-3xl p-6 text-center"><h1 className="text-xl font-bold">Профиль недоступен</h1><p className="mt-2 text-sm text-muted-foreground">{error}</p></div></main>
 if(!userId)return <main className="flex min-h-[100dvh] items-center justify-center bg-background text-sm text-muted-foreground">Загружаем профиль…</main>
 return <ProfileOverlay userId={userId} onClose={()=>{window.location.href='/'}}/>
}
