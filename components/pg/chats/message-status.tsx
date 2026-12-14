import { AlertCircle, Check, CheckCheck, Clock3 } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MessageStatus } from '@/lib/pg/types'

const labels: Record<MessageStatus, string> = {
  sending: 'Отправляется',
  sent: 'Отправлено',
  delivered: 'Доставлено',
  read: 'Прочитано',
  error: 'Ошибка отправки',
}

export function MessageStatusIcon({ status, inverted, readAt }: { status: MessageStatus; inverted?: boolean; readAt?: string | null }) {
  const cls = cn('size-4 shrink-0', !inverted && status === 'read' && 'text-primary')
  const label = status === 'read' && readAt ? `Прочитано ${new Date(readAt).toLocaleString('ru-RU', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}` : labels[status]
  if (status === 'sending') return <Clock3 aria-label={label} title={label} className={cn(cls, 'size-3.5')} />
  if (status === 'sent') return <Check aria-label={label} title={label} className={cls} />
  if (status === 'error') return <AlertCircle aria-label={label} title={label} className={cn(cls, 'text-destructive')} />
  return <CheckCheck aria-label={label} title={label} className={cn(cls, status === 'delivered' && 'opacity-70')} />
}
