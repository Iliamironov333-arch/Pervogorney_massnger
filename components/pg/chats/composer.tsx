'use client'

import { useEffect, useRef, useState } from 'react'
import { Mic, Paperclip, Reply, SendHorizontal, Square, X } from 'lucide-react'
import { people } from '@/lib/pg/data'
import type { Message, MessageAttachment } from '@/lib/pg/types'
import { IconButton } from '../ui'
import { previewText } from './chat-row'
import { uploadCloudinaryAttachment } from '@/lib/pg/cloudinary-upload'

export function Composer({
  initialDraft,
  replyTo,
  onCancelReply,
  onSend,
  onSendAttachment,
  onDraft,
}: {
  initialDraft: string
  replyTo: Message | null
  onCancelReply: () => void
  onSend: (text: string) => void
  onSendAttachment: (attachment: MessageAttachment, caption: string) => void
  onDraft: (text: string) => void
}) {
  const [text, setText] = useState(initialDraft)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [recording, setRecording] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const recordingStartedAt = useRef(0)
  const ref = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const resize = () => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }

  const submit = async () => {
    const value = text.trim()
    if (pendingFile) {
      setUploading(true); setUploadError(null)
      try { const attachment = await uploadCloudinaryAttachment(pendingFile); onSendAttachment(attachment, value); setPendingFile(null); if (previewUrl) URL.revokeObjectURL(previewUrl); setPreviewUrl(null); setText(''); if (fileRef.current) fileRef.current.value = ''; requestAnimationFrame(resize) }
      catch (error) { setUploadError(error instanceof Error ? error.message : 'Не удалось загрузить файл') }
      finally { setUploading(false) }
      return
    }
    if (!value) return
    onSend(value); setText(''); requestAnimationFrame(resize)
  }

  const chooseFile = (file: File) => {
    setUploadError(null)
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPendingFile(file)
    setPreviewUrl(file.type.startsWith('image/') || file.type.startsWith('video/') ? URL.createObjectURL(file) : null)
  }

  const startRecording = async () => {
    setUploadError(null)
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        throw new Error('Запись голосовых не поддерживается этим браузером')
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm']
        .find((type) => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      recorderRef.current = recorder
      chunksRef.current = []
      recordingStartedAt.current = Date.now()
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        chunksRef.current = []
        stream.getTracks().forEach((track) => track.stop())
        streamRef.current = null
        recorderRef.current = null
        setRecording(false)
        setRecordingSeconds(0)
        if (!blob.size) {
          setUploadError('Запись не получилась. Попробуйте ещё раз.')
          return
        }
        const type = blob.type || 'audio/webm'
        const extension = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm'
        chooseFile(new File([blob], `Голосовое-${Date.now()}.${extension}`, { type }))
      }
      recorder.start()
      setRecording(true)
    } catch (error) {
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
      setUploadError(error instanceof Error ? error.message : 'Не удалось начать запись голосового')
    }
  }

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop()
  }

  useEffect(() => {
    if (!recording) return
    const timer = window.setInterval(() => {
      setRecordingSeconds(Math.floor((Date.now() - recordingStartedAt.current) / 1000))
    }, 250)
    return () => window.clearInterval(timer)
  }, [recording])

  useEffect(() => () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop()
    streamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  return (
    <div className="glass-strong glass-sheen flex flex-col rounded-4xl">
      {replyTo ? (
        <div className="flex items-center gap-3 px-4 pt-2.5">
          <Reply aria-hidden className="size-4.5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1 border-l-[3px] border-primary pl-2.5">
            <p className="text-xs font-semibold text-primary">
              Ответ {people[replyTo.authorId]?.name ?? ''}
            </p>
            <p className="truncate text-sm">{previewText(replyTo)}</p>
          </div>
          <IconButton label="Отменить ответ" onClick={onCancelReply} className="size-8">
            <X className="size-4" />
          </IconButton>
        </div>
      ) : null}
      {pendingFile ? <div className="mx-3 mt-3 flex items-center gap-3 rounded-2xl bg-foreground/5 p-2.5">{previewUrl && pendingFile.type.startsWith('image/') ? <img src={previewUrl} alt="Предпросмотр вложения" className="size-16 rounded-xl object-cover" /> : <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary"><Paperclip className="size-5" /></div>}<div className="min-w-0 flex-1"><p className="text-sm font-semibold">Вложение прикреплено</p><p className="text-xs text-muted-foreground">Отправится вместе с текстом</p></div><IconButton label="Убрать вложение" type="button" onClick={() => { setPendingFile(null); if (previewUrl) URL.revokeObjectURL(previewUrl); setPreviewUrl(null); if (fileRef.current) fileRef.current.value = '' }}><X className="size-4" /></IconButton></div> : null}
      {uploading ? <p className="px-4 pt-2 text-xs text-primary">Загружаем и отправляем…</p> : null}
      {recording ? <p className="px-4 pt-2 text-xs text-primary">Идёт запись голосового · {recordingSeconds} сек. Нажмите на микрофон, чтобы отправить.</p> : null}
      {uploadError ? <p role="alert" className="px-4 pt-2 text-xs text-destructive">{uploadError}</p> : null}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        className="flex items-end gap-1 p-1.5"
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/*,video/*,audio/*"
          className="hidden"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0]
            if (file) chooseFile(file)
          }}
        />
        <IconButton
          label="Прикрепить фото, аудио или видео"
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
        >
          <Paperclip className="size-5" />
        </IconButton>
        <label htmlFor="composer" className="sr-only">
          Сообщение
        </label>
        <textarea
          id="composer"
          ref={ref}
          rows={1}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            resize()
          }}
          onBlur={() => onDraft(text.trim())}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
              e.preventDefault()
              submit()
            }
          }}
          placeholder="Сообщение"
          className="no-scrollbar max-h-40 min-h-10 flex-1 resize-none bg-transparent px-1 py-2 text-base leading-6 outline-none placeholder:text-muted-foreground"
        />
        {text.trim() || pendingFile ? (
          <IconButton
            type="submit"
            label="Отправить"
            className="animate-pop bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground hover:brightness-110"
          >
            <SendHorizontal className="size-5" />
          </IconButton>
        ) : (
          <IconButton
            label={recording ? 'Остановить и отправить голосовое' : 'Записать голосовое сообщение'}
            type="button"
            disabled={uploading || !!pendingFile}
            onClick={() => recording ? stopRecording() : void startRecording()}
            className={recording ? 'bg-primary text-primary-foreground' : undefined}
          >
            {recording ? <Square className="size-4.5" fill="currentColor" /> : <Mic className="size-5" />}
          </IconButton>
        )}
      </form>
    </div>
  )
}
