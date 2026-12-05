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

export function MessageStatusIcon({ status, inverted }: { status: MessageStatus; inverted?: boolean }) {
  const cls = cn('size-4 shrink-0', !inverted && status === 'read' && 'text-primary')
  const label = labels[status]
  if (status === 'sending') return <Clock3 aria-label={label} className={cn(cls, 'size-3.5')} />
  if (status === 'sent') return <Check aria-label={label} className={cls} />
  if (status === 'error') return <AlertCircle aria-label={label} className={cn(cls, 'text-destructive')} />
  return <CheckCheck aria-label={label} className={cn(cls, status === 'delivered' && 'opacity-70')} />
}
