'use client'

import { AppProvider, useApp } from './app-provider'
import { AuthGate } from './auth-gate'
import { BottomBar, SideRail } from './navigation'
import { ChatsView } from './chats/chats-view'
import { MenuView } from './menu/menu-view'
import { ProfileView } from './profile/profile-view'
import { SettingsView } from './settings/settings-view'

function Wallpaper() {
  const { appearance } = useApp()
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className="absolute -inset-8 bg-cover bg-center transition-[background-image,filter] duration-700"
        style={{ backgroundImage: 'var(--wallpaper)', filter: `blur(${appearance.wallpaperBlur}px)` }}
      />
      <div className="absolute inset-0" style={{ background: 'var(--wallpaper-tint)' }} />
      <div className="absolute inset-0 bg-foreground transition-opacity" style={{ opacity: appearance.wallpaperDim / 100 }} />
    </div>
  )
}

function Screens() {
  const { tab, activeChatId } = useApp()
  return (
    <div className="relative isolate flex h-dvh w-full overflow-hidden">
      <Wallpaper />
      <SideRail />
      <main className="relative h-full min-w-0 flex-1">
        <div key={tab} className="animate-rise h-full">
          {tab === 'chats' && <ChatsView />}
          {tab === 'menu' && <MenuView />}
          {tab === 'profile' && <ProfileView />}
          {tab === 'settings' && <SettingsView />}
        </div>
      </main>
      <BottomBar hidden={tab === 'chats' && activeChatId !== null} />
    </div>
  )
}

export function AppShell() {
  return (
    <AuthGate>
      <AppProvider>
        <Screens />
      </AppProvider>
    </AuthGate>
  )
}
