'use client'

import { Bookmark, Mountain, Sparkles } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { ChatKind, Tone } from '@/lib/pg/types'

const toneClass: Record<Tone, string> = {
  primary: 'bg-primary text-primary-foreground',
  accent: 'bg-accent text-accent-foreground',
  ink: 'bg-foreground/80 text-background',
}

export function Avatar({
  initials,
  tone,
  kind,
  size = 48,
  online,
  ring,
  className,
  src,
}: {
  initials: string
  tone: Tone
  kind?: ChatKind
  size?: number
  online?: boolean
  ring?: 'unseen' | 'seen'
  className?: string
  src?: string | null
}) {
  const content = src ? (
    <img src={src} alt="" className="size-full rounded-full object-cover" />
  ) : kind === 'saved' ? (
      <Bookmark aria-hidden className="size-[45%]" fill="currentColor" />
    ) : kind === 'agent' ? (
      <Sparkles aria-hidden className="size-[45%]" />
    ) : kind === 'channel' && initials === 'П' ? (
      <Mountain aria-hidden className="size-[48%]" />
    ) : (
      <span style={{ fontSize: size * 0.34 }} className="font-display font-semibold tracking-tight">
        {initials}
      </span>
    )

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 rounded-full',
        ring === 'unseen' && 'bg-gradient-to-tr from-primary to-accent p-0.5',
        ring === 'seen' && 'bg-foreground/15 p-0.5',
        className,
      )}
      style={{ width: size, height: size }}
    >
      <span
        className={cn(
          'flex size-full items-center justify-center rounded-full shadow-inner',
          ring && 'border-2 border-background',
          toneClass[tone],
        )}
      >
        {content}
      </span>
      {online ? (
        <span className="absolute right-0 bottom-0 size-3.5 rounded-full border-2 border-background bg-primary">
          <span className="sr-only">в сети</span>
        </span>
      ) : null}
    </span>
  )
}

export function IconButton({
  label,
  className,
  children,
  ...props
}: ComponentProps<'button'> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-10 items-center justify-center rounded-full text-foreground/80 transition hover:bg-foreground/8 hover:text-foreground active:scale-95 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-40',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border border-glass-border transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
        checked ? 'bg-primary' : 'bg-foreground/15',
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 size-6 rounded-full bg-background shadow-md transition-all duration-300 ease-[cubic-bezier(0.3,1.4,0.5,1)]',
          checked ? 'left-[calc(100%-1.625rem)] w-6' : 'left-0.5',
        )}
      />
    </button>
  )
}

export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2', className)}>
      <span className="flex size-8 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md">
        <Mountain aria-hidden className="size-4.5" strokeWidth={2.4} />
      </span>
      <span className="font-display text-lg font-bold tracking-tight">Первогорный</span>
    </span>
  )
}

export function GlassCard({
  className,
  children,
  as: Tag = 'div',
}: {
  className?: string
  children: ReactNode
  as?: 'div' | 'section' | 'article' | 'li'
}) {
  return <Tag className={cn('glass glass-sheen rounded-3xl', className)}>{children}</Tag>
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <h2 className="px-4 pb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
      {children}
    </h2>
  )
}

export function Badge({ count, muted }: { count: number; muted?: boolean }) {
  if (count <= 0) return null
  return (
    <span
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums',
        muted ? 'bg-foreground/25 text-background' : 'bg-primary text-primary-foreground',
      )}
    >
      {count > 99 ? '99+' : count}
    </span>
  )
}
