'use client'

import {useCallback,useEffect,useRef,useState} from 'react'
import {Mic,MicOff,PhoneOff,Users} from 'lucide-react'
import type {Chat} from '@/lib/pg/types'
import {Avatar} from '../ui'

type Participant={userId:string;name:string;avatarUrl?:string|null;joinedAt:string}
type Signal={id:string;fromUserId:string;type:'offer'|'answer'|'candidate'|'hangup';payload:any}
type PeerEntry={pc:RTCPeerConnection;queue:RTCIceCandidateInit[]}

export function VoiceRoomOverlay({chat,onClose}:{chat:Chat;onClose:()=>void}){
 const [roomId,setRoomId]=useState<string|null>(null)
 const [me,setMe]=useState('')
 const [participants,setParticipants]=useState<Participant[]>([])
 const [streams,setStreams]=useState<Record<string,MediaStream>>({})
 const [muted,setMuted]=useState(false)
 const [status,setStatus]=useState('Подключаемся к комнате…')
 const [error,setError]=useState('')
 const [busy,setBusy]=useState(true)
 const local=useRef<MediaStream|null>(null)
 const peers=useRef<Map<string,PeerEntry>>(new Map())
 const iceServers=useRef<RTCIceServer[]>([{urls:'stun:stun.cloudflare.com:3478'}])
 const cursor=useRef(0)
 const joinedAt=useRef('')
 const alive=useRef(true)
 const ended=useRef(false)

 const signal=useCallback(async(toUserId:string,type:Signal['type'],payload?:unknown)=>{
  if(!roomId)return
  await fetch(`/api/chats/${encodeURIComponent(chat.id)}/voice-room`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'signal',roomId,toUserId,type,payload})})
 },[chat.id,roomId])

 const createPeer=useCallback((remote:Participant,initiator:boolean)=>{
  const existing=peers.current.get(remote.userId)
  if(existing)return existing.pc
  const pc=new RTCPeerConnection({iceServers:iceServers.current})
  const entry:PeerEntry={pc,queue:[]}
  peers.current.set(remote.userId,entry)
  local.current?.getTracks().forEach(track=>pc.addTrack(track,local.current!))
  pc.ontrack=event=>{
   const stream=event.streams[0]
   if(stream&&alive.current)setStreams(prev=>({...prev,[remote.userId]:stream}))
  }
  pc.onicecandidate=event=>{
   if(event.candidate)void signal(remote.userId,'candidate',event.candidate.toJSON()).catch(()=>undefined)
  }
  pc.onconnectionstatechange=()=>{
   if(pc.connectionState==='connected')setStatus('Голосовая комната активна')
   if(pc.connectionState==='failed')setError('Не удалось соединиться с одним из участников. Проверьте сеть.')
  }
  if(initiator){
   void (async()=>{
    try{const offer=await pc.createOffer();await pc.setLocalDescription(offer);await signal(remote.userId,'offer',pc.localDescription)}
    catch(e){setError(e instanceof Error?e.message:'Не удалось начать соединение')}
   })()
  }
  return pc
 },[signal])

 const closePeer=useCallback((userId:string)=>{
  const entry=peers.current.get(userId)
  if(entry){entry.pc.close();peers.current.delete(userId)}
  setStreams(prev=>{const next={...prev};delete next[userId];return next})
 },[])

 useEffect(()=>{
  alive.current=true
  const start=async()=>{
   try{
    if(!navigator.mediaDevices?.getUserMedia)throw new Error('Браузер не поддерживает доступ к микрофону')
    const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false})
    if(!alive.current){stream.getTracks().forEach(t=>t.stop());return}
    local.current=stream
    try{const turn=await fetch('/api/turn-credentials',{cache:'no-store'});if(turn.ok){const credentials=await turn.json();if(Array.isArray(credentials.iceServers)&&credentials.iceServers.length)iceServers.current=credentials.iceServers}}catch{}
    const response=await fetch(`/api/chats/${encodeURIComponent(chat.id)}/voice-room`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'join'})})
    const data=await response.json()
    if(!response.ok)throw new Error(data.error||'Не удалось войти в голосовую комнату')
    if(!alive.current)return
    setRoomId(data.roomId);setMe(data.userId)
    const mine=(data.participants||[]).find((p:Participant)=>p.userId===data.userId)
    joinedAt.current=mine?.joinedAt||new Date().toISOString()
    setParticipants(data.participants||[])
    setStatus('Вы в голосовой комнате')
    setBusy(false)
   }catch(e){if(alive.current){setError(e instanceof Error?e.message:'Не удалось подключиться');setBusy(false)}}
  }
  void start()
  return ()=>{
   alive.current=false
   peers.current.forEach(entry=>entry.pc.close());peers.current.clear()
   local.current?.getTracks().forEach(track=>track.stop());local.current=null
  }
 },[chat.id])

 useEffect(()=>{
  if(!roomId||!me)return
  let polling=false
  const poll=async()=>{
   if(polling||!alive.current)return
   polling=true
   try{
    const response=await fetch(`/api/chats/${encodeURIComponent(chat.id)}/voice-room?roomId=${encodeURIComponent(roomId)}&after=${cursor.current}`,{cache:'no-store'})
    const data=await response.json()
    if(!response.ok)throw new Error(data.error||'Потеряно соединение с голосовой комнатой')
    if(!data.active){setStatus('Голосовая комната завершена');return}
    const current=(data.participants||[]) as Participant[]
    setParticipants(current)
    const ids=new Set(current.map(p=>p.userId))
    for(const userId of Array.from(peers.current.keys()))if(!ids.has(userId))closePeer(userId)
    for(const person of current){
     if(person.userId===me)continue
     const remoteIsNewer=Date.parse(person.joinedAt)>Date.parse(joinedAt.current)||(Date.parse(person.joinedAt)===Date.parse(joinedAt.current)&&person.userId>me)
     if(remoteIsNewer&&!peers.current.has(person.userId))createPeer(person,true)
    }
    for(const event of (data.events||[]) as Signal[]){
     cursor.current=Math.max(cursor.current,Number(event.id)||0)
     const person=current.find(p=>p.userId===event.fromUserId)
     if(event.type==='hangup'){closePeer(event.fromUserId);continue}
     if(!person)continue
     const pc=createPeer(person,false)
     const entry=peers.current.get(event.fromUserId)!
     if(event.type==='offer'){
      await pc.setRemoteDescription(event.payload as RTCSessionDescriptionInit)
      for(const candidate of entry.queue.splice(0))await pc.addIceCandidate(candidate)
      const answer=await pc.createAnswer();await pc.setLocalDescription(answer);await signal(event.fromUserId,'answer',pc.localDescription)
     }else if(event.type==='answer'){
      await pc.setRemoteDescription(event.payload as RTCSessionDescriptionInit)
      for(const candidate of entry.queue.splice(0))await pc.addIceCandidate(candidate)
     }else if(event.type==='candidate'&&event.payload){
      const candidate=event.payload as RTCIceCandidateInit
      if(pc.remoteDescription)await pc.addIceCandidate(candidate);else entry.queue.push(candidate)
     }
    }
    setStatus(`В комнате: ${current.length}`)
   }catch(e){if(alive.current)setError(e instanceof Error?e.message:'Ошибка соединения')}
   finally{polling=false}
  }
  void poll()
  const timer=window.setInterval(()=>void poll(),900)
  return()=>window.clearInterval(timer)
 },[chat.id,roomId,me,createPeer,closePeer,signal])

 async function leave(){
  if(ended.current)return
  ended.current=true
  if(roomId){
   for(const userId of Array.from(peers.current.keys()))void signal(userId,'hangup').catch(()=>undefined)
   try{await fetch(`/api/chats/${encodeURIComponent(chat.id)}/voice-room`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'leave',roomId})})}catch{}
  }
  peers.current.forEach(entry=>entry.pc.close());peers.current.clear()
  local.current?.getTracks().forEach(track=>track.stop());local.current=null
  onClose()
 }

 function toggleMute(){
  const next=!muted;setMuted(next);local.current?.getAudioTracks().forEach(track=>{track.enabled=!next})
 }

 return <div role="dialog" aria-modal="true" aria-label="Голосовая комната" className="fixed inset-0 z-[150] flex flex-col items-center justify-between bg-slate-950/95 px-5 pt-[max(env(safe-area-inset-top),1.5rem)] pb-[max(env(safe-area-inset-bottom),1.5rem)] text-white backdrop-blur-2xl">
  <header className="w-full max-w-2xl text-center"><div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl bg-white/10"><Users className="size-7"/></div><h2 className="font-display text-2xl font-bold">Голосовая комната</h2><p className="mt-1 text-sm text-white/65">{chat.title}</p><p className="mt-2 text-xs text-white/55">{busy?status:status}</p></header>
  {error?<p role="alert" className="w-full max-w-lg rounded-2xl bg-red-500/15 px-4 py-3 text-center text-sm text-red-100">{error}</p>:null}
  <section className="grid w-full max-w-2xl grid-cols-2 gap-3 sm:grid-cols-3">
   {participants.map(person=><div key={person.userId} className="flex flex-col items-center gap-2 rounded-3xl border border-white/10 bg-white/5 p-4"><Avatar initials={(person.name||'У').split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase()} tone="accent" size={64} src={person.avatarUrl}/><span className="max-w-full truncate text-sm font-semibold">{person.userId===me?'Вы':person.name}</span>{streams[person.userId]?<audio autoPlay ref={el=>{if(el)el.srcObject=streams[person.userId]}}/>:null}</div>)}
  </section>
  <footer className="flex items-center justify-center gap-4"><button type="button" onClick={toggleMute} disabled={busy} className="flex size-14 items-center justify-center rounded-full bg-white/15 disabled:opacity-40" aria-label={muted?'Включить микрофон':'Выключить микрофон'}>{muted?<MicOff className="size-6"/>:<Mic className="size-6"/>}</button><button type="button" onClick={()=>void leave()} className="flex size-16 items-center justify-center rounded-full bg-red-600 text-white shadow-xl" aria-label="Покинуть голосовую комнату"><PhoneOff className="size-7"/></button></footer>
 </div>
}
