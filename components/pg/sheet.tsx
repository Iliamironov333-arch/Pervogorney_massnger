'use client'

import { useEffect, useId, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { IconButton } from './ui'

export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <button
        type="button"
        aria-label="Закрыть"
        tabIndex={-1}
        onClick={onClose}
        className="animate-in fade-in absolute inset-0 bg-foreground/25 backdrop-blur-sm duration-300"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="glass-strong glass-sheen animate-in slide-in-from-bottom-8 fade-in relative flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-4xl duration-300 sm:rounded-4xl"
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 id={titleId} className="font-display text-lg font-bold">
            {title}
          </h2>
          <IconButton label="Закрыть" onClick={onClose} autoFocus>
            <X className="size-5" />
          </IconButton>
        </div>
        <div className="no-scrollbar overflow-y-auto px-3 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
          {children}
        </div>
      </div>
    </div>
  )
}
