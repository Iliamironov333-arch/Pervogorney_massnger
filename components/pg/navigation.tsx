'use client'

import { useEffect, useState } from 'react'
import { LayoutGrid, MessageCircle, Settings, UserRound, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { TabId } from '@/lib/pg/types'
import { useApp } from './app-provider'
import { Avatar, Badge, BrandMark } from './ui'
import { people } from '@/lib/pg/data'
import { authClient } from '@/lib/auth/client'

export const tabs: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: 'chats', label: 'Чаты+', icon: MessageCircle },
  { id: 'menu', label: 'Меню', icon: LayoutGrid },
  { id: 'profile', label: 'Профиль', icon: UserRound },
  { id: 'settings', label: 'Настройки', icon: Settings },
]

export function BottomBar({ hidden }: { hidden?: boolean }) {
  const { tab, setTab, totalUnread } = useApp()
  return (
    <nav
      aria-label="Основная навигация"
      className={cn(
        'pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] transition-all duration-300 md:hidden',
        hidden && 'translate-y-full opacity-0',
      )}
    >
      <ul className="glass-strong glass-sheen pointer-events-auto flex w-full max-w-md items-center justify-between rounded-full p-1.5">
        {tabs.map(({ id, label, icon: Icon }) => {
          const active = tab === id
          return (
            <li key={id} className="flex-1">
              <button
                type="button"
                onClick={() => setTab(id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex w-full flex-col items-center gap-0.5 rounded-full py-1.5 text-[11px] font-medium transition-all duration-300',
                  active ? 'bg-primary/12 text-primary' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span className="relative">
                  <Icon
                    aria-hidden
                    className={cn('size-6 transition-transform duration-300', active && 'animate-pop')}
                    strokeWidth={active ? 2.4 : 1.9}
                  />
                  {id === 'chats' && totalUnread > 0 ? (
                    <span className="absolute -top-1.5 -right-3">
                      <Badge count={totalUnread} />
                    </span>
                  ) : null}
                </span>
                {label}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

export function SideRail() {
  const { tab, setTab, totalUnread } = useApp()
  const { data: session } = authClient.useSession()
  const me = people.me
  const [accountName, setAccountName] = useState(session?.user?.name || 'Профиль')
  const [accountAvatar, setAccountAvatar] = useState<string | null>(null)

  useEffect(() => {
    if (session?.user?.name) setAccountName(session.user.name)
    if (!session?.user?.id) return
    fetch('/api/profile', { cache: 'no-store' })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (data?.profile?.display_name) setAccountName(data.profile.display_name)
        setAccountAvatar(data?.profile?.avatar_url || null)
      })
      .catch(() => undefined)
  }, [session?.user?.id, session?.user?.name])

  const accountInitials = accountName.split(/\\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase() || 'П'
  return (
    <nav
      aria-label="Основная навигация"
      className="glass-strong z-30 hidden h-full shrink-0 flex-col items-center gap-2 border-y-0 border-l-0 py-5 md:flex md:w-20 xl:w-64 xl:items-stretch xl:px-4"
    >
      <div className="mb-4 flex justify-center xl:justify-start xl:px-2">
        <BrandMark className="[&>span:last-child]:hidden xl:[&>span:last-child]:inline" />
      </div>
      <ul className="flex flex-col gap-1">
        {tabs.map(({ id, label, icon: Icon }) => {
          const active = tab === id
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => setTab(id)}
                aria-current={active ? 'page' : undefined}
                aria-label={label}
                className={cn(
                  'relative flex w-full items-center gap-3 rounded-2xl p-3 text-sm font-medium transition-all duration-300',
                  active
                    ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/25'
                    : 'text-muted-foreground hover:bg-foreground/6 hover:text-foreground',
                )}
              >
                <Icon aria-hidden className="mx-auto size-6 xl:mx-0" strokeWidth={active ? 2.3 : 1.9} />
                <span className="hidden xl:inline">{label}</span>
                {id === 'chats' && totalUnread > 0 ? (
                  <span className="absolute top-1 right-1 xl:static xl:ml-auto">
                    <Badge count={totalUnread} />
                  </span>
                ) : null}
              </button>
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        onClick={() => setTab('profile')}
        className="mt-auto flex items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-foreground/6"
        aria-label="Открыть профиль"
      >
        <Avatar initials={accountInitials} tone={me.tone} size={40} src={accountAvatar} online className="mx-auto xl:mx-0" />
        <span className="hidden min-w-0 xl:block">
          <span className="block truncate text-sm font-semibold">{accountName}</span>
          <span className="block truncate text-xs text-muted-foreground">{me.position}</span>
        </span>
      </button>
    </nav>
  )
}
