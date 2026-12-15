'use client'

import { Bot, ClipboardList, House, Trophy, LayoutGrid, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { TabId } from '@/lib/pg/types'
import { useApp } from './app-provider'

const tabs: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: 'home', label: 'Главная', icon: House },
  { id: 'menu', label: 'Меню', icon: LayoutGrid },
  { id: 'agent', label: 'Agent', icon: Bot },
  { id: 'tasks', label: 'Задания', icon: ClipboardList },
  { id: 'leagues', label: 'Лиги', icon: Trophy },
]

export function BottomBar() {
  const { tab, setTab } = useApp()
  return (
    <nav aria-label="Основная навигация" className="pointer-events-none fixed inset-x-0 bottom-0 z-[120] flex justify-center px-3 pb-[max(env(safe-area-inset-bottom),0.55rem)]">
      <ul className="pg-bottom-nav glass-strong glass-sheen pointer-events-auto flex w-full max-w-xl items-center justify-between rounded-full p-1.5">
        {tabs.map(({ id, label, icon: Icon }) => {
          const active = tab === id
          return <li key={id} className="min-w-0 flex-1">
            <button type="button" onClick={() => setTab(id)} aria-current={active ? 'page' : undefined}
              className={cn('relative flex w-full flex-col items-center justify-center gap-1 rounded-full py-2 text-[10px] font-semibold transition-all duration-300', active ? 'bg-primary/13 text-primary' : 'text-muted-foreground hover:text-foreground')}>
              <Icon aria-hidden className={cn('size-[21px] transition-transform duration-300', active && 'scale-110')} strokeWidth={active ? 2.4 : 1.8}/>
              <span>{label}</span>
              {active ? <span className="absolute -bottom-0.5 h-0.5 w-4 rounded-full bg-primary"/> : null}
            </button>
          </li>
        })}
      </ul>
    </nav>
  )
}
