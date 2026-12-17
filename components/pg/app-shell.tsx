'use client'

import { useEffect, useState } from 'react'
import { AppProvider, useApp } from './app-provider'
import { AuthGate } from './auth-gate'
import { BottomBar } from './navigation'
import { MenuView, StandaloneSection } from './menu/menu-view'
import { HomeView, AgentView } from './home-view'
import { ProfileView } from './profile/profile-view'
import { SettingsView } from './settings/settings-view'

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready: () => void
        expand: () => void
        setHeaderColor?: (color: string) => void
        setBackgroundColor?: (color: string) => void
        disableVerticalSwipes?: () => void
      }
    }
  }
}

function Wallpaper() {
  const { appearance } = useApp()
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute -inset-8 bg-cover bg-center transition-[background-image,filter] duration-700" style={{ backgroundImage: 'var(--wallpaper)', filter: `blur(${appearance.wallpaperBlur}px)` }} />
      <div className="absolute inset-0" style={{ background: 'var(--wallpaper-tint)' }} />
      <div className="absolute inset-0 bg-foreground transition-opacity" style={{ opacity: appearance.wallpaperDim / 100 }} />
    </div>
  )
}

function Screens() {
  const { tab, setTab } = useApp()
  const [plusGate, setPlusGate] = useState<{ feature?: string } | null>(null)
  const [openStoreOnMenu, setOpenStoreOnMenu] = useState(false)

  useEffect(() => {
    // Preview-only Telegram Mini App: block every same-origin API request until the backend is intentionally connected.
    const originalFetch = window.fetch.bind(window)
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const requestUrl = typeof input === 'string'
        ? input
        : input instanceof Request
          ? input.url
          : input.toString()
      if (requestUrl.startsWith('/api/')) {
        return Response.json({ error: 'Сервер пока не подключён. Это предварительный режим Telegram Mini App.' }, { status: 503 })
      }
      return originalFetch(input, init)
    }
    return () => { window.fetch = originalFetch }
  }, [])

  useEffect(() => {
    const webApp = window.Telegram?.WebApp
    if (!webApp) return
    webApp.ready()
    webApp.expand()
    webApp.setHeaderColor?.('bg_color')
    webApp.setBackgroundColor?.('bg_color')
    webApp.disableVerticalSwipes?.()
  }, [])

  useEffect(() => {
    const handle = (event: Event) => setPlusGate((event as CustomEvent<{ feature?: string }>).detail || {})
    window.addEventListener('pg:plus-required', handle)
    return () => window.removeEventListener('pg:plus-required', handle)
  }, [])

  const openSubscription = () => { setPlusGate(null); setTab('menu'); setOpenStoreOnMenu(true) }

  return (
    <div className="relative isolate flex h-[100dvh] min-h-0 w-full overflow-hidden overscroll-none">
      <Wallpaper />
      <main className="relative h-full min-h-0 min-w-0 flex-1 overflow-hidden">
        <div key={tab} className="animate-rise h-full">
          {tab === 'home' && <HomeView />}
          {tab === 'agent' && <AgentView />}
          {tab === 'tasks' && <StandaloneSection section="tasks" />}
          {tab === 'leagues' && <StandaloneSection section="leagues" />}
          {tab === 'menu' && <MenuView openStoreOnMount={openStoreOnMenu} onStoreOpened={() => setOpenStoreOnMenu(false)} />}
          {tab === 'profile' && <ProfileView />}
          {tab === 'settings' && <SettingsView />}
        </div>
      </main>
      <BottomBar />
      {plusGate ? <div className="pg-backdrop-enter fixed inset-0 z-[240] flex items-center justify-center bg-black/55 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Подписка"><section className="pg-dialog-enter glass-strong glass-sheen w-full max-w-sm rounded-3xl border border-primary/20 p-5 shadow-2xl"><div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><span className="text-2xl">✦</span></div><h2 className="mt-4 text-center font-display text-xl font-bold">Первогорный PLUS</h2><p className="mt-2 text-center text-sm leading-relaxed text-muted-foreground">Оформите подписку, чтобы воспользоваться этой функцией.</p>{plusGate.feature ? <p className="mt-2 text-center text-xs text-muted-foreground">Функция: {plusGate.feature}</p> : null}<button type="button" onClick={openSubscription} className="mt-5 h-12 w-full rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition hover:brightness-110 active:scale-[0.99]">Перейти к подписке</button><button type="button" onClick={() => setPlusGate(null)} className="mt-2 h-10 w-full rounded-full border border-border text-sm font-medium text-muted-foreground transition hover:bg-foreground/5">Позже</button></section></div> : null}
    </div>
  )
}

export function AppShell() {
  return <AppProvider><AuthGate><Screens /></AuthGate></AppProvider>
}
