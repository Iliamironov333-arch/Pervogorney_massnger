'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, ImagePlus, LoaderCircle, Paintbrush, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { openPlusGate } from '@/lib/pg/plus-gate'
import { useApp } from '../app-provider'
import { getThemeWallpaper, normalizeChatThemeKey, themePresets } from '@/lib/pg/theme-presets'

type Personalization = { wallpaperUrl: string | null; wallpaperKey: string | null }

async function uploadWallpaper(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Выберите изображение')
  if (file.size > 10 * 1024 * 1024) throw new Error('Размер изображения не должен превышать 10 МБ')
  const signatureResponse = await fetch('/api/uploads/signature', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resourceType: 'image', purpose: 'plus-wallpaper' }),
    cache: 'no-store',
  })
  const signature = await signatureResponse.json()
  if (!signatureResponse.ok) throw new Error(signature.error || 'Не удалось подготовить загрузку')
  const form = new FormData()
  form.append('file', file)
  form.append('backup', 'false')
  form.append('api_key', signature.apiKey)
  form.append('timestamp', String(signature.timestamp))
  form.append('folder', signature.folder)
  form.append('tags', signature.tags)
  form.append('signature', signature.signature)
  const response = await fetch(`https://api.cloudinary.com/v1_1/${signature.cloudName}/image/upload`, { method: 'POST', body: form })
  const uploaded = await response.json()
  if (!response.ok || !uploaded.secure_url) throw new Error(uploaded.error?.message || 'Не удалось загрузить изображение')
  return uploaded.secure_url as string
}

export function ChatPersonalizationPage({ chatId, chatTitle, onClose }: { chatId: string; chatTitle: string; onClose: () => void }) {
  const { appearance } = useApp()
  const [hasPlus, setHasPlus] = useState(false)
  const [personalization, setPersonalization] = useState<Personalization>({ wallpaperUrl: null, wallpaperKey: null })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let alive = true
    fetch(`/api/chats/${encodeURIComponent(chatId)}/personalization`, { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Не удалось загрузить оформление')
        if (alive) {
          setHasPlus(data.hasPlus === true)
          setPersonalization(data.personalization || { wallpaperUrl: null, wallpaperKey: null })
        }
      })
      .catch((reason) => { if (alive) setError(reason instanceof Error ? reason.message : 'Ошибка загрузки') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [chatId])

  async function save(next: Personalization) {
    if (!hasPlus) { openPlusGate('Персональные обои для личных чатов'); return }
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const response = await fetch(`/api/chats/${encodeURIComponent(chatId)}/personalization`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось сохранить оформление')
      setPersonalization(data.personalization || next)
      setNotice('Оформление сохранено')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Ошибка сохранения')
    } finally {
      setSaving(false)
    }
  }

  async function choosePreset(preset: { id: string }) {
    await save({ wallpaperUrl: null, wallpaperKey: preset.id })
  }

  async function chooseFile(file?: File) {
    if (!file) return
    if (!hasPlus) { openPlusGate('Персональные обои для личных чатов'); return }
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const wallpaperUrl = await uploadWallpaper(file)
      await save({ wallpaperUrl, wallpaperKey: null })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить обои')
      setSaving(false)
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function reset() {
    await save({ wallpaperUrl: null, wallpaperKey: null })
  }

  const rootTheme = typeof document !== 'undefined' ? document.documentElement.dataset.theme : undefined
  const effectiveTheme = appearance.theme === 'auto' || appearance.theme === 'custom'
    ? (rootTheme === 'dark' ? 'dark' : 'light')
    : appearance.theme
  const selectedTheme = normalizeChatThemeKey(personalization.wallpaperKey) ?? normalizeChatThemeKey(appearance.theme)
  const selectedWallpaper = getThemeWallpaper(selectedTheme, effectiveTheme)
  const selectedPreset = themePresets.find((preset) => preset.id === selectedTheme)
  const previewStyle = personalization.wallpaperUrl
    ? { backgroundImage: 'url("' + personalization.wallpaperUrl + '")', backgroundSize: 'cover', backgroundPosition: 'center' }
    : selectedWallpaper
      ? { backgroundImage: 'linear-gradient(rgba(0,0,0,.10), rgba(0,0,0,.10)), url("' + selectedWallpaper + '")', backgroundSize: 'cover', backgroundPosition: 'center' }
      : selectedPreset?.id === 'auto' ? { background: 'linear-gradient(135deg, var(--background), var(--foreground))' } : undefined

  return (
    <div className="fixed inset-0 z-[160] flex flex-col bg-background">
      <header className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3 pt-[max(env(safe-area-inset-top),0.75rem)]">
        <button type="button" onClick={onClose} aria-label="Назад в чат" className="rounded-full p-2 transition hover:bg-foreground/8"><ArrowLeft className="size-5" /></button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold">Персональное оформление</h1>
          <p className="truncate text-xs text-muted-foreground">{chatTitle}</p>
        </div>
        </header>

      <main className="no-scrollbar flex-1 overflow-y-auto px-4 py-5 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
        <div className="mx-auto flex max-w-2xl flex-col gap-5">
          <section className="overflow-hidden rounded-3xl border border-border bg-card">
            <div className="relative aspect-[16/9] overflow-hidden bg-muted">
              {previewStyle ? <div className="absolute inset-0 bg-cover bg-center" style={previewStyle} /> : <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-primary/20 via-background to-accent/20"><Paintbrush className="size-12 text-primary/70" /></div>}
              <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-white/20 bg-black/35 p-3 text-white shadow-xl backdrop-blur-md">
                <p className="text-xs opacity-80">Предпросмотр переписки</p>
                <div className="mt-2 flex justify-end"><span className="rounded-2xl rounded-br-md bg-white/90 px-3 py-2 text-sm text-slate-900">Привет! ✨</span></div>
                <div className="mt-2"><span className="inline-block rounded-2xl rounded-bl-md bg-black/45 px-3 py-2 text-sm">Как тебе новые обои?</span></div>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 p-4">
              <div><p className="font-semibold">Обои этого чата</p><p className="text-xs text-muted-foreground">Изменения видны только вам</p></div>
              <button type="button" disabled={loading || saving} onClick={() => {if(!hasPlus){openPlusGate('Персональные обои для личных чатов');return}void reset()}} className="rounded-full border border-border px-3 py-2 text-xs font-semibold disabled:opacity-40">Сбросить</button>
            </div>
          </section>

          {loading ? <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" /> Загружаем настройки…</div> : null}
          <section>
            <h2 className="mb-3 text-sm font-bold">Готовые варианты</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {themePresets.map((preset) => {
                const selected = selectedTheme === preset.id && !personalization.wallpaperUrl
                return <button key={preset.id} type="button" disabled={loading || saving} onClick={() => {if(!hasPlus){openPlusGate('Персональные обои для личных чатов');return}void choosePreset(preset)}} className={cn('overflow-hidden rounded-2xl border bg-card text-left transition active:scale-[0.98] disabled:opacity-45', selected ? 'border-primary ring-2 ring-primary/30' : 'border-border')}>
                  <span className="relative block aspect-[4/3] w-full rounded-2xl bg-cover bg-center" style={(() => { const wallpaper = getThemeWallpaper(preset.id, effectiveTheme); return wallpaper ? { backgroundImage: 'url("' + wallpaper + '")' } : { background: 'linear-gradient(135deg, var(--background), var(--foreground))' } })()}>{selected ? <span className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground"><Check className="size-4" /></span> : null}</span>
                  <span className="block px-3 py-2 text-sm font-semibold">{preset.label}</span>
                </button>
              })}
            </div>
          </section>

          <section className="rounded-3xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary"><ImagePlus className="size-5" /></span>
              <span className="min-w-0 flex-1"><span className="block font-semibold">Собственное изображение</span><span className="block text-xs text-muted-foreground">JPG, PNG или WebP · до 10 МБ</span></span>
              <button type="button" disabled={loading || saving} onClick={() => {if(!hasPlus){openPlusGate('Персональные обои для личных чатов');return}fileRef.current?.click()}} className="rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-40">Выбрать</button>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => void chooseFile(event.target.files?.[0])} />
            </div>
          </section>

          {saving ? <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" /> Сохраняем изменения…</p> : null}
          {notice ? <p role="status" className="rounded-xl bg-primary/10 px-3 py-2 text-sm text-primary">{notice}</p> : null}
          {error ? <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
          <p className="text-xs leading-relaxed text-muted-foreground">Это персональная настройка: собеседник не увидит выбранные вами обои и его собственное оформление не изменится.</p>
        </div>
      </main>
    </div>
  )
}
