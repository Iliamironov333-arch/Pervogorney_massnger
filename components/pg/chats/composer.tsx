'use client'

import { useRef, useState } from 'react'
import { Mic, Paperclip, Reply, SendHorizontal, X } from 'lucide-react'
import { people } from '@/lib/pg/data'
import type { Message, MessageAttachment } from '@/lib/pg/types'
import { IconButton } from '../ui'
import { previewText } from './chat-row'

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
  onSendAttachment: (attachment: MessageAttachment) => void
  onDraft: (text: string) => void
}) {
  const [text, setText] = useState(initialDraft)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const ref = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const resize = () => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }

  const submit = () => {
    const value = text.trim()
    if (!value) return
    onSend(value)
    setText('')
    requestAnimationFrame(resize)
  }

  const uploadFile = async (file: File) => {
    setUploadError(null)
    const isImage = file.type.startsWith('image/')
    const isVideo = file.type.startsWith('video/')
    const isAudio = file.type.startsWith('audio/')
    if (!isImage && !isVideo && !isAudio) {
      setUploadError('Можно прикрепить фото, аудио или видео')
      return
    }
    const limit = isImage ? 10 * 1024 * 1024 : 100 * 1024 * 1024
    if (file.size > limit) {
      setUploadError(isImage ? 'Фото должно быть не больше 10 МБ' : 'Аудио или видео должно быть не больше 100 МБ')
      return
    }

    setUploading(true)
    try {
      const resourceType = isImage ? 'image' : 'video'
      const signatureResponse = await fetch('/api/uploads/signature', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resourceType }),
        cache: 'no-store',
      })
      const signature = await signatureResponse.json()
      if (!signatureResponse.ok) throw new Error(signature.error || 'Не удалось подготовить загрузку')

      const form = new FormData()
      form.append('file', file)
      form.append('api_key', signature.apiKey)
      form.append('timestamp', String(signature.timestamp))
      form.append('folder', signature.folder)
      form.append('signature', signature.signature)

      const uploadResponse = await fetch(
        `https://api.cloudinary.com/v1_1/${signature.cloudName}/${resourceType}/upload`,
        { method: 'POST', body: form },
      )
      const uploaded = await uploadResponse.json()
      if (!uploadResponse.ok || !uploaded.secure_url || !uploaded.public_id) {
        throw new Error(uploaded.error?.message || 'Cloudinary не принял файл')
      }

      onSendAttachment({
        type: isImage ? 'image' : isAudio ? 'audio' : 'video',
        url: uploaded.secure_url,
        publicId: uploaded.public_id,
        assetFolder: uploaded.asset_folder || signature.folder,
        resourceType,
        format: uploaded.format,
        name: file.name,
        bytes: uploaded.bytes ?? file.size,
      })
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Не удалось загрузить файл')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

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
      {uploading ? <p className="px-4 pt-2 text-xs text-primary">Загружаем медиа в Cloudinary…</p> : null}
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
            if (file) void uploadFile(file)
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
        {text.trim() ? (
          <IconButton
            type="submit"
            label="Отправить"
            className="animate-pop bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground hover:brightness-110"
          >
            <SendHorizontal className="size-5" />
          </IconButton>
        ) : (
          <IconButton label="Голосовое сообщение — запись появится позже" disabled>
            <Mic className="size-5" />
          </IconButton>
        )}
      </form>
    </div>
  )
}
