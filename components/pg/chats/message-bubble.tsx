'use client'

import { useEffect, useRef, useState } from 'react'
import {
  CheckCircle2,
  Circle,
  Bookmark,
  Copy,
  Eye,
  FileText,
  Forward,
  Languages,
  Loader2,
  Pause,
  Pencil,
  Pin,
  PinOff,
  Play,
  Reply,
  Trash2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { openPlusGate } from '@/lib/pg/plus-gate'
import { cloudinaryDeliveryUrl } from '@/lib/pg/cloudinary-delivery'
import { people } from '@/lib/pg/data'
import type { Message } from '@/lib/pg/types'
import { MessageStatusIcon } from './message-status'
import { previewText } from './chat-row'

export const quickReactions = ['👍', '❤️', '🔥', '👏', '😂', '🏆']

export interface BubbleActions {
  onToggleMenu: () => void
  onSelect: () => void
  onReply: () => void
  onCopy: () => void
  onEdit: () => void
  onPin: () => void
  onSave: () => void
  onForward: () => void
  onVote: (pollId: string, optionId: string) => void
  onDelete: () => void
  onReact: (emoji: string) => void
}

export function MessageBubble({
  message,
  mine,
  showAuthor,
  replyTo,
  channel,
  selected,
  selectionMode,
  menuOpen,
  actions,
  onReupload,
  chatId,
  hasPlus,
}: {
  message: Message
  mine: boolean
  showAuthor: boolean
  replyTo?: Message
  channel?: boolean
  selected: boolean
  selectionMode: boolean
  menuOpen: boolean
  actions: BubbleActions
  onReupload?: (file: File) => Promise<void>
  chatId: string
  hasPlus: boolean
}) {
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  if (message.kind === 'service') {
    return (
      <div className="flex justify-center py-1">
        <span className="glass rounded-full px-3 py-1 text-xs font-medium text-muted-foreground">{message.text}</span>
      </div>
    )
  }

  const author = people[message.authorId]

  return (
    <div className={cn('animate-rise flex items-start gap-2', mine ? 'flex-row-reverse' : 'flex-row', menuOpen && 'relative z-30')}>
      {selectionMode ? (
        <button
          type="button"
          onClick={actions.onSelect}
          aria-label={selected ? 'Снять выделение' : 'Выделить сообщение'}
          className="mt-2 shrink-0 text-primary"
        >
          {selected ? <CheckCircle2 className="size-5" fill="currentColor" stroke="var(--background)" /> : <Circle className="size-5 opacity-50" />}
        </button>
      ) : null}

      <div className={cn('flex max-w-[82%] flex-col gap-1 sm:max-w-[70%]', mine ? 'items-end' : 'items-start')}>
        <div
          role="button"
          tabIndex={0}
          onClick={selectionMode ? actions.onSelect : undefined}
          onPointerDown={() => {
            if (selectionMode) return
            if (holdTimer.current) clearTimeout(holdTimer.current)
            holdTimer.current = setTimeout(() => {
              actions.onToggleMenu()
              holdTimer.current = null
            }, 500)
          }}
          onPointerUp={() => {
            if (holdTimer.current) clearTimeout(holdTimer.current)
            holdTimer.current = null
          }}
          onPointerLeave={() => {
            if (holdTimer.current) clearTimeout(holdTimer.current)
            holdTimer.current = null
          }}
          onPointerCancel={() => {
            if (holdTimer.current) clearTimeout(holdTimer.current)
            holdTimer.current = null
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              selectionMode ? actions.onSelect() : actions.onToggleMenu()
            }
          }}
          onContextMenu={(e) => {
            e.preventDefault()
            if (!menuOpen) actions.onToggleMenu()
          }}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          className={cn(
            'relative rounded-3xl px-3.5 pt-2 pb-1.5 text-left text-[15px] leading-relaxed transition-transform duration-200 active:scale-[0.98]',
            mine
              ? 'rounded-br-lg bg-bubble-out text-bubble-out-foreground shadow-lg shadow-primary/20'
              : 'glass-strong rounded-bl-lg',
            selected && 'ring-2 ring-primary ring-offset-2 ring-offset-transparent',
          )}
        >
          {showAuthor && author ? (
            <span className="block text-[13px] font-semibold text-primary">{author.name}</span>
          ) : null}

          {message.pinned ? (
            <span className={cn('flex items-center gap-1 text-[11px] font-medium', mine ? 'opacity-80' : 'text-muted-foreground')}>
              <Pin aria-hidden className="size-3 rotate-45" /> Закреплено
            </span>
          ) : null}

          {replyTo ? (
            <span
              className={cn(
                'my-1 block rounded-xl border-l-[3px] px-2.5 py-1 text-[13px]',
                mine ? 'border-bubble-out-foreground/70 bg-bubble-out-foreground/15' : 'border-primary bg-primary/10',
              )}
            >
              <span className="block font-semibold">{people[replyTo.authorId]?.name ?? 'Сообщение'}</span>
              <span className="line-clamp-1 opacity-80">{previewText(replyTo)}</span>
            </span>
          ) : null}

          <MessageBody message={message} mine={mine} onReupload={onReupload} onPollVote={actions.onVote} chatId={chatId} hasPlus={hasPlus} />

          <span className={cn('float-right mt-1.5 ml-3 flex items-center gap-1 text-[11px] tabular-nums', mine ? 'opacity-80' : 'text-muted-foreground')}>
            {channel && message.views ? (
              <>
                <Eye aria-hidden className="size-3" />
                <span className="mr-1">{message.views.toLocaleString('ru-RU')}</span>
              </>
            ) : null}
            {message.edited ? 'изм. ' : null}
            {message.time}
            {mine && message.status ? <MessageStatusIcon status={message.status} inverted /> : null}
          </span>
        </div>

        {message.reactions && message.reactions.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {message.reactions.map((r) => (
              <button
                key={r.emoji}
                type="button"
                onClick={() => actions.onReact(r.emoji)}
                aria-pressed={!!r.mine}
                aria-label={`Реакция ${r.emoji}, ${r.count}`}
                className={cn(
                  'flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums transition',
                  r.mine ? 'bg-primary text-primary-foreground' : 'glass',
                )}
              >
                <span aria-hidden>{r.emoji}</span>
                {r.count}
              </button>
            ))}
          </div>
        ) : null}

        {menuOpen ? <MessageMenu message={message} actions={actions} mine={mine} /> : null}
      </div>
    </div>
  )
}

function MessageBody({ message, mine, onReupload, onPollVote, chatId, hasPlus }: { message: Message; mine: boolean; onReupload?: (file: File) => Promise<void>; onPollVote: (pollId: string, optionId: string) => void; chatId: string; hasPlus: boolean }) {
  const [playing, setPlaying] = useState(false)
  const [transcript, setTranscript] = useState<string | null>(message.attachment?.transcript ?? null)
  const [transcribing, setTranscribing] = useState(false)
  const [transcriptionError, setTranscriptionError] = useState<string | null>(null)
  const [translatedText, setTranslatedText] = useState<string | null>(null)
  const [translating, setTranslating] = useState(false)
  const [translationError, setTranslationError] = useState<string | null>(null)
  useEffect(() => setTranscript(message.attachment?.transcript ?? null), [message.id, message.attachment?.transcript])
  useEffect(() => { setTranslatedText(null); setTranslationError(null) }, [message.id, message.text])
  async function translateMessage() {
    if (translating) return
    if (!hasPlus) { openPlusGate('Перевод сообщений'); return }
    setTranslating(true)
    setTranslationError(null)
    try {
      const targetLanguage = (navigator.language || 'ru').split('-')[0].toLowerCase()
      const response = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId, messageId: message.id, targetLanguage }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        if (response.status === 403 && data.code === 'PLUS_REQUIRED') { openPlusGate('Перевод сообщений'); return }
        throw new Error(data.error || 'Не удалось перевести сообщение')
      }
      setTranslatedText(typeof data.translatedText === 'string' ? data.translatedText : '')
    } catch (error) {
      setTranslationError(error instanceof Error ? error.message : 'Не удалось перевести сообщение')
    } finally {
      setTranslating(false)
    }
  }
  async function transcribeVoice() {
    if (transcribing) return
    setTranscribing(true)
    setTranscriptionError(null)
    try {
      const response = await fetch('/api/voice/transcribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chatId, messageId: message.id }) })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) { if (response.status === 403 && data.code === 'PLUS_REQUIRED') { openPlusGate('Расшифровка голосовых сообщений'); return } throw new Error(data.error || 'Не удалось расшифровать голосовое сообщение') }
      setTranscript(typeof data.transcript === 'string' ? data.transcript : '')
    } catch (error) {
      setTranscriptionError(error instanceof Error ? error.message : 'Не удалось расшифровать голосовое сообщение')
    } finally {
      setTranscribing(false)
    }
  }
  const [speed, setSpeed] = useState(1)
  const [voted, setVoted] = useState<number[]>(() => message.poll?.options.map((option,index)=>option.mine?index:-1).filter(index=>index>=0) ?? [])
  const reuploadInputRef = useRef<HTMLInputElement>(null)
  const [reuploading, setReuploading] = useState(false)
  const [reuploadError, setReuploadError] = useState<string | null>(null)

  if (message.attachment?.expired) {
    const attachmentType = message.attachment.type
    const accept = attachmentType === 'image' ? 'image/*' : attachmentType === 'video' ? 'video/*' : attachmentType === 'file' ? '*/*' : 'audio/*'
    return (
      <span className="flex min-w-56 flex-col gap-2 py-2">
        <span className="text-sm font-semibold">Вложение больше не хранится</span>
        <span className="text-xs opacity-75">Cloudinary удалил файл по истечении 30 дней. Сообщение и его дата сохранены.</span>
        {mine && onReupload ? (
          <span>
            <input
              ref={reuploadInputRef}
              type="file"
              accept={accept}
              className="hidden"
              onChange={async (event) => {
                const input = event.currentTarget
                const file = input.files?.[0]
                if (!file) return
                setReuploadError(null)
                setReuploading(true)
                try {
                  await onReupload(file)
                } catch (error) {
                  setReuploadError(error instanceof Error ? error.message : 'Не удалось загрузить файл')
                } finally {
                  setReuploading(false)
                  input.value = ''
                }
              }}
            />
            <button
              type="button"
              disabled={reuploading}
              onClick={(event) => {
                event.stopPropagation()
                reuploadInputRef.current?.click()
              }}
              className="rounded-full bg-primary/12 px-3 py-1.5 text-xs font-semibold text-primary disabled:opacity-60"
            >
              {reuploading ? 'Загружаем…' : 'Загрузить файл снова'}
            </button>
            {reuploadError ? <span role="alert" className="mt-1 block text-xs text-destructive">{reuploadError}</span> : null}
          </span>
        ) : (
          <span className="text-xs opacity-75">Попросите отправителя загрузить файл повторно.</span>
        )}
      </span>
    )
  }

  if (message.attachment?.type === 'image') {
    return (
      <span className="block max-w-[min(70vw,420px)] py-1">
        <img
          src={cloudinaryDeliveryUrl(message.attachment.url, 'image')}
          alt="Фото"
          loading="lazy"
          decoding="async"
          className="max-h-80 w-full rounded-2xl object-cover"
        />
        <a href={message.attachment.url} download={message.attachment.name} target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()} className="mt-2 inline-flex text-xs font-semibold text-primary underline underline-offset-2">Скачать фото</a>
        {message.text ? <span className="mt-1 block text-sm">{renderMessageText(message.text)}</span> : null}
      </span>
    )
  }

  if (message.attachment?.type === 'video') {
    return (
      <span className="block w-[min(70vw,420px)] py-1">
        <video
          src={cloudinaryDeliveryUrl(message.attachment.url, 'video')}
          controls
          playsInline
          preload="metadata"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          className="max-h-80 w-full rounded-2xl bg-black"
        />
        {message.text ? <span className="mt-1 block text-sm">{renderMessageText(message.text)}</span> : null}
        <a href={message.attachment.url} download={message.attachment.name} target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()} className="mt-2 inline-flex text-xs font-semibold text-primary underline underline-offset-2">Скачать видео</a>
      </span>
    )
  }

  if (message.attachment?.type === 'audio') {
    return (
      <span className="block min-w-56 py-1">
        <audio
          src={message.attachment.url}
          controls
          preload="metadata"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          className="max-w-full"
        />
        {message.text ? <span className="mt-1 block text-sm">{renderMessageText(message.text)}</span> : null}
        {transcript ? <span className="mt-3 block rounded-2xl bg-primary/8 p-3 text-sm"><span className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-primary"><Languages aria-hidden className="size-3.5"/>Расшифровка</span><span className="whitespace-pre-wrap">{renderMessageText(transcript)}</span></span> : null}
        {!mine && !transcript && chatId ? <button type="button" disabled={transcribing} onClick={e=>{e.stopPropagation();if(!hasPlus){openPlusGate('Расшифровка голосовых сообщений');return}void transcribeVoice()}} className="mt-2 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/15 disabled:opacity-60">{transcribing ? <Loader2 className="size-3.5 animate-spin"/> : <Languages className="size-3.5"/>}{transcribing ? 'Расшифровываем…' : 'Расшифровать'}</button> : null}
        {transcriptionError ? <span role="alert" className="mt-2 block text-xs text-destructive">{transcriptionError}</span> : null}
        <a href={message.attachment.url} download={message.attachment.name} target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()} className="mt-2 inline-flex text-xs font-semibold text-primary underline underline-offset-2">Скачать аудио</a>
      </span>
    )
  }

  if (message.attachment?.type === 'file') {
    return <a href={message.attachment.url} download={message.attachment.name} target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()} className="flex min-w-56 items-center gap-3 rounded-2xl bg-foreground/5 p-3 transition hover:bg-foreground/10">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><FileText aria-hidden className="size-5"/></span>
      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{message.attachment.name}</span><span className="mt-0.5 block text-xs text-muted-foreground">{(message.attachment.bytes/1024/1024).toFixed(2)} МБ · Скачать</span></span>
    </a>
  }

  if (message.kind === 'file' && message.file) {
    return (
      <span className="flex items-center gap-3 py-1">
        <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-2xl', mine ? 'bg-bubble-out-foreground/20' : 'bg-primary text-primary-foreground')}>
          <FileText aria-hidden className="size-5" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{message.file.name}</span>
          <span className={cn('block text-xs', mine ? 'opacity-80' : 'text-muted-foreground')}>{message.file.size}</span>
        </span>
      </span>
    )
  }

  if (message.kind === 'voice' && message.voice) {
    return (
      <span className="flex items-center gap-2.5 py-1">
        <span
          role="button"
          tabIndex={0}
          aria-label={playing ? 'Пауза' : 'Воспроизвести'}
          onClick={(e) => {
            e.stopPropagation()
            setPlaying((p) => !p)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              e.stopPropagation()
              setPlaying((p) => !p)
            }
          }}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
        >
          {playing ? <Pause className="size-4.5" fill="currentColor" /> : <Play className="ml-0.5 size-4.5" fill="currentColor" />}
        </span>
        <span aria-hidden className="flex h-7 items-center gap-[2px]">
          {message.voice.bars.map((b, i) => (
            <span
              key={i}
              className={cn('w-[3px] rounded-full', playing && i < 12 ? 'bg-primary' : 'bg-foreground/30')}
              style={{ height: `${b * 100}%` }}
            />
          ))}
        </span>
        <span className="flex flex-col items-start text-xs text-muted-foreground">
          {message.voice.duration}
          <span
            role="button"
            tabIndex={0}
            aria-label={`Скорость ${speed}x`}
            onClick={(e) => {
              e.stopPropagation()
              setSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1))
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.stopPropagation()
                setSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1))
              }
            }}
            className="rounded-full bg-foreground/10 px-1.5 font-semibold text-foreground"
          >
            {speed}x
          </span>
        </span>
      </span>
    )
  }

  if (message.kind === 'poll' && message.poll) {
    const options = message.poll.options
    const total = options.reduce((n, o) => n + o.votes, 0)
    const pollClosed = !!message.poll.closesAt && new Date(message.poll.closesAt).getTime() <= Date.now()
    return (
      <span className="flex min-w-64 flex-col gap-2 py-1">
        <span className="font-semibold">{message.poll.question}</span>
        <span className="text-xs text-muted-foreground">{message.poll.isQuiz?'Викторина':message.poll.multipleAnswers?'Можно выбрать несколько вариантов':message.poll.anonymous===false?'Публичный опрос':'Анонимный опрос'} · {total} голосов</span>
        {message.poll.closesAt ? <span className="text-xs text-muted-foreground">{new Date(message.poll.closesAt).getTime() <= Date.now() ? 'Голосование завершено' : `До ${new Date(message.poll.closesAt).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'})}`}</span> : null}
        {message.poll.isQuiz && (message.poll.rewardCups || message.poll.rewardPercent || message.poll.rewardEmeralds) ? <span className="text-xs font-medium text-primary">Награда за правильный ответ: {[message.poll.rewardCups ? `${message.poll.rewardCups} кубков` : '',message.poll.rewardPercent ? `+${message.poll.rewardPercent}%` : '',message.poll.rewardEmeralds ? `${message.poll.rewardEmeralds} изумрудов` : ''].filter(Boolean).join(' · ')}</span> : null}
        {options.map((o, i) => {
          const pct = total ? Math.round((o.votes / total) * 100) : 0
          return (
            <span
              key={o.label}
              role="button"
              tabIndex={0}
              aria-pressed={voted.includes(i)}
              aria-disabled={pollClosed}
              onClick={(e) => {
                e.stopPropagation()
                if (pollClosed) return
                setVoted(prev=>message.poll?.multipleAnswers?(prev.includes(i)?prev.filter(x=>x!==i):[...prev,i]):[i])
                if (message.poll?.id && o.id) onPollVote(message.poll.id, o.id)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.stopPropagation()
                  if (pollClosed) return
                  setVoted(prev=>message.poll?.multipleAnswers?(prev.includes(i)?prev.filter(x=>x!==i):[...prev,i]):[i])
                  if (message.poll?.id && o.id) onPollVote(message.poll.id, o.id)
                }
              }}
              className={cn('relative overflow-hidden rounded-xl border border-border px-3 py-2 text-sm',pollClosed?'cursor-not-allowed opacity-65':'cursor-pointer transition hover:border-primary/40')}
            >
              {voted !== null ? (
                <span className="absolute inset-y-0 left-0 bg-primary/15 transition-all duration-500" style={{ width: `${pct}%` }} />
              ) : null}
              <span className="relative flex justify-between gap-3">
                <span className={cn(voted.includes(i) && 'font-semibold text-primary',message.poll?.isQuiz && voted.length>0 && o.correct && 'text-emerald-600 dark:text-emerald-400')}>{o.label}{message.poll?.isQuiz && voted.length>0 && o.correct ? ' · Верно' : ''}</span>
                {voted.length > 0 ? <span className="font-semibold tabular-nums">{pct}%</span> : null}
              </span>
            </span>
          )
        })}
      </span>
    )
  }

  return (
    <span className="flex flex-col items-start gap-2 text-pretty whitespace-pre-wrap">
      <span>{message.announcement ? <strong className="mb-1 block text-xs uppercase tracking-wide text-primary">Объявление</strong> : null}{renderMessageText(message.text)}</span>
      {message.text.trim() && message.kind !== 'service' ? (
        <span className="flex flex-col items-start gap-1">
          <button type="button" disabled={translating} onPointerDown={(event) => event.stopPropagation()} onPointerUp={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); if (translatedText !== null) setTranslatedText(null); else void translateMessage() }} className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary transition hover:bg-primary/15 disabled:opacity-60">
            {translating ? <Loader2 className="size-3.5 animate-spin" /> : <Languages className="size-3.5" />}
            {translating ? 'Переводим…' : translatedText !== null ? 'Скрыть перевод' : 'Перевести'}
          </button>
          {translatedText !== null ? <span className="block rounded-xl bg-primary/8 px-3 py-2 text-sm">{renderMessageText(translatedText)}</span> : null}
          {translationError ? <span role="alert" className="text-xs text-destructive">{translationError}</span> : null}
        </span>
      ) : null}
    </span>
  )
}

function renderMessageText(text: string) {
  const tokens = text.split(/(https?:\/\/[^\s]+|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g)
  return tokens.map((part,index)=>{
    if(/^https?:\/\//i.test(part)) return <a key={index} href={part} target="_blank" rel="noreferrer" className="break-all text-primary underline underline-offset-2">{part}</a>
    if(part.startsWith('**')&&part.endsWith('**')) return <strong key={index}>{part.slice(2,-2)}</strong>
    if(part.startsWith('`')&&part.endsWith('`')) return <code key={index} className="rounded bg-foreground/10 px-1 py-0.5 text-[0.92em]">{part.slice(1,-1)}</code>
    if(part.startsWith('*')&&part.endsWith('*')) return <em key={index}>{part.slice(1,-1)}</em>
    return part
  })
}

function MessageMenu({ message, actions, mine }: { message: Message; actions: BubbleActions; mine: boolean }) {
  const items = [
    { icon: Reply, label: 'Ответить', run: actions.onReply },
    ...(mine && !message.attachment && message.kind !== 'service' ? [{ icon: Pencil, label: 'Изменить', run: actions.onEdit }] : []),
    { icon: Copy, label: 'Скопировать', run: actions.onCopy },
    { icon: Bookmark, label: 'В избранное', run: actions.onSave },
    { icon: Forward, label: 'Переслать', run: actions.onForward },
    { icon: message.pinned ? PinOff : Pin, label: message.pinned ? 'Открепить' : 'Закрепить', run: actions.onPin },
    { icon: Forward, label: 'Выбрать', run: actions.onSelect },
    { icon: Trash2, label: 'Удалить', run: actions.onDelete, danger: true },
  ]
  return (
    <div role="menu" aria-label="Действия с сообщением" className="glass-strong animate-in fade-in zoom-in-95 flex w-60 flex-col overflow-hidden rounded-3xl duration-200">
      <div className="flex justify-between border-b border-border px-2 py-2">
        {quickReactions.map((emoji) => (
          <button
            key={emoji}
            type="button"
            role="menuitem"
            aria-label={`Реакция ${emoji}`}
            onClick={() => actions.onReact(emoji)}
            className="flex size-8 items-center justify-center rounded-full text-lg transition hover:scale-125 hover:bg-foreground/8"
          >
            {emoji}
          </button>
        ))}
      </div>
      {items.map(({ icon: Icon, label, run, danger }) => (
        <button
          key={label}
          type="button"
          role="menuitem"
          onClick={run}
          className={cn('flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition hover:bg-foreground/6', danger && 'text-destructive')}
        >
          <Icon aria-hidden className="size-4.5" />
          {label}
        </button>
      ))}
    </div>
  )
}
