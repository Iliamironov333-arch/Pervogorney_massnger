'use client'

import { useEffect } from 'react'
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

  useEffect(() => {
    const webApp = window.Telegram?.WebApp
    if (!webApp) return
    webApp.ready()
    webApp.expand()
    webApp.setHeaderColor?.('bg_color')
    webApp.setBackgroundColor?.('bg_color')
    webApp.disableVerticalSwipes?.()
  }, [])

  return (
    <div className="relative isolate flex h-[100dvh] min-h-0 w-full overflow-hidden overscroll-none">
      <Wallpaper />
      <main className="relative h-full min-h-0 min-w-0 flex-1 overflow-hidden">
        <div key={tab} className="animate-rise h-full">
          {tab === 'home' && <HomeView />}
          {tab === 'agent' && <AgentView />}
          {tab === 'tasks' && <StandaloneSection section="tasks" />}
          {tab === 'leagues' && <StandaloneSection section="leagues" />}
          {tab === 'menu' && <MenuView />}
          {tab === 'profile' && <ProfileView />}
          {tab === 'settings' && <SettingsView />}
        </div>
      </main>
      <BottomBar />
    </div>
  )
}

export function AppShell() {
  return <AppProvider><AuthGate><Screens /></AuthGate></AppProvider>
}
