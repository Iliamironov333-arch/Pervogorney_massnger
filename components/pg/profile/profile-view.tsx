'use client'

import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import {
  Award,
  Bell,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  FileText,
  History,
  MessageSquareWarning,
  Pencil,
  QrCode,
  TrendingUp,
  Trophy,
} from 'lucide-react'
import { people, profile } from '@/lib/pg/data'
import { authClient } from '@/lib/auth/client'
import { Avatar, GlassCard, IconButton, SectionLabel, Switch } from '../ui'
import { Sheet } from '../sheet'

const publicFields = ['Имя', 'Аватар', 'Описание', 'Должность', 'Ранг', 'Лига', 'Статус'] as const

export function ProfileView() {
  const { data: session } = authClient.useSession()
  const [displayName, setDisplayName] = useState(session?.user?.name || 'Профиль')
  const [qr, setQr] = useState(false)
  const [editing, setEditing] = useState(false)
  const [status, setStatus] = useState(profile.status)
  const [bio, setBio] = useState(profile.bio)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (session?.user?.name) setDisplayName(session.user.name)
    fetch('/api/profile').then((r) => r.ok ? r.json() : null).then((data) => {
      if (data?.profile) {
        setDisplayName(data.profile.display_name || session?.user?.name || 'Профиль')
        setBio(data.profile.status_text || '')
      }
    }).catch(() => undefined)
  }, [session?.user?.id, session?.user?.name])

  async function toggleEdit() {
    if (!editing) { setEditing(true); return }
    setSaving(true)
    try {
      const response = await fetch('/api/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ displayName, statusText: bio }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось сохранить профиль')
      try { await authClient.updateUser({ name: displayName.trim() }) } catch { /* Profile API remains the display source. */ }
      setEditing(false)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка сохранения')
    } finally { setSaving(false) }
  }
  const [visible, setVisible] = useState<Record<string, boolean>>({
    Имя: true,
    Аватар: true,
    Описание: true,
    Должность: true,
    Ранг: true,
    Лига: false,
    Статус: true,
  })

  const leaguePct = Math.round((profile.league / profile.leaguesTotal) * 100)
  const cupsPct = Math.round((profile.cups / profile.cupsToNext) * 100)

  return (
    <div className="no-scrollbar h-full overflow-y-auto px-4 pt-[max(env(safe-area-inset-top),1.25rem)] pb-32 lg:px-10 lg:pb-10">
      <div className="mx-auto flex max-w-4xl flex-col gap-5">
        <GlassCard as="section" className="flex flex-col items-center gap-3 px-5 pt-8 pb-6 text-center sm:flex-row sm:items-center sm:gap-6 sm:text-left">
          <Avatar initials={(displayName || 'П').split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()} tone={people.me.tone} size={104} online />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl font-bold tracking-tight text-balance sm:text-3xl">{displayName}</h1>
            <p className="text-sm font-medium text-primary">{profile.username}</p>
            {editing ? (
              <div className="mt-3 flex flex-col gap-2">
                <label className="sr-only" htmlFor="pf-status">Статус</label>
                <input
                  id="pf-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="h-10 rounded-2xl border border-border bg-background/60 px-3 text-base outline-none focus:ring-2 focus:ring-ring"
                />
                <label className="sr-only" htmlFor="pf-bio">Описание</label>
                <textarea
                  id="pf-bio"
                  value={bio}
                  rows={2}
                  onChange={(e) => setBio(e.target.value)}
                  className="resize-none rounded-2xl border border-border bg-background/60 px-3 py-2 text-base leading-relaxed outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            ) : (
              <>
                <p className="mt-2 text-sm">{status}</p>
                <p className="mt-1 text-sm leading-relaxed text-pretty text-muted-foreground">{bio}</p>
              </>
            )}
          </div>
          <div className="flex gap-2 sm:flex-col">
            <button
              type="button"
              onClick={toggleEdit} disabled={saving}
              className="flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/25 transition active:scale-95"
            >
              <Pencil aria-hidden className="size-4" />
              {saving ? 'Сохраняем…' : editing ? 'Сохранить' : 'Изменить'}
            </button>
            <IconButton label="QR-код профиля" onClick={() => setQr(true)} className="glass">
              <QrCode className="size-5" />
            </IconButton>
          </div>
        </GlassCard>

        <section>
          <SectionLabel>Информация о сотруднике</SectionLabel>
          <div className="grid gap-3 md:grid-cols-2">
            <GlassCard className="flex flex-col gap-4 p-5">
              <Row label="Должность" value={profile.position} />
              <Row label="Профессия" value={profile.profession} />
              <Row label="Ранг" value={profile.rank} />
              <Row label="Дата вступления" value={profile.joined} />
              <Row label="Статус сотрудника" value={profile.employeeStatus} accent />
            </GlassCard>
            <GlassCard className="flex flex-col gap-5 p-5">
              <Meter
                icon={Trophy}
                label={`Лига ${profile.league} из ${profile.leaguesTotal}`}
                hint={`${leaguePct}% пути`}
                value={leaguePct}
              />
              <Meter
                icon={Award}
                label={`${profile.cups.toLocaleString('ru-RU')} кубков`}
                hint={`до следующей лиги ${profile.cupsToNext - profile.cups}`}
                value={cupsPct}
              />
              <Meter
                icon={TrendingUp}
                label={`Рабочий процент ${profile.workPercent}%`}
                hint={`Предупреждений: ${profile.warnings} из 3`}
                value={profile.workPercent}
              />
            </GlassCard>
          </div>
        </section>

        <section>
          <SectionLabel>Мои показатели</SectionLabel>
          <div className="grid grid-cols-3 gap-3">
            {[
              { value: profile.tasksDone, label: 'задач выполнено' },
              { value: profile.cupsEarned.toLocaleString('ru-RU'), label: 'кубков получено' },
              { value: profile.promotions, label: 'повышений' },
            ].map((s) => (
              <GlassCard key={s.label} className="flex flex-col gap-1 p-4">
                <span className="font-display text-2xl font-bold tabular-nums">{s.value}</span>
                <span className="text-xs leading-snug text-muted-foreground">{s.label}</span>
              </GlassCard>
            ))}
          </div>
        </section>

        <section>
          <SectionLabel>Мои разделы</SectionLabel>
          <GlassCard className="overflow-hidden">
            <ul className="divide-y divide-border">
              {[
                { icon: ClipboardList, label: 'Мои задачи' },
                { icon: CalendarDays, label: 'Мои мероприятия' },
                { icon: FileText, label: 'Мои документы' },
                { icon: Award, label: 'Мои достижения' },
                { icon: MessageSquareWarning, label: 'Мои обращения' },
                { icon: Bell, label: 'Мои уведомления' },
                { icon: History, label: 'История изменений' },
              ].map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-3 px-5 py-3.5">
                  <Icon aria-hidden className="size-5 text-primary" />
                  <span className="flex-1 font-medium">{label}</span>
                  <ChevronRight aria-hidden className="size-4.5 text-muted-foreground" />
                </li>
              ))}
            </ul>
          </GlassCard>
        </section>

        <section>
          <SectionLabel>Публичная часть профиля</SectionLabel>
          <GlassCard className="overflow-hidden">
            <p className="px-5 pt-4 pb-2 text-sm leading-relaxed text-muted-foreground">
              Выберите, что видят другие сотрудники. Приватные данные по умолчанию скрыты.
            </p>
            <ul className="divide-y divide-border">
              {publicFields.map((f) => (
                <li key={f} className="flex items-center justify-between px-5 py-3">
                  <span className="font-medium">{f}</span>
                  <Switch
                    label={`Показывать: ${f}`}
                    checked={visible[f]}
                    onChange={(v) => setVisible((p) => ({ ...p, [f]: v }))}
                  />
                </li>
              ))}
            </ul>
          </GlassCard>
        </section>
      </div>

      <Sheet open={qr} onClose={() => setQr(false)} title="QR-код профиля">
        <div className="flex flex-col items-center gap-4 pb-4 text-center">
          <div className="rounded-3xl bg-background p-5 shadow-inner">
            <QRCodeSVG value={`https://pervogorny.app/u/${profile.username.slice(1)}`} size={200} bgColor="transparent" fgColor="currentColor" className="text-foreground" />
          </div>
          <p className="font-display text-lg font-semibold">{displayName}</p>
          <p className="text-sm text-muted-foreground">Отсканируйте, чтобы открыть профиль {profile.username}</p>
        </div>
      </Sheet>
    </div>
  )
}

function Row({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={accent ? 'text-right font-semibold text-primary' : 'text-right font-semibold'}>{value}</span>
    </div>
  )
}

function Meter({ icon: Icon, label, hint, value }: { icon: typeof Trophy; label: string; hint: string; value: number }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Icon aria-hidden className="size-4.5 text-primary" />
        <span className="flex-1 text-sm font-semibold">{label}</span>
        <span className="text-xs text-muted-foreground">{hint}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-foreground/10" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className="h-full rounded-full bg-primary transition-all duration-700" style={{ width: `${Math.min(value, 100)}%` }} />
      </div>
    </div>
  )
}
