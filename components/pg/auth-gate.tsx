'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import { ArrowRight, LockKeyhole, Mail, ShieldCheck, Sparkles, UserRound } from 'lucide-react'
import { authClient } from '@/lib/auth/client'
import { BrandMark } from './ui'

export function AuthGate({ children }: { children: ReactNode }) {
  const { data: session, isPending } = authClient.useSession()
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result =
        mode === 'sign-up'
          ? await authClient.signUp.email({ name: name.trim(), email: email.trim(), password })
          : await authClient.signIn.email({ email: email.trim(), password })
      if (result.error) setError(result.error.message || 'Не удалось выполнить вход')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось связаться с сервером')
    } finally {
      setBusy(false)
    }
  }

  if (isPending) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-5">
        <div className="glass-strong glass-sheen flex items-center gap-3 rounded-3xl px-6 py-5 text-sm text-muted-foreground">
          <span className="size-2 animate-pulse rounded-full bg-primary" />
          Проверяем защищённую сессию…
        </div>
      </div>
    )
  }

  if (session?.user) return children

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-8">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-cover bg-center" style={{ backgroundImage: 'var(--wallpaper)' }} />
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10" style={{ background: 'var(--wallpaper-tint)' }} />
      <section className="glass-strong glass-sheen w-full max-w-md rounded-[2rem] p-6 shadow-2xl sm:p-8">
        <div className="mb-7 flex flex-col items-center gap-4 text-center">
          <BrandMark />
          <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <ShieldCheck className="size-7" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold sm:text-2xl">
              {mode === 'sign-in' ? 'С возвращением' : 'Создать аккаунт'}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Защищённый вход в мессенджер компании «Первогорный»
            </p>
          </div>
        </div>

        <div className="mb-5 grid grid-cols-2 rounded-full bg-foreground/5 p-1">
          <button type="button" onClick={() => { setMode('sign-in'); setError('') }} className={`rounded-full px-3 py-2.5 text-sm font-semibold transition ${mode === 'sign-in' ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground'}`}>
            Войти
          </button>
          <button type="button" onClick={() => { setMode('sign-up'); setError('') }} className={`rounded-full px-3 py-2.5 text-sm font-semibold transition ${mode === 'sign-up' ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground'}`}>
            Регистрация
          </button>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-3">
          {mode === 'sign-up' && (
            <label className="glass flex h-12 items-center gap-3 rounded-2xl px-4">
              <UserRound className="size-4.5 text-muted-foreground" />
              <input required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ваше имя" autoComplete="name" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
            </label>
          )}
          <label className="glass flex h-12 items-center gap-3 rounded-2xl px-4">
            <Mail className="size-4.5 text-muted-foreground" />
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Электронная почта" autoComplete="email" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          </label>
          <label className="glass flex h-12 items-center gap-3 rounded-2xl px-4">
            <LockKeyhole className="size-4.5 text-muted-foreground" />
            <input required minLength={8} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Пароль (не менее 8 символов)" autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          </label>
          {error && <p role="alert" className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
          <button disabled={busy} type="submit" className="mt-2 flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60">
            {busy ? 'Подождите…' : mode === 'sign-in' ? 'Войти в мессенджер' : 'Создать аккаунт'}
            {!busy && <ArrowRight className="size-4" />}
          </button>
        </form>

        <div className="mt-6 flex items-start gap-2 rounded-2xl bg-foreground/5 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
          Данные аккаунта защищены Neon Auth. Сообщения будут храниться отдельно в базе мессенджера.
        </div>
      </section>
    </main>
  )
}
