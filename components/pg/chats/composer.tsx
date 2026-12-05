'use client'

import { useRef, useState } from 'react'
import { Mic, Paperclip, Reply, SendHorizontal, X } from 'lucide-react'
import { people } from '@/lib/pg/data'
import type { Message } from '@/lib/pg/types'
import { IconButton } from '../ui'
import { previewText } from './chat-row'

export function Composer({
  initialDraft,
  replyTo,
  onCancelReply,
  onSend,
  onDraft,
}: {
  initialDraft: string
  replyTo: Message | null
  onCancelReply: () => void
  onSend: (text: string) => void
  onDraft: (text: string) => void
}) {
  const [text, setText] = useState(initialDraft)
  const ref = useRef<HTMLTextAreaElement>(null)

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
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        className="flex items-end gap-1 p-1.5"
      >
        <IconButton label="Прикрепить файл — этап 5" disabled>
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
          <IconButton label="Голосовое сообщение — этап 5" disabled>
            <Mic className="size-5" />
          </IconButton>
        )}
      </form>
    </div>
  )
}
