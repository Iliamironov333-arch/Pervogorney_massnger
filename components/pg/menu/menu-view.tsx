'use client'

import { useMemo, useState } from 'react'
import { ArrowLeft, ChevronRight, Gem, Info, Lock, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useApp } from '../app-provider'
import { GlassCard, IconButton } from '../ui'
import { companyLeagues, gamesStores, menuCategories, type MenuCategory, type ShopProduct } from './menu-data'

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

      {category.id === 'games' ? <GamesShopView /> : null}
      {category.id === 'leagues' ? <LeagueDirectory /> : null}

      {category.restricted ? (
        <GlassCard className="flex items-start gap-3 p-4 text-sm leading-relaxed">
          <Lock aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
          <p>Раздел доступен только уполномоченным лицам. Права доступа назначаются через систему ролей.</p>
        </GlassCard>
      ) : null}
      {category.note && category.id !== 'leagues' && category.id !== 'games' ? (
        <GlassCard className="flex items-start gap-3 p-4 text-sm leading-relaxed">
          <Info aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
          <p>{category.note}</p>
        </GlassCard>
      ) : null}
      {category.id === 'agent' ? (
        <button type="button" onClick={onAgent} className="flex h-12 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition active:scale-[0.98]">
          Открыть чат с Agent
        </button>
      ) : null}
      {category.id !== 'games' && category.id !== 'leagues' ? (
        <GlassCard as="section" className="overflow-hidden">
          <ul className="divide-y divide-border">
            {category.items.map((item) => (
              <li key={item}>
                <div className={cn('flex items-center gap-3 px-5 py-3.5', category.restricted && 'opacity-60')}>
                  <span className="flex-1 font-medium">{item}</span>
                  <span className="rounded-full bg-foreground/8 px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">Скоро</span>
                </div>
              </li>
            ))}
          </ul>
        </GlassCard>
      ) : null}
    </>
  )
}

function LeagueDirectory() {
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState<string | null>('coal')
  const visible = companyLeagues.map((league) => ({
    ...league,
    levels: league.levels.filter((level) => `${level.name} ${level.cups ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())),
  })).filter((league) => !query.trim() || league.name.toLowerCase().includes(query.trim().toLowerCase()) || league.levels.length > 0)

  return (
    <section className="flex flex-col gap-3">
      <div className="glass glass-sheen rounded-3xl p-4">
        <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Ранговая система</p>
        <h2 className="mt-1 text-xl font-bold">Лиги и уровни</h2>
        <p className="mt-2 text-sm text-muted-foreground">Лиги расположены по порядку продвижения. Кубки показаны там, где порог читается на исходной схеме.</p>
        <div className="glass mt-3 flex h-11 items-center gap-2 rounded-full px-4">
          <Search className="size-4 text-muted-foreground" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Найти лигу или уровень" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
          {query ? <button type="button" onClick={() => setQuery('')} aria-label="Очистить поиск"><X className="size-4" /></button> : null}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {companyLeagues.map((league) => (
          <button key={league.id} type="button" onClick={() => { setExpanded(league.id); document.getElementById(`league-${league.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} className="glass glass-sheen rounded-2xl p-3 text-left">
            <span className="block text-xs text-muted-foreground">Ранг {league.rank}</span>
            <span className="mt-1 block text-sm font-semibold">{league.name}</span>
            <span className="mt-1 block text-xs text-muted-foreground">{league.levels.length} уровней</span>
          </button>
        ))}
      </div>
      {visible.map((league) => (
        <article id={`league-${league.id}`} key={league.id} className="glass glass-sheen scroll-mt-4 overflow-hidden rounded-3xl">
          <button type="button" onClick={() => setExpanded(expanded === league.id ? null : league.id)} aria-expanded={expanded === league.id} className="flex w-full items-center gap-3 p-4 text-left">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-sm font-bold text-primary">{league.rank}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{league.name}</span>
              <span className="block text-xs text-muted-foreground">{league.subtitle}</span>
            </span>
            <span className="text-xs text-muted-foreground">{league.levels.length} ур.</span>
            <ChevronRight className={cn('size-4 text-muted-foreground transition-transform', expanded === league.id && 'rotate-90')} />
          </button>
          {expanded === league.id ? (
            <ol className="divide-y divide-border border-t border-border/70">
              {league.levels.map((level, index) => (
                <li key={`${league.id}-${level.name}-${index}`} className="flex items-center gap-3 px-4 py-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-foreground/5 text-xs font-semibold text-muted-foreground">{index + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{level.name}</span>
                    {level.note ? <span className="mt-0.5 block text-xs text-muted-foreground">{level.note}</span> : null}
                  </span>
                  {level.cups !== undefined ? <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold tabular-nums text-primary">{level.cups.toLocaleString('ru-RU')} куб.</span> : <span className="text-xs text-muted-foreground">порог не указан</span>}
                </li>
              ))}
            </ol>
          ) : null}
        </article>
      ))}
      <p className="px-2 text-xs leading-relaxed text-muted-foreground">Некоторые подписи на фото размыты или обрезаны. Они отмечены примечаниями; дополнительные награды в каталог лиг не включены.</p>
    </section>
  )
}

function GamesShopView() {
  const [storeId, setStoreId] = useState('tolan')
  const [search, setSearch] = useState('')
  const selectedStore = gamesStores.find((store) => store.id === storeId) ?? gamesStores[0]
  const catalog = selectedStore.sharedCatalog
    ? gamesStores.find((store) => store.id === selectedStore.sharedCatalog)?.products ?? []
    : selectedStore.products
  const filtered = catalog.filter((product) =>
    `${product.name} ${product.category}`.toLowerCase().includes(search.trim().toLowerCase()),
  )
  const groups = filtered.reduce<Record<string, ShopProduct[]>>((result, product) => {
    ;(result[product.category] ??= []).push(product)
    return result
  }, {})

  return (
    <section className="flex flex-col gap-4">
      <div className="glass glass-sheen rounded-3xl p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Каталог товаров</p>
            <h2 className="mt-1 text-xl font-bold">Магазины Games</h2>
          </div>
          <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/12 text-primary"><Gem className="size-5" /></span>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">Все цены указаны в изумрудах. Выбери магазин, чтобы посмотреть его ассортимент.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {gamesStores.map((store) => {
          const active = store.id === storeId
          const count = store.sharedCatalog ? gamesStores.find((item) => item.id === store.sharedCatalog)?.products.length ?? 0 : store.products.length
          return (
            <button key={store.id} type="button" onClick={() => { setStoreId(store.id); setSearch('') }} aria-pressed={active}
              className={cn('glass glass-sheen flex min-h-20 flex-col items-start justify-between rounded-2xl p-3 text-left transition active:scale-[0.98]', active && 'border-primary/50 bg-primary/10 shadow-md shadow-primary/10')}>
              <span className="font-semibold">{store.name}</span>
              <span className="text-xs text-muted-foreground">{count} товаров{store.sharedCatalog ? ' · общий каталог' : ''}</span>
            </button>
          )
        })}
      </div>
      <div className="glass glass-sheen flex h-11 items-center gap-2 rounded-full px-4">
        <Search aria-hidden className="size-4 text-muted-foreground" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Найти товар или категорию" aria-label="Поиск товаров" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
        {search ? <button type="button" onClick={() => setSearch('')} aria-label="Очистить поиск"><X className="size-4" /></button> : null}
      </div>
      <div className="flex items-center justify-between px-1">
        <div><h3 className="text-lg font-bold">{selectedStore.name}</h3><p className="text-sm text-muted-foreground">{selectedStore.description}</p></div>
        <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{filtered.length} позиций</span>
      </div>
      {filtered.length === 0 ? <div className="glass rounded-2xl p-5 text-center text-sm text-muted-foreground">Ничего не найдено</div> : Object.entries(groups).map(([group, products]) => (
        <div key={group} className="flex flex-col gap-2">
          <h4 className="px-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">{group}</h4>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {products.map((product) => (
              <article key={product.id} className="glass glass-sheen flex items-center gap-3 rounded-2xl p-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Gem className="size-4.5" /></span>
                <div className="min-w-0 flex-1"><p className="font-semibold leading-snug">{product.name}</p><p className="mt-0.5 text-xs text-muted-foreground">{product.category}</p></div>
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1.5 text-sm font-bold tabular-nums text-primary">{product.price}<Gem className="size-3.5" /></span>
              </article>
            ))}
          </div>
        </div>
      ))}
      <div className="glass rounded-2xl p-3 text-xs leading-relaxed text-muted-foreground">Это каталог и витрины. Оформление покупок и списание изумрудов здесь пока не подключены.</div>
    </section>
  )
}
