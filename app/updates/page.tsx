import Link from 'next/link'
import { changelog } from '@/lib/pg/changelog'

export default function UpdatesPage() {
  return (
    <main className="min-h-dvh bg-background px-4 py-8 text-foreground">
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-cover bg-center" style={{ backgroundImage: 'var(--wallpaper)' }} />
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10" style={{ background: 'var(--wallpaper-tint)' }} />
      <article className="glass-strong glass-sheen mx-auto max-w-3xl rounded-[2rem] p-6 sm:p-10">
        <Link href="/" className="inline-flex rounded-full px-3 py-2 text-sm text-primary transition hover:bg-primary/10">← Вернуться в мессенджер</Link>
        <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-primary">Первогорный · журнал версий</p>
        <h1 className="mt-2 font-display text-2xl font-bold sm:text-3xl">История обновлений</h1>
        <p className="mt-2 text-sm text-muted-foreground">Здесь публикуются изменения каждой выпущенной версии мессенджера.</p>
        <div className="mt-8 space-y-5">
          {changelog.map((release) => (
            <section key={release.version} className="glass rounded-3xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold">{release.title}</h2>
                <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">Версия {release.version}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{release.date}</p>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed">
                {release.items.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </section>
          ))}
        </div>
      </article>
    </main>
  )
}
