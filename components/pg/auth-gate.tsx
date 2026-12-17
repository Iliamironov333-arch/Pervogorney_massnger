'use client'

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react'
import { authClient } from '@/lib/auth/client'
import { BrandMark } from './ui'

declare global { interface Window { Telegram?: { WebApp?: { initData?: string } } } }

type AuthMethod = 'password' | 'email-code'
type PasswordMode = 'sign-in' | 'sign-up'

export function AuthGate({ children }: { children: ReactNode }) {
  const { data: session, isPending } = authClient.useSession()
  const [method, setMethod] = useState<AuthMethod | null>(null)
  const [passwordMode, setPasswordMode] = useState<PasswordMode>('sign-in')
  const [name, setName] = useState('')
  const [login, setLogin] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [repeatPassword, setRepeatPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [telegramState, setTelegramState] = useState<'checking' | 'browser' | 'linked' | 'needs-link' | 'conflict' | 'error'>('checking')
  const [telegramMessage, setTelegramMessage] = useState('')
  const attemptedIdentity = useRef<string | null>(null)

  useEffect(() => {
    if (isPending) return
    const initData = window.Telegram?.WebApp?.initData || ''
    const identity = session?.user?.id || 'anonymous'
    if (attemptedIdentity.current === identity) return
    attemptedIdentity.current = identity
    if (!initData) { setTelegramState('browser'); return }

    let active = true
    const bootstrap = async () => {
      if (session?.user) {
        const linkResponse = await fetch('/api/telegram/link', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ initData }), cache: 'no-store',
        })
        if (!linkResponse.ok) {
          const result = await linkResponse.json().catch(() => ({}))
          if (active) {
            setTelegramState(linkResponse.status === 409 ? 'conflict' : 'error')
            setTelegramMessage(result.error || 'Не удалось связать Telegram с аккаунтом.')
          }
          return
        }
      }

      const response = await fetch('/api/telegram/session', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData }), cache: 'no-store',
      })
      if (response.ok) {
        if (active) setTelegramState('linked')
        return
      }
      const result = await response.json().catch(() => ({}))
      if (active && response.status === 404) setTelegramState('needs-link')
      else if (active) {
        setTelegramState('error')
        setTelegramMessage(result.error || 'Не удалось подтвердить запуск Telegram.')
      }
    }

    bootstrap().catch((cause) => {
      if (!active) return
      setTelegramState('error')
      setTelegramMessage(cause instanceof Error ? cause.message : 'Не удалось связаться с сервером Telegram.')
    })
    return () => { active = false }
  }, [isPending, session?.user?.id])

  function chooseMethod(next: AuthMethod) {
    setMethod(next)
    setError('')
    setNotice('')
  }

  function goBack() {
    setMethod(null)
    setError('')
    setNotice('')
    setCodeSent(false)
    setOtp('')
  }

  async function completeTelegramLink() {
    const initData = window.Telegram?.WebApp?.initData || ''
    if (!initData) throw new Error('Откройте приложение через Telegram, чтобы завершить вход.')
    const linkResponse = await fetch('/api/telegram/link', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData }), cache: 'no-store',
    })
    const linkResult = await linkResponse.json().catch(() => ({}))
    if (!linkResponse.ok) throw new Error(linkResult.error || 'Не удалось связать аккаунт с Telegram.')
    const sessionResponse = await fetch('/api/telegram/session', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData }), cache: 'no-store',
    })
    const sessionResult = await sessionResponse.json().catch(() => ({}))
    if (!sessionResponse.ok) throw new Error(sessionResult.error || 'Не удалось создать защищённую сессию Telegram.')
  }

  async function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')

    if (passwordMode === 'sign-up' && password !== repeatPassword) {
      setError('Пароли не совпадают. Проверьте оба поля.')
      return
    }

    setBusy(true)
    try {
      if (passwordMode === 'sign-up') {
        const accountEmail = email.trim() || `${crypto.randomUUID()}@accounts.pervogorny.invalid`
        await authClient.signUp.email({
          name: name.trim(),
          email: accountEmail,
          password,
        })
        const loginResponse = await fetch('/api/auth/login-name', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ login: login.trim() }),
          cache: 'no-store',
        })
        const loginResult = await loginResponse.json().catch(() => ({}))
        if (!loginResponse.ok) throw new Error(loginResult.error || 'Не удалось сохранить логин')
        await completeTelegramLink()
      } else {
        const response = await fetch('/api/auth/name-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ login: login.trim(), password }),
          cache: 'no-store',
        })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Не удалось войти')
        await completeTelegramLink()
        window.location.reload()
        return
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось связаться с сервером')
    } finally {
      setBusy(false)
    }
  }

  async function sendEmailCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    try {
      await authClient.emailOtp.sendVerificationOtp({
        email: email.trim(),
        type: 'sign-in',
      })
      setCodeSent(true)
      setNotice('Код отправлен. Проверьте входящие письма и папку «Спам».')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось отправить код')
    } finally {
      setBusy(false)
    }
  }

  async function verifyEmailCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    try {
      await authClient.signIn.emailOtp({
        email: email.trim(),
        otp: otp.trim(),
      })
      if (name.trim()) {
        try {
          await authClient.updateUser({ name: name.trim() })
        } catch {
          setNotice('Вход выполнен. Имя можно будет указать позже в профиле.')
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось подтвердить код')
    } finally {
      setBusy(false)
    }
  }

  const isTelegram = typeof window !== 'undefined' && !!window.Telegram?.WebApp?.initData

  if (!isTelegram) return <main className="flex min-h-dvh items-center justify-center bg-background px-6 py-10 text-foreground"><section className="w-full max-w-sm rounded-3xl border border-border bg-card p-7 text-center shadow-xl"><BrandMark /><h1 className="mt-5 font-display text-2xl font-bold">Первогорный</h1><p className="mt-3 text-sm leading-relaxed text-muted-foreground">Это Telegram Mini App. Откройте приложение через кнопку запуска в нашем Telegram-боте.</p></section></main>

  if (isPending || (isTelegram && telegramState === 'checking')) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-5">
        <div className="glass-strong glass-sheen flex items-center gap-3 rounded-3xl px-6 py-5 text-sm text-muted-foreground">
          <span className="size-2 animate-pulse rounded-full bg-primary" />
          Проверяем защищённую сессию…
        </div>
      </div>
    )
  }

  if (isTelegram && (telegramState === 'error' || telegramState === 'conflict')) {
    return <main className="flex min-h-dvh items-center justify-center p-5"><section className="glass-strong w-full max-w-md rounded-3xl p-6 text-center"><BrandMark /><h1 className="mt-5 font-display text-xl font-bold">Не удалось войти через Telegram</h1><p className="mt-3 text-sm leading-relaxed text-muted-foreground">{telegramMessage || 'Проверьте запуск приложения и привязку аккаунта.'}</p><button type="button" onClick={() => window.location.reload()} className="mt-5 h-11 w-full rounded-full bg-primary text-sm font-semibold text-primary-foreground">Повторить проверку</button></section></main>
  }

  if (session?.user && isTelegram && telegramState === 'linked') return children
  if (!session?.user && telegramState === 'linked') return children

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-8">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-cover bg-center" style={{ backgroundImage: 'var(--wallpaper)' }} />
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10" style={{ background: 'var(--wallpaper-tint)' }} />

      <section className="glass-strong glass-sheen animate-rise w-full max-w-md rounded-[2rem] p-6 shadow-2xl transition-all duration-500 sm:p-8">
        <div className="mb-7 flex flex-col items-center gap-4 text-center">
          <BrandMark />
          <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            {method === 'password' ? <KeyRound className="size-7" /> : method === 'email-code' ? <Mail className="size-7" /> : <ShieldCheck className="size-7" />}
          </div>
          <div>
            <h1 className="font-display text-xl font-bold sm:text-2xl">
              {method === null
                ? 'Добро пожаловать'
                : method === 'password'
                  ? passwordMode === 'sign-in' ? 'Вход по паролю' : 'Создание аккаунта'
                  : codeSent ? 'Подтверждение почты' : 'Вход по почте'}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {method === null
                ? 'Выберите способ входа в корпоративную платформу «Первогорный»'
                : method === 'password'
                  ? 'Вход по логину и паролю.'
                  : codeSent
                    ? `Введите код, отправленный на ${email.trim()}`
                    : 'Получите одноразовый код на электронную почту'}
            </p>
          </div>
        </div>

        {method === null ? (
          <div key="method-choices" className="animate-rise flex flex-col gap-3">
            <button type="button" onClick={() => chooseMethod('password')} className="glass group flex min-h-[76px] items-center gap-4 rounded-2xl px-4 py-4 text-left transition-all duration-300 hover:-translate-y-0.5 hover:bg-primary/5 active:scale-[0.99]">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <LockKeyhole className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">Войти по паролю</span>
                <span className="mt-1 block text-xs text-muted-foreground">Логин и пароль</span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-1 group-hover:text-primary" />
            </button>

          </div>
        ) : (
          <div key={method === "password" ? "password-" + passwordMode : codeSent ? "email-verify" : "email-send"} className="animate-rise">
            <button type="button" onClick={goBack} className="mb-5 inline-flex items-center gap-2 rounded-full px-2 py-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground">
              <ArrowLeft className="size-4" />
              Выбрать другой способ
            </button>

            {method === 'password' ? (
              <>
                <div className="mb-5 grid grid-cols-2 rounded-full bg-foreground/5 p-1">
                  <button type="button" onClick={() => { setPasswordMode('sign-in'); setError('') }} className={`rounded-full px-3 py-2.5 text-sm font-semibold transition ${passwordMode === 'sign-in' ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground'}`}>
                    Войти
                  </button>
                  <button type="button" onClick={() => { setPasswordMode('sign-up'); setError('') }} className={`rounded-full px-3 py-2.5 text-sm font-semibold transition ${passwordMode === 'sign-up' ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground'}`}>
                    Регистрация
                  </button>
                </div>

                <form onSubmit={submitPassword} className="flex flex-col gap-3">
                  <label className="glass flex h-12 items-center gap-3 rounded-2xl px-4">
                    <UserRound className="size-4.5 text-muted-foreground" />
                    <input required minLength={4} maxLength={24} pattern="[A-Za-z0-9_]{4,24}" value={login} onChange={(e) => setLogin(e.target.value.toLowerCase())} placeholder="Логин" autoComplete="username" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
                  </label>
                  {passwordMode === 'sign-up' && (
                    <label className="glass flex h-12 items-center gap-3 rounded-2xl px-4">
                      <UserRound className="size-4.5 text-muted-foreground" />
                      <input required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ваше имя" autoComplete="name" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
                    </label>
                  )}
                  {passwordMode === 'sign-up' && (
                    <label className="glass flex h-12 items-center gap-3 rounded-2xl px-4">
                      <Mail className="size-4.5 text-muted-foreground" />
                      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Электронная почта (необязательно)" autoComplete="email" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
                    </label>
                  )}
                  <label className="glass flex h-12 items-center gap-3 rounded-2xl px-4">
                    <LockKeyhole className="size-4.5 text-muted-foreground" />
                    <input required minLength={8} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Пароль (не менее 8 символов)" autoComplete={passwordMode === 'sign-in' ? 'current-password' : 'new-password'} className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
                  </label>
                  {passwordMode === 'sign-up' && (
                    <label className="glass flex h-12 items-center gap-3 rounded-2xl px-4">
                      <CheckCircle2 className="size-4.5 text-muted-foreground" />
                      <input required minLength={8} type="password" value={repeatPassword} onChange={(e) => setRepeatPassword(e.target.value)} placeholder="Повторите пароль" autoComplete="new-password" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
                    </label>
                  )}
                  {error && <p role="alert" className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
                  <button disabled={busy} type="submit" className="mt-2 flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60">
                    {busy ? 'Подождите…' : passwordMode === 'sign-in' ? 'Войти в Первогорный' : 'Создать аккаунт'}
                    {!busy && <ArrowRight className="size-4" />}
                  </button>
                </form>
              </>
            ) : (
              <form onSubmit={codeSent ? verifyEmailCode : sendEmailCode} className="flex flex-col gap-3">
                {!codeSent ? (
                  <>
                    <label className="glass flex h-12 items-center gap-3 rounded-2xl px-4">
                      <Mail className="size-4.5 text-muted-foreground" />
                      <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Электронная почта" autoComplete="email" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
                    </label>
                    <label className="glass flex h-12 items-center gap-3 rounded-2xl px-4">
                      <UserRound className="size-4.5 text-muted-foreground" />
                      <input maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ваше имя (для нового аккаунта)" autoComplete="name" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
                    </label>
                  </>
                ) : (
                  <label className="glass flex h-12 items-center gap-3 rounded-2xl px-4">
                    <ShieldCheck className="size-4.5 text-muted-foreground" />
                    <input required inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="Код из письма" className="min-w-0 flex-1 bg-transparent text-sm tracking-[0.25em] outline-none placeholder:tracking-normal placeholder:text-muted-foreground" />
                  </label>
                )}
                {error && <p role="alert" className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
                {notice && <p role="status" className="rounded-2xl bg-primary/10 px-4 py-3 text-sm text-foreground">{notice}</p>}
                <button disabled={busy} type="submit" className="mt-2 flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60">
                  {busy ? 'Подождите…' : codeSent ? 'Подтвердить код и войти' : 'Отправить код'}
                  {!busy && <ArrowRight className="size-4" />}
                </button>
                {codeSent && (
                  <button type="button" disabled={busy} onClick={() => { setCodeSent(false); setOtp(''); setError(''); setNotice('') }} className="rounded-full px-4 py-2 text-xs font-medium text-muted-foreground transition hover:text-foreground">
                    Изменить адрес почты
                  </button>
                )}
              </form>
            )}
          </div>
        )}

        <div className="mt-6 flex items-start gap-2 rounded-2xl bg-foreground/5 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
          Телефон можно будет добавить позже в настройках. Данные аккаунта защищены Neon Auth.
        </div>
      </section>
    </main>
  )
}
