'use client'

import { useMemo, useState } from 'react'
import { ArrowLeft, ChevronRight, Info, Lock, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useApp } from '../app-provider'
import { GlassCard, IconButton } from '../ui'
import { menuCategories, type MenuCategory } from './menu-data'

export function MenuView() {
  const { chats, openChat, setTab } = useApp()
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const open = menuCategories.find((c) => c.id === openId) ?? null

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return menuCategories
    return menuCategories.filter(
      (c) => c.title.toLowerCase().includes(q) || c.items.some((i) => i.toLowerCase().includes(q)),
    )
  }, [query])

  const openAgent = () => {
    const agent = chats.find((c) => c.kind === 'agent')
    if (!agent) return
    setTab('chats')
    openChat(agent.id)
  }

  return (
    <div className="no-scrollbar h-full overflow-y-auto px-4 pt-[max(env(safe-area-inset-top),1.25rem)] pb-32 lg:px-10 lg:pb-10">
      <div className="mx-auto flex max-w-5xl flex-col gap-5">
        {open ? (
          <CategoryDetail category={open} onBack={() => setOpenId(null)} onAgent={openAgent} />
        ) : (
          <>
            <header className="flex flex-col gap-1 px-1">
              <h1 className="font-display text-3xl font-bold tracking-tight text-balance">Меню</h1>
              <p className="text-sm text-muted-foreground">Вся компания и её внутренние системы</p>
            </header>

            <div className="glass-strong glass-sheen flex h-12 items-center gap-2 rounded-full px-4">
              <Search aria-hidden className="size-4.5 text-muted-foreground" />
              <label htmlFor="menu-search" className="sr-only">
                Поиск по разделам
              </label>
              <input
                id="menu-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Поиск по разделам"
                className="h-full flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
              />
              {query ? (
                <IconButton label="Очистить поиск" onClick={() => setQuery('')} className="size-8">
                  <X className="size-4" />
                </IconButton>
              ) : null}
            </div>

            {filtered.length === 0 ? (
              <p className="glass mx-auto rounded-full px-4 py-2 text-sm text-muted-foreground">Ничего не найдено</p>
            ) : (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((c, i) => (
                  <li key={c.id} className="animate-rise" style={{ animationDelay: `${i * 30}ms` }}>
                    <button
                      type="button"
                      onClick={() => setOpenId(c.id)}
                      className="glass glass-sheen flex h-full w-full items-center gap-4 rounded-3xl p-4 text-left transition hover:-translate-y-0.5 active:scale-[0.98]"
                    >
                      <span
                        className={cn(
                          'flex size-12 shrink-0 items-center justify-center rounded-2xl shadow-md',
                          c.restricted ? 'bg-foreground/80 text-background' : 'bg-primary text-primary-foreground',
                        )}
                      >
                        <c.icon aria-hidden className="size-5.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 font-semibold">
                          {c.title}
                          {c.restricted ? <Lock aria-label="Ограниченный доступ" className="size-3.5 text-muted-foreground" /> : null}
                        </span>
                        <span className="block text-sm leading-snug text-muted-foreground">{c.description}</span>
                      </span>
                      <ChevronRight aria-hidden className="size-4.5 shrink-0 text-muted-foreground" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function CategoryDetail({ category, onBack, onAgent }: { category: MenuCategory; onBack: () => void; onAgent: () => void }) {
  return (
    <>
      <header className="flex items-center gap-3">
        <IconButton label="Назад в меню" onClick={onBack} className="glass">
          <ArrowLeft className="size-5" />
        </IconButton>
        <span className="flex size-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md">
          <category.icon aria-hidden className="size-5" />
        </span>
        <div className="min-w-0">
          <h1 className="font-display truncate text-2xl font-bold tracking-tight">{category.title}</h1>
          <p className="text-sm text-muted-foreground">{category.description}</p>
        </div>
      </header>

      {category.restricted ? (
        <GlassCard className="flex items-start gap-3 p-4 text-sm leading-relaxed">
          <Lock aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
          <p>Раздел доступен только уполномоченным лицам. Права доступа назначаются через систему ролей.</p>
        </GlassCard>
      ) : null}

      {category.note ? (
        <GlassCard className="flex items-start gap-3 p-4 text-sm leading-relaxed">
          <Info aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
          <p>{category.note}</p>
        </GlassCard>
      ) : null}

      {category.id === 'agent' ? (
        <button
          type="button"
          onClick={onAgent}
          className="flex h-12 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition active:scale-[0.98]"
        >
          Открыть чат с Agent
        </button>
      ) : null}

      <GlassCard as="section" className="overflow-hidden">
        <ul className="divide-y divide-border">
          {category.items.map((item) => (
            <li key={item}>
              <div className={cn('flex items-center gap-3 px-5 py-3.5', category.restricted && 'opacity-60')}>
                <span className="flex-1 font-medium">{item}</span>
                <span className="rounded-full bg-foreground/8 px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                  Скоро
                </span>
              </div>
            </li>
          ))}
        </ul>
      </GlassCard>
    </>
  )
}
