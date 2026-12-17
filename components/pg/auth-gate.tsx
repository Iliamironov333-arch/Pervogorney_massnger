'use client'

import { useEffect, useState, type ReactNode } from 'react'

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready?: () => void
        expand?: () => void
      }
    }
  }
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [telegramReady, setTelegramReady] = useState(false)
  const [checked, setChecked] = useState(false)

  useEffect(() => {
    const webApp = window.Telegram?.WebApp
    if (webApp) {
      webApp.ready?.()
      webApp.expand?.()
      setTelegramReady(true)
    }
    setChecked(true)
  }, [])

  if (!checked) return <div className="min-h-dvh bg-background" />

  if (!telegramReady) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-6 py-10 text-foreground">
        <section className="w-full max-w-sm rounded-3xl border border-border bg-card p-7 text-center shadow-xl">
          <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-3xl text-primary">⌁</div>
          <h1 className="mt-5 font-display text-2xl font-bold">Первогорный</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Это Telegram Mini App. Откройте приложение из Telegram — через кнопку запуска в нашем боте.
          </p>
        </section>
      </main>
    )
  }

  return <>{children}</>
}
