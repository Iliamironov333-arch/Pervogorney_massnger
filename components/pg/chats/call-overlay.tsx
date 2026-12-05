'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Mic, MicOff, PhoneOff, Video, VideoOff, Volume2, VolumeX } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Chat } from '@/lib/pg/types'
import { Avatar } from '../ui'

type CallEvent = { id: number | string; type: 'offer' | 'answer' | 'candidate' | 'reject' | 'hangup'; payload?: RTCSessionDescriptionInit | RTCIceCandidateInit | null }

export function CallOverlay({
  chat, callId, video, initiator, onEnd,
}: { chat: Chat; callId: string; video: boolean; initiator: boolean; onEnd: () => void }) {
  const [muted, setMuted] = useState(false)
  const [camera, setCamera] = useState(video)
  const [speaker, setSpeaker] = useState(true)
  const [accepted, setAccepted] = useState(initiator)
  const [status, setStatus] = useState(initiator ? 'Вызов…' : 'Входящий вызов')
  const [error, setError] = useState('')
  const [connected, setConnected] = useState(false)
  const localVideo = useRef<HTMLVideoElement>(null)
  const remoteVideo = useRef<HTMLVideoElement>(null)
  const remoteAudio = useRef<HTMLAudioElement>(null)
  const peer = useRef<RTCPeerConnection | null>(null)
  const localStream = useRef<MediaStream | null>(null)
  const candidateQueue = useRef<RTCIceCandidateInit[]>([])
  const eventCursor = useRef(0)
  const ended = useRef(false)

  const sendEvent = useCallback(async (type: CallEvent['type'], payload?: unknown) => {
    const response = await fetch(`/api/calls/${encodeURIComponent(callId)}/events`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, payload }),
    })
    if (!response.ok) throw new Error('Не удалось передать сигнал звонка')
  }, [callId])

  const startMedia = useCallback(async () => {
    if (peer.current) return
    setStatus(initiator ? 'Запрашиваем доступ к микрофону и камере…' : 'Подключаемся…')
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: video ? { facingMode: 'user' } : false })
    localStream.current = stream
    if (localVideo.current) localVideo.current.srcObject = stream
    let iceServers: RTCIceServer[] = [{ urls: 'stun:stun.cloudflare.com:3478' }]
    try {
      const credentials = await fetch('/api/turn-credentials', { cache: 'no-store' })
      if (credentials.ok) {
        const data = await credentials.json()
        if (Array.isArray(data.iceServers)) iceServers = data.iceServers
      } else {
        setStatus('Пробуем прямое соединение…')
      }
    } catch { setStatus('Пробуем прямое соединение…') }

    const connection = new RTCPeerConnection({ iceServers })
    peer.current = connection
    stream.getTracks().forEach((track) => connection.addTrack(track, stream))
    connection.ontrack = (event) => {
      const remote = event.streams[0]
      if (remoteVideo.current) remoteVideo.current.srcObject = remote
      if (remoteAudio.current) remoteAudio.current.srcObject = remote
    }
    connection.onicecandidate = (event) => {
      if (event.candidate) void sendEvent('candidate', event.candidate.toJSON()).catch((cause) => setError(cause instanceof Error ? cause.message : 'Ошибка ICE'))
    }
    connection.onconnectionstatechange = () => {
      if (connection.connectionState === 'connected') {
        setConnected(true)
        setStatus('Соединение установлено')
      } else if (connection.connectionState === 'failed') {
        setStatus('Не удалось соединиться. Проверьте сеть и настройки TURN.')
      } else if (connection.connectionState === 'disconnected') {
        setStatus('Связь прервалась, пытаемся восстановить…')
      } else if (connection.connectionState === 'connecting') {
        setStatus('Соединяемся…')
      }
    }
    return connection
  }, [initiator, sendEvent, video])

  const accept = useCallback(async () => {
    try {
      const connection = await startMedia()
      if (!connection) return
      setAccepted(true)
      setStatus('Принимаем вызов…')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Нет доступа к микрофону или камере')
      setAccepted(false)
    }
  }, [startMedia])

  useEffect(() => {
    if (!accepted) return
    let alive = true
    let polling = false
    const processEvents = async () => {
      if (polling || !alive) return
      polling = true
      try {
        const response = await fetch(`/api/calls/${encodeURIComponent(callId)}/events?after=${eventCursor.current}`, { cache: 'no-store' })
        if (!response.ok) throw new Error('Потеряно соединение с сервером звонков')
        const data = await response.json() as { events: CallEvent[]; status: string }
        for (const event of data.events || []) {
          eventCursor.current = Math.max(eventCursor.current, Number(event.id) || 0)
          if (event.type === 'reject' || event.type === 'hangup') {
            ended.current = true
            setStatus(event.type === 'reject' ? 'Вызов отклонён' : 'Звонок завершён')
            onEnd()
            return
          }
          if (event.type === 'offer' && !initiator && peer.current) {
            await peer.current.setRemoteDescription(event.payload as RTCSessionDescriptionInit)
            for (const candidate of candidateQueue.current.splice(0)) await peer.current.addIceCandidate(candidate)
            const answer = await peer.current.createAnswer()
            await peer.current.setLocalDescription(answer)
            await sendEvent('answer', peer.current.localDescription)
          } else if (event.type === 'answer' && initiator && peer.current) {
            await peer.current.setRemoteDescription(event.payload as RTCSessionDescriptionInit)
            for (const candidate of candidateQueue.current.splice(0)) await peer.current.addIceCandidate(candidate)
          } else if (event.type === 'candidate' && event.payload) {
            const candidate = event.payload as RTCIceCandidateInit
            if (peer.current?.remoteDescription) await peer.current.addIceCandidate(candidate)
            else candidateQueue.current.push(candidate)
          }
        }
        if (data.status === 'ended' || data.status === 'rejected' || data.status === 'missed') {
          ended.current = true
          onEnd()
        }
      } catch (cause) {
        if (alive) setError(cause instanceof Error ? cause.message : 'Ошибка соединения')
      } finally { polling = false }
    }
    const timer = window.setInterval(() => void processEvents(), 700)
    void processEvents()
    return () => { alive = false; window.clearInterval(timer) }
  }, [accepted, callId, initiator, onEnd, sendEvent])

  useEffect(() => {
    if (!accepted || !initiator) return
    let alive = true
    void (async () => {
      try {
        const connection = await startMedia()
        if (!connection || !alive) return
        const offer = await connection.createOffer()
        await connection.setLocalDescription(offer)
        await sendEvent('offer', connection.localDescription)
        setStatus('Ожидаем ответа…')
      } catch (cause) {
        if (alive) setError(cause instanceof Error ? cause.message : 'Не удалось начать звонок')
      }
    })()
    return () => { alive = false }
  }, [accepted, initiator, sendEvent, startMedia])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') void finish() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    if (remoteVideo.current) remoteVideo.current.volume = speaker ? 1 : 0
    if (remoteAudio.current) remoteAudio.current.volume = speaker ? 1 : 0
  }, [speaker])

  async function finish() {
    if (ended.current) return
    ended.current = true
    try { await sendEvent(accepted ? 'hangup' : 'reject') } catch {}
    onEnd()
  }

  useEffect(() => () => {
    localStream.current?.getTracks().forEach((track) => track.stop())
    peer.current?.close()
  }, [])

  const controls = [
    { label: muted ? 'Включить микрофон' : 'Выключить микрофон', on: !muted, icon: muted ? MicOff : Mic, toggle: () => {
      const next = !muted; setMuted(next); localStream.current?.getAudioTracks().forEach((track) => { track.enabled = !next })
    }},
    ...(video ? [{ label: camera ? 'Выключить камеру' : 'Включить камеру', on: camera, icon: camera ? Video : VideoOff, toggle: () => {
      const next = !camera; setCamera(next); localStream.current?.getVideoTracks().forEach((track) => { track.enabled = next })
    }}] : []),
    { label: speaker ? 'Выключить звук' : 'Включить звук', on: speaker, icon: speaker ? Volume2 : VolumeX, toggle: () => setSpeaker((value) => !value) },
  ]

  return (
    <div role="dialog" aria-modal="true" aria-label={`Звонок: ${chat.title}`} className="animate-in fade-in fixed inset-0 z-50 flex flex-col items-center justify-between bg-slate-950/95 px-5 pt-[max(env(safe-area-inset-top),1.5rem)] pb-[max(env(safe-area-inset-bottom),1.5rem)] text-white backdrop-blur-2xl duration-300">
      <div className="relative flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-4 overflow-hidden rounded-[2rem]">
        {video && <video ref={remoteVideo} autoPlay playsInline className="absolute inset-0 size-full rounded-[2rem] bg-slate-900 object-cover" />}
        {!video && <audio ref={remoteAudio} autoPlay />}
        <div className={cn("relative z-10 flex flex-col items-center gap-4 text-center", video && connected && "mt-auto mb-6 rounded-3xl bg-black/45 p-4 backdrop-blur-xl")}>
          {!video || !connected ? <Avatar initials={chat.initials} tone={chat.tone} kind={chat.kind} size={112} /> : null}
          <h2 className="font-display text-2xl font-bold">{chat.title}</h2>
          <p className="text-sm text-white/75">{connected ? 'На связи' : status}</p>
          {error && <p role="alert" className="max-w-sm rounded-2xl bg-red-500/20 px-4 py-2 text-sm text-red-100">{error}</p>}
        </div>
        {video && <video ref={localVideo} autoPlay playsInline muted className="absolute right-3 top-3 z-20 h-32 w-24 rounded-2xl border border-white/30 bg-slate-800 object-cover shadow-xl sm:h-44 sm:w-32" />}
      </div>
      {!accepted ? (
        <div className="flex w-full max-w-sm items-center justify-center gap-4 py-6">
          <button type="button" onClick={() => void finish()} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-full bg-destructive font-semibold"><PhoneOff className="size-5" /> Отклонить</button>
          <button type="button" onClick={() => void accept()} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-full bg-primary font-semibold text-primary-foreground">Принять</button>
        </div>
      ) : (
        <div className="flex items-center justify-center gap-4 py-6">
          {controls.map(({ label, on, icon: Icon, toggle }) => (
            <button key={label} type="button" aria-label={label} aria-pressed={on} onClick={toggle} className={cn('flex size-14 items-center justify-center rounded-full border border-white/20 backdrop-blur-xl transition active:scale-95', on ? 'bg-white/15' : 'bg-white text-slate-950')}>
              <Icon className="size-5" />
            </button>
          ))}
          <button type="button" aria-label="Завершить звонок" onClick={() => void finish()} className="flex size-14 items-center justify-center rounded-full bg-destructive text-white shadow-lg transition active:scale-95"><PhoneOff className="size-5" /></button>
        </div>
      )}
    </div>
  )
}
