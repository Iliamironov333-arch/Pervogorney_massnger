'use client'

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronRight,
  Database,
  Info,
  Languages,
  Lock,
  Monitor,
  Palette,
  Globe,
  Image as ImageIcon,
  Video,
  Trash2,
  Smartphone,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MotionMode, ThemeId } from '@/lib/pg/types'
import { people } from '@/lib/pg/data'
import { authClient } from '@/lib/auth/client'
import { useApp } from '../app-provider'
import { SettingsSupport } from './settings-support'
import { Avatar, GlassCard, IconButton, SectionLabel, Switch } from '../ui'

type SectionId = 'appearance' | 'account' | 'notifications' | 'privacy' | 'devices' | 'data' | 'language' | 'about'

const sections: { id: SectionId; title: string; icon: LucideIcon; hint: string }[] = [
  { id: 'account', title: 'Аккаунт', icon: UserRound, hint: 'Имя, аватар, контакты, пароль' },
  { id: 'appearance', title: 'Оформление', icon: Palette, hint: 'Темы, цвета, анимации' },
  { id: 'notifications', title: 'Уведомления', icon: Bell, hint: 'Звук, вибрация, «Не беспокоить»' },
  { id: 'privacy', title: 'Приватность', icon: Lock, hint: 'Кто видит и кто пишет' },
  { id: 'devices', title: 'Устройства', icon: Smartphone, hint: 'Активные сеансы' },
  { id: 'data', title: 'Данные и память', icon: Database, hint: 'Кэш и автозагрузка' },
  { id: 'language', title: 'Язык', icon: Languages, hint: 'Русский' },
  { id: 'about', title: 'О приложении', icon: Info, hint: 'Версия 1.0 · Этап 1' },
]

export function SettingsView() {
  const { data: session } = authClient.useSession()
  const [accountName, setAccountName] = useState(session?.user?.name || 'Профиль')
  const [accountAvatar, setAccountAvatar] = useState<string | null>(null)
  const [active, setActive] = useState<SectionId | null>(null)
  const current = sections.find((s) => s.id === active)

  useEffect(() => {
    if (session?.user?.name) setAccountName(session.user.name)
    fetch('/api/profile').then((r) => r.ok ? r.json() : null).then((data) => { if (data?.profile?.display_name) setAccountName(data.profile.display_name); setAccountAvatar(data?.profile?.avatar_url || null) }).catch(() => undefined)
  }, [session?.user?.id, session?.user?.name])

  return (
    <div className="flex h-full">
      <aside
        className={cn(
          'no-scrollbar h-full w-full shrink-0 overflow-y-auto px-4 pt-[max(env(safe-area-inset-top),1.25rem)] pb-32 lg:block lg:w-80 lg:border-r lg:border-glass-border xl:w-96 lg:pb-10',
          active ? 'hidden' : 'block',
        )}
      >
        <h1 className="font-display px-1 pb-4 text-3xl font-bold tracking-tight">Настройки</h1>
        <GlassCard className="mb-4 flex items-center gap-3 p-4">
          <Avatar initials={(accountName || 'П').split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()} tone={people.me.tone} size={52} online src={accountAvatar} />
          <div className="min-w-0">
            <p className="truncate font-semibold">{accountName}</p>
            <p className="text-sm text-muted-foreground">{session?.user?.email || 'Ваш аккаунт'}</p>
          </div>
        </GlassCard>
        <GlassCard className="overflow-hidden">
          <ul className="divide-y divide-border">
            {sections.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setActive(s.id)}
                  aria-current={active === s.id ? 'page' : undefined}
                  className={cn(
                    'flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-foreground/5',
                    active === s.id && 'bg-primary/10',
                  )}
                >
                  <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                    <s.icon aria-hidden className="size-4.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{s.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">{s.hint}</span>
                  </span>
                  <ChevronRight aria-hidden className="size-4.5 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        </GlassCard>
      </aside>

      <section
        aria-label={current?.title ?? 'Оформление'}
        className={cn(
          'no-scrollbar h-full min-w-0 flex-1 overflow-y-auto px-4 pt-[max(env(safe-area-inset-top),1.25rem)] pb-32 lg:px-10 lg:pb-10',
          active ? 'block' : 'hidden lg:block',
        )}
      >
        <div key={active ?? 'appearance'} className="animate-rise mx-auto flex max-w-2xl flex-col gap-5">
          <header className="flex items-center gap-2">
            <IconButton label="Назад к настройкам" onClick={() => setActive(null)} className="glass lg:hidden">
              <ArrowLeft className="size-5" />
            </IconButton>
            <h2 className="font-display text-2xl font-bold tracking-tight">{current?.title ?? 'Оформление'}</h2>
          </header>
          <SectionBody id={active ?? 'appearance'} />
        </div>
      </section>
    </div>
  )
}

function SectionBody({ id }: { id: SectionId }) {
  switch (id) {
    case 'appearance': return <AppearanceSettings />
    case 'account': return <AccountSettings />
    case 'notifications': return <NotificationSettings />
    case 'privacy': return <PrivacySettings />
    case 'devices': return <DevicesSettings />
    case 'data': return <DataSettings />
    case 'language':
      return <LanguageSettings />
    case 'about':
      return <>
        <Group>
          <li className="flex items-center justify-between px-4 py-3"><span className="font-medium">Версия</span><span className="text-sm text-muted-foreground">1.4.0</span></li>
          <li><a href="/terms" className="flex items-center px-4 py-3.5 hover:bg-foreground/5"><span className="flex-1 font-medium">Правила использования</span><ChevronRight className="size-4.5 text-muted-foreground" /></a></li>
          <li><a href="/privacy" className="flex items-center px-4 py-3.5 hover:bg-foreground/5"><span className="flex-1 font-medium">Политика конфиденциальности</span><ChevronRight className="size-4.5 text-muted-foreground" /></a></li>
          <li><a href="/updates" className="flex items-center px-4 py-3.5 hover:bg-foreground/5"><span className="flex-1 font-medium">История обновлений</span><ChevronRight className="size-4.5 text-muted-foreground" /></a></li>
        </Group>
        <SettingsSupport />
      </>
  }
}

function LanguageSettings() {
  const [language, setLanguage] = useState('ru')
  useEffect(() => {
    let alive=true
    fetch('/api/account-settings',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{if(alive&&data?.settings?.language)setLanguage(data.settings.language)}).catch(()=>{try{setLanguage(localStorage.getItem('pervogorny:language')||'ru')}catch{}})
    return ()=>{alive=false}
  }, [])
  function choose(value: string) {
    setLanguage(value)
    try { localStorage.setItem('pervogorny:language', value) } catch {}
    void fetch('/api/account-settings',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({language:value})}).catch(()=>undefined)
  }
  return <Group label="Язык интерфейса">
    <li><button type="button" onClick={() => choose('ru')} className="flex w-full items-center justify-between px-4 py-4 text-left"><span><b>Русский</b><span className="block text-xs text-muted-foreground">Основной язык</span></span>{language === 'ru' ? <Check className="size-5 text-primary"/> : null}</button></li>
    <li><button type="button" onClick={() => choose('en')} className="flex w-full items-center justify-between px-4 py-4 text-left"><span><b>English</b><span className="block text-xs text-muted-foreground">English language preference</span></span>{language === 'en' ? <Check className="size-5 text-primary"/> : null}</button></li>
    {language === 'en' ? <li className="px-4 py-3 text-xs text-muted-foreground">English selected. Full translation of all application sections is being completed.</li> : null}
  </Group>
}

function DevicesSettings() {
  const { data: session } = authClient.useSession()
  const [devices,setDevices]=useState<Array<{id:string;createdAt:string;updatedAt:string;expiresAt:string;userAgent?:string|null;current:boolean}>>([])
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState<string|null>(null)
  async function load(){try{const r=await fetch('/api/devices',{cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Не удалось загрузить сеансы');setDevices(d.devices||[])}catch(e){setError(e instanceof Error?e.message:'Ошибка загрузки')}finally{setLoading(false)}}
  useEffect(()=>{void load()},[])
  async function revoke(id:string){setBusy(id);setError('');try{const r=await fetch('/api/devices',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({sessionId:id})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Не удалось завершить сеанс');setDevices(prev=>prev.filter(x=>x.id!==id))}catch(e){setError(e instanceof Error?e.message:'Ошибка завершения сеанса')}finally{setBusy(null)}}
  return <>
    <Group label="Активные устройства и сеансы">
      {loading?<li className="px-4 py-4 text-sm text-muted-foreground">Загружаем устройства…</li>:devices.length?devices.map(device=><li key={device.id} className="flex items-center gap-3 px-4 py-3">
        <Smartphone className="size-5 shrink-0 text-primary"/>
        <span className="min-w-0 flex-1"><span className="block font-medium">{device.current?'Это устройство':device.userAgent?.slice(0,90)||'Другой сеанс'}</span><span className="block text-xs text-muted-foreground">Создан: {new Date(device.createdAt).toLocaleString('ru-RU')} · до {new Date(device.expiresAt).toLocaleDateString('ru-RU')}</span></span>
        {device.current?<span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">Текущий</span>:<button type="button" disabled={busy===device.id} onClick={()=>void revoke(device.id)} className="rounded-full bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive disabled:opacity-50">{busy===device.id?'…':'Завершить'}</button>}
      </li>):<li className="px-4 py-4 text-sm text-muted-foreground">Активных сеансов не найдено.</li>}
      {error?<li role="alert" className="px-4 py-3 text-xs text-destructive">{error}</li>:null}
    </Group>
    <Group><li className="flex items-center justify-between gap-3 px-4 py-3"><span className="font-medium">Завершить текущий сеанс</span><button type="button" onClick={() => authClient.signOut()} className="rounded-full bg-destructive/10 px-3 py-2 text-sm text-destructive">Выйти</button></li></Group>
  </>
}

async function uploadProfileAsset(file: File, mediaType: 'image' | 'video', purpose: 'avatar' | 'profile-gallery' | 'profile-video'): Promise<string> {
  if (mediaType === 'image' && !file.type.startsWith('image/')) throw new Error('Выберите файл изображения')
  if (mediaType === 'video' && !file.type.startsWith('video/')) throw new Error('Выберите видеофайл')
  if (file.size > (mediaType === 'video' ? 50 : 10) * 1024 * 1024) throw new Error('Файл слишком большой для загрузки')
  const signatureResponse = await fetch('/api/uploads/signature', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resourceType: mediaType, purpose }), cache: 'no-store',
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
  const response = await fetch(`https://api.cloudinary.com/v1_1/${signature.cloudName}/${mediaType}/upload`, { method: 'POST', body: form })
  const uploaded = await response.json()
  if (!response.ok || !uploaded.secure_url) throw new Error(uploaded.error?.message || 'Не удалось загрузить аватар')
  return uploaded.secure_url as string
}
async function uploadProfileAvatar(file: File): Promise<string> {
  return uploadProfileAsset(file, 'image', 'avatar')
}

function AccountSettings() {
  const { data: session } = authClient.useSession()
  const [name, setName] = useState(session?.user?.name || '')
  const [description, setDescription] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [contactEmail, setContactEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [username, setUsername] = useState('user')
  const [profileVideoUrl, setProfileVideoUrl] = useState('')
  const [publicProfile, setPublicProfile] = useState(true)
  const [contactWebsite, setContactWebsite] = useState('')
  const [contactLocation, setContactLocation] = useState('')
  const [businessEnabled, setBusinessEnabled] = useState(false)
  const [businessHours, setBusinessHours] = useState('')
  const [quickRepliesText, setQuickRepliesText] = useState('')
  const [businessHasPlus, setBusinessHasPlus] = useState(false)
  const [gallery, setGallery] = useState<Array<{id:string;mediaUrl:string;mediaType:'image'|'video';caption:string}>>([])
  const [galleryBusy, setGalleryBusy] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [repeatPassword, setRepeatPassword] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetch('/api/profile').then((r) => r.ok ? r.json() : null).then((data) => {
      if (data?.profile) {
        setName(data.profile.display_name || session?.user?.name || '')
        setDescription(data.profile.status_text || '')
        setAvatarUrl(data.profile.avatar_url || null)
        setContactEmail(data.profile.contact_email || '')
        setPhone(data.profile.phone || '')
        setUsername(String(data.profile.username || '').replace(/^@/, ''))
        setProfileVideoUrl(data.profile.profile_video_url || '')
        setPublicProfile(data.profile.public_profile !== false)
        setContactWebsite(data.profile.contact_website || '')
        setContactLocation(data.profile.contact_location || '')
        setBusinessEnabled(data.profile.business_enabled === true)
        setBusinessHours(data.profile.business_hours || '')
        setQuickRepliesText(Array.isArray(data.profile.business_quick_replies) ? data.profile.business_quick_replies.map((item: {shortcut:string;text:string}) => `${item.shortcut} | ${item.text}`).join('\n') : '')
      }
    }).catch(() => undefined)
    fetch('/api/profile/gallery').then(r=>r.ok?r.json():null).then(data=>setGallery(Array.isArray(data?.items)?data.items:[])).catch(()=>undefined)
    fetch('/api/plus/settings',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>setBusinessHasPlus(data?.hasPlus===true)).catch(()=>setBusinessHasPlus(false))
  }, [session?.user?.id])

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setStatus('')
    try {
      const r = await fetch('/api/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ displayName: name, statusText: description, avatarUrl, contactEmail, phone, username, profileVideoUrl, publicProfile, contactWebsite, contactLocation, ...(businessHasPlus ? { businessEnabled, businessHours, businessQuickReplies: quickRepliesText.split('\n').map(line=>line.trim()).filter(Boolean).map(line=>{const separator=line.indexOf('|');return {shortcut:separator>=0?line.slice(0,separator).trim():'',text:separator>=0?line.slice(separator+1).trim():''}}) } : {}) }) })
      const data = await r.json()
      if (!r.ok) throw new Error(data.error || 'Не удалось сохранить')
      try { await authClient.updateUser({ name: name.trim() }) } catch {}
      setStatus('Профиль сохранён')
    } catch (e) { setStatus(e instanceof Error ? e.message : 'Ошибка сохранения') }
    finally { setBusy(false) }
  }

  async function changePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setStatus('')
    if (newPassword.length < 8 || newPassword !== repeatPassword) {
      setStatus(newPassword.length < 8 ? 'Пароль должен содержать не менее 8 символов' : 'Пароли не совпадают')
      setBusy(false); return
    }
    try {
      await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true })
      setCurrentPassword(''); setNewPassword(''); setRepeatPassword('')
      setStatus('Пароль изменён, другие сеансы завершены')
    } catch (e) { setStatus(e instanceof Error ? e.message : 'Не удалось изменить пароль') }
    finally { setBusy(false) }
  }

  return <>
    <Group label="Личные данные"><li className="p-4"><form onSubmit={saveProfile} className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Avatar initials={(name || 'П').split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()} tone={people.me.tone} size={64} src={avatarUrl} />
        <label className="flex-1 cursor-pointer rounded-2xl border border-border bg-background/50 px-4 py-3 text-sm font-semibold transition hover:bg-foreground/5">
          Изменить фотографию профиля
          <input type="file" accept="image/*" className="sr-only" onChange={async (event) => {
            const file = event.target.files?.[0]
            if (!file) return
            setBusy(true); setStatus('')
            try { setAvatarUrl(await uploadProfileAvatar(file)); setStatus('Фото загружено. Нажмите «Сохранить профиль», чтобы применить его.') }
            catch (error) { setStatus(error instanceof Error ? error.message : 'Не удалось загрузить фото') }
            finally { setBusy(false); event.target.value = '' }
          }} />
        </label>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-medium">Имя и фамилия<input required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className="h-11 rounded-xl border border-border bg-background/60 px-3" /></label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">Описание<textarea maxLength={240} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="rounded-xl border border-border bg-background/60 px-3 py-2" /></label>
      <p className="text-xs text-muted-foreground">Почта для входа: {session?.user?.email || 'Не указана'} · изменение адреса входа пока не поддерживается текущей интеграцией Neon Auth.</p>
      <label className="flex flex-col gap-1.5 text-sm font-medium">Почта для связи<input type="email" maxLength={254} value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="name@example.com" className="h-11 rounded-xl border border-border bg-background/60 px-3" /></label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">Телефон для связи<input type="tel" maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+7…" className="h-11 rounded-xl border border-border bg-background/60 px-3" /></label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">Имя пользователя для публичной ссылки<input value={username} onChange={e=>setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g,''))} minLength={4} maxLength={32} placeholder="например ilya_01" className="h-11 rounded-xl border border-border bg-background/60 px-3" /><span className="text-xs text-muted-foreground">Ссылка: /u/{username || 'username'} · 4–32 символа, латиница, цифры и _</span></label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">Сайт<input type="url" maxLength={300} value={contactWebsite} onChange={e=>setContactWebsite(e.target.value)} placeholder="https://example.com" className="h-11 rounded-xl border border-border bg-background/60 px-3" /></label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">Местоположение<input maxLength={120} value={contactLocation} onChange={e=>setContactLocation(e.target.value)} placeholder="Город или подразделение" className="h-11 rounded-xl border border-border bg-background/60 px-3" /></label>
      <div className="rounded-2xl border border-primary/20 bg-primary/[0.04] p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0"><p className="font-semibold">Инструменты бизнеса <span className="text-primary">· PLUS</span></p><p className="mt-1 text-xs text-muted-foreground">Часы работы и быстрые ответы для клиентов.</p></div>
          <input type="checkbox" aria-label="Включить бизнес-профиль" checked={businessEnabled} disabled={!businessHasPlus} onChange={e=>setBusinessEnabled(e.target.checked)} className="size-5 shrink-0 accent-primary" />
        </div>
        {businessHasPlus ? <div className="mt-4 flex flex-col gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-medium">Часы работы<textarea value={businessHours} onChange={e=>setBusinessHours(e.target.value)} maxLength={500} rows={3} placeholder={'Пн–Пт: 09:00–18:00\\nСб: 10:00–15:00\\nВс: выходной'} className="rounded-xl border border-border bg-background/60 px-3 py-2" /></label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">Быстрые ответы<textarea value={quickRepliesText} onChange={e=>setQuickRepliesText(e.target.value)} rows={4} placeholder={'!hello | Здравствуйте! Чем могу помочь?\\n!hours | Мы работаем с 09:00 до 18:00.'} className="rounded-xl border border-border bg-background/60 px-3 py-2 font-mono text-xs" /><span className="text-xs text-muted-foreground">Один ответ на строку: команда, затем символ | и текст. До 20 ответов.</span></label>
        </div> : <p className="mt-3 text-xs text-muted-foreground">Эти инструменты доступны при активной подписке Первогорный PLUS.</p>}
      </div>
      <ToggleRow label="Публичный профиль" checked={publicProfile} onChange={setPublicProfile} />
      <label className="flex flex-col gap-1.5 text-sm font-medium">Видео профиля
        <input type="file" accept="video/*" className="block w-full text-sm" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;setBusy(true);setStatus('');try{setProfileVideoUrl(await uploadProfileAsset(file,'video','profile-video'));setStatus('Видео загружено. Сохраните профиль, чтобы применить.')}catch(err){setStatus(err instanceof Error?err.message:'Не удалось загрузить видео')}finally{setBusy(false);e.target.value=''}}}/>
        {profileVideoUrl?<video src={profileVideoUrl} controls playsInline className="mt-2 max-h-48 w-full rounded-xl bg-black"/>:null}
      </label>
      <button disabled={busy} className="h-11 rounded-full bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? 'Сохраняем…' : 'Сохранить профиль'}</button>
    </form></li></Group>
    <Group label="Галерея профиля"><li className="p-4">
      <div className="mb-3 flex items-center justify-between"><p className="text-sm text-muted-foreground">До 30 фотографий и видео</p><label className="cursor-pointer rounded-full bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground">Добавить медиа<input type="file" accept="image/*,video/*" multiple className="sr-only" onChange={async e=>{const files=Array.from(e.target.files||[]);if(!files.length)return;setGalleryBusy(true);setStatus('');try{for(const file of files.slice(0,30-gallery.length)){const type=file.type.startsWith('video/')?'video':'image';const url=await uploadProfileAsset(file,type,'profile-gallery');const response=await fetch('/api/profile/gallery',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mediaUrl:url,mediaType:type})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Не удалось добавить медиа');setGallery(prev=>[data.item,...prev])}setStatus('Материалы добавлены в галерею')}catch(err){setStatus(err instanceof Error?err.message:'Ошибка загрузки галереи')}finally{setGalleryBusy(false);e.target.value=''}}}/></label></div>
      {galleryBusy?<p className="mb-3 text-xs text-muted-foreground">Загружаем материалы…</p>:null}
      {gallery.length?<div className="grid grid-cols-3 gap-2">{gallery.map(item=><div key={item.id} className="relative overflow-hidden rounded-xl bg-foreground/5">{item.mediaType==='video'?<video src={item.mediaUrl} controls playsInline className="aspect-square w-full object-cover"/>:<img src={item.mediaUrl} alt="Материал профиля" className="aspect-square w-full object-cover"/>}<button type="button" aria-label="Удалить из галереи" onClick={async()=>{const r=await fetch('/api/profile/gallery',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:item.id})});if(r.ok)setGallery(prev=>prev.filter(x=>x.id!==item.id));else setStatus('Не удалось удалить материал')} } className="absolute top-1 right-1 flex size-7 items-center justify-center rounded-full bg-black/65 text-white"><Trash2 className="size-3.5"/></button></div>)}</div>:<p className="rounded-xl bg-foreground/5 p-4 text-sm text-muted-foreground">Галерея пока пуста. Добавьте первые фотографии или видео.</p>}
    </li></Group>
    <Group label="QR-код профиля"><li className="flex flex-col items-center gap-3 p-5 text-center">
      <div className="rounded-2xl bg-background p-3"><QRCodeSVG value={`${typeof window !== 'undefined' ? window.location.origin : 'https://pervogorny.app'}/u/${username}`} size={164} /></div>
      <div><p className="font-semibold">Ваш QR-код</p><p className="text-xs text-muted-foreground">Его можно показать, чтобы другие сотрудники открыли ваш профиль</p></div>
    </li></Group>
    <Group label="Изменить пароль"><li className="p-4"><form onSubmit={changePassword} className="flex flex-col gap-3">
      <input required type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Текущий пароль" className="h-11 rounded-xl border border-border bg-background/60 px-3 text-sm" />
      <input required minLength={8} maxLength={128} type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Новый пароль" className="h-11 rounded-xl border border-border bg-background/60 px-3 text-sm" />
      <input required minLength={8} maxLength={128} type="password" autoComplete="new-password" value={repeatPassword} onChange={(e) => setRepeatPassword(e.target.value)} placeholder="Повторите новый пароль" className="h-11 rounded-xl border border-border bg-background/60 px-3 text-sm" />
      <button disabled={busy} className="h-11 rounded-full bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? 'Сохраняем…' : 'Изменить пароль и завершить другие сеансы'}</button>
    </form></li></Group>
    {status && <p role="status" className={cn("rounded-2xl border px-4 py-3 text-sm font-medium", status.includes("Не удалось") || status.includes("Ошибка") || status.includes("не совпадают") || status.includes("должен") ? "border-destructive/25 bg-destructive/10 text-destructive" : "border-emerald-500/25 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200")}>{status}</p>}
    <Group label="Аккаунт"><li className="flex items-center justify-between px-4 py-3"><span className="font-medium">Выйти на этом устройстве</span><button type="button" onClick={() => authClient.signOut()} className="rounded-full bg-destructive/10 px-3 py-2 text-sm text-destructive">Выйти</button></li></Group>
  </>
}

const themes: { id: ThemeId; label: string; swatch: string }[] = [
  { id: 'light', label: 'Светлая', swatch: 'bg-[url(/images/wall-day.png)]' },
  { id: 'dark', label: 'Тёмная', swatch: 'bg-[url(/images/wall-night.png)]' },
  { id: 'auto', label: 'Авто', swatch: 'bg-[linear-gradient(135deg,var(--background)_50%,var(--foreground)_50%)]' },
  { id: 'brand', label: 'Фирменная', swatch: 'bg-[url(/images/wall-day.png)]' },
  { id: 'winter', label: 'Зимняя', swatch: 'bg-[url(/images/wall-winter.png)]' },
  { id: 'newyear', label: 'Новогодняя', swatch: 'bg-[url(/images/wall-newyear.png)]' },
]

const accents: { label: string; value: string | null }[] = [
  { label: 'Ледниковый', value: null },
  { label: 'Хвоя', value: 'oklch(0.58 0.13 160)' },
  { label: 'Закат', value: 'oklch(0.66 0.17 45)' },
  { label: 'Брусника', value: 'oklch(0.56 0.19 15)' },
  { label: 'Графит', value: 'oklch(0.4 0.02 260)' },
]

const motions: { id: MotionMode; label: string }[] = [
  { id: 'full', label: 'Полные' },
  { id: 'moderate', label: 'Умеренные' },
  { id: 'minimal', label: 'Минимальные' },
]

function AppearanceSettings() {
  const { appearance, setAppearance } = useApp()
  return (
    <>
      <div>
        <SectionLabel>Тема</SectionLabel>
        <div role="radiogroup" aria-label="Тема" className="grid grid-cols-3 gap-3">
          {themes.map((t) => {
            const selected = appearance.theme === t.id
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setAppearance({ theme: t.id })}
                className={cn(
                  'glass flex flex-col gap-2 rounded-3xl p-2 text-sm font-medium transition active:scale-95',
                  selected && 'ring-2 ring-primary',
                )}
              >
                <span className={cn('relative aspect-[4/3] w-full rounded-2xl bg-cover bg-center', t.swatch)}>
                  {selected ? (
                    <span className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check aria-hidden className="size-3.5" strokeWidth={3} />
                    </span>
                  ) : null}
                </span>
                {t.label}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <SectionLabel>Акцентный цвет</SectionLabel>
        <GlassCard className="flex flex-wrap gap-3 p-4">
          {accents.map((a) => {
            const selected = appearance.accent === a.value
            return (
              <button
                key={a.label}
                type="button"
                aria-pressed={selected}
                aria-label={a.label}
                title={a.label}
                onClick={() => setAppearance({ accent: a.value, theme: a.value && appearance.theme === 'auto' ? 'custom' : appearance.theme })}
                className={cn(
                  'flex size-11 items-center justify-center rounded-full shadow-md ring-offset-2 ring-offset-background transition active:scale-90',
                  selected && 'ring-2 ring-foreground',
                  a.value ? '' : 'bg-[oklch(0.6_0.15_235)]',
                )}
                style={a.value ? { background: a.value } : undefined}
              >
                {selected ? <Check aria-hidden className="size-5 text-primary-foreground" strokeWidth={3} /> : null}
              </button>
            )
          })}
        </GlassCard>
      </div>

      <div>
        <SectionLabel>Анимации</SectionLabel>
        <div role="radiogroup" aria-label="Анимации" className="glass flex rounded-full p-1">
          {motions.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={appearance.motion === m.id}
              onClick={() => setAppearance({ motion: m.id })}
              className={cn(
                'h-10 flex-1 rounded-full text-sm font-semibold transition',
                appearance.motion === m.id ? 'bg-primary text-primary-foreground shadow-md' : 'text-muted-foreground',
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <SectionLabel>Обои</SectionLabel>
        <GlassCard className="flex flex-col gap-5 p-5">
          <Slider label="Затемнение" value={appearance.wallpaperDim} max={60} onChange={(v) => setAppearance({ wallpaperDim: v })} />
          <Slider label="Размытие" value={appearance.wallpaperBlur} max={24} onChange={(v) => setAppearance({ wallpaperBlur: v })} />
        </GlassCard>
      </div>
      <PlusGlobalWallpaperSettings />
    </>
  )
}

function PlusGlobalWallpaperSettings() {
  const [hasPlus, setHasPlus] = useState(false)
  const [wallpaperUrl, setWallpaperUrl] = useState<string | null>(null)
  const [incognitoViews, setIncognitoViews] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let alive = true
    fetch('/api/plus/settings', { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Не удалось загрузить PLUS-настройки')
        if (alive) {
          setHasPlus(data.hasPlus === true)
          setWallpaperUrl(data.settings?.globalWallpaperUrl || null)
          setIncognitoViews(data.settings?.incognitoStoryViews === true)
        }
      })
      .catch((error) => { if (alive) setMessage(error instanceof Error ? error.message : 'Ошибка загрузки') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  async function save(url: string | null) {
    setBusy(true); setMessage('')
    try {
      const response = await fetch('/api/plus/settings', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ globalWallpaperUrl: url }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось сохранить обои')
      setWallpaperUrl(data.settings?.globalWallpaperUrl || null)
      setMessage('Обои сохранены')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Ошибка сохранения')
    } finally { setBusy(false) }
  }

  async function setIncognito(next: boolean) {
    setBusy(true); setMessage('')
    try {
      const response = await fetch('/api/plus/settings', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ incognitoStoryViews: next }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось изменить режим инкогнито')
      setIncognitoViews(data.settings?.incognitoStoryViews === true)
      setMessage(next ? 'Режим инкогнито включён' : 'Режим инкогнито выключен')
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Ошибка сохранения') }
    finally { setBusy(false) }
  }

  async function upload(file?: File) {
    if (!file) return
    if (!file.type.startsWith('image/')) { setMessage('Выберите изображение'); return }
    if (file.size > 10 * 1024 * 1024) { setMessage('Размер изображения не должен превышать 10 МБ'); return }
    setBusy(true); setMessage('')
    try {
      const signatureResponse = await fetch('/api/uploads/signature', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resourceType: 'image', purpose: 'plus-wallpaper' }), cache: 'no-store',
      })
      const signature = await signatureResponse.json()
      if (!signatureResponse.ok) throw new Error(signature.error || 'Не удалось подготовить загрузку')
      const form = new FormData()
      form.append('file', file); form.append('backup', 'false')
      form.append('api_key', signature.apiKey); form.append('timestamp', String(signature.timestamp))
      form.append('folder', signature.folder); form.append('tags', signature.tags); form.append('signature', signature.signature)
      const response = await fetch(`https://api.cloudinary.com/v1_1/${signature.cloudName}/image/upload`, { method: 'POST', body: form })
      const uploaded = await response.json()
      if (!response.ok || !uploaded.secure_url) throw new Error(uploaded.error?.message || 'Не удалось загрузить изображение')
      await save(uploaded.secure_url as string)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Не удалось загрузить обои')
      setBusy(false)
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return <div>
    <SectionLabel>Глобальные обои · Первогорный PLUS</SectionLabel>
    <GlassCard className="overflow-hidden">
      {wallpaperUrl ? <div className="aspect-[16/7] w-full bg-cover bg-center" style={{ backgroundImage: `url("${wallpaperUrl}")` }} /> : <div className="flex aspect-[16/7] items-center justify-center bg-gradient-to-br from-primary/15 via-background to-accent/20"><ImageIcon className="size-10 text-primary/60" /></div>}
      <div className="flex flex-wrap items-center gap-2 p-4">
        <div className="min-w-0 flex-1"><p className="font-semibold">Обои для интерфейса чатов</p><p className="text-xs text-muted-foreground">Ваш личный фон для переписок</p></div>
        <button type="button" disabled={!hasPlus || loading || busy} onClick={() => fileRef.current?.click()} className="rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-40">Выбрать фото</button>
        {wallpaperUrl ? <button type="button" disabled={!hasPlus || busy} onClick={() => void save(null)} className="rounded-full border border-border px-3 py-2.5 text-sm font-semibold disabled:opacity-40">Убрать</button> : null}
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => void upload(event.target.files?.[0])} />
      </div>
      {!loading && !hasPlus ? <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">Загрузка собственных глобальных обоев доступна с активной подпиской Первогорный PLUS.</p> : null}
      {loading || busy || message ? <p role="status" className="border-t border-border px-4 py-3 text-xs text-muted-foreground">{loading ? 'Загружаем настройки…' : busy ? 'Сохраняем…' : message}</p> : null}
    </GlassCard>
    <div className="mt-4">
      <SectionLabel>Приватность историй · PLUS</SectionLabel>
      <GlassCard className="flex items-center gap-3 p-4">
        <div className="min-w-0 flex-1"><p className="font-semibold">Режим инкогнито</p><p className="mt-1 text-xs text-muted-foreground">Ваш просмотр историй не будет показываться их авторам. Владелец увидит только общее количество скрытых просмотров.</p></div>
        <button type="button" role="switch" aria-checked={incognitoViews} disabled={!hasPlus || loading || busy} onClick={() => void setIncognito(!incognitoViews)} className={cn('relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-40',incognitoViews?'bg-primary':'bg-foreground/20')}><span className={cn('absolute top-1 size-5 rounded-full bg-white shadow transition',incognitoViews?'left-6':'left-1')} /></button>
      </GlassCard>
      {!loading && !hasPlus ? <p className="mt-2 text-xs text-muted-foreground">Режим инкогнито доступен с активной подпиской Первогорный PLUS.</p> : null}
    </div>
  </div>
}

function Slider({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (v: number) => void }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="flex justify-between text-sm font-medium">
        {label}
        <span className="tabular-nums text-muted-foreground">{value}</span>
      </span>
      <input
        type="range"
        min={0}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-primary"
      />
    </label>
  )
}

function NotificationSettings() {
  const groups = ['Личные сообщения', 'Группы', 'Каналы', 'Упоминания', 'Ответы', 'Реакции', 'Истории', 'Звонки', 'Задачи', 'Мероприятия', 'Объявления компании', 'Административные уведомления']
  const defaults = Object.fromEntries([...groups, 'Звук', 'Вибрация', 'Предпросмотр'].map((g) => [g, g !== 'Реакции']))
  const [on, setOn] = useState<Record<string, boolean>>(defaults)
  const [dnd, setDnd] = useState(false)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let alive = true
    fetch('/api/account-settings',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{
      if(!alive)return
      if(data?.settings?.notifications) {
        const saved=data.settings.notifications as Record<string,boolean>
        setOn(prev=>({...prev,...saved}))
        setDnd(!!saved.dnd)
      } else {
        try { const saved=localStorage.getItem('pervogorny:notifications'); if(saved){const value=JSON.parse(saved);setOn({...defaults,...(value.on||{})});setDnd(!!value.dnd)} } catch {}
      }
    }).catch(()=>undefined).finally(()=>{if(alive)setReady(true)})
    return ()=>{alive=false}
  }, [])
  useEffect(() => {
    if (!ready) return
    try { localStorage.setItem('pervogorny:notifications', JSON.stringify({ on, dnd })) } catch {}
    void fetch('/api/account-settings',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({notifications:{...on,dnd}})}).catch(()=>undefined)
  }, [on, dnd, ready])
  const toggle = (k: string) => (v: boolean) => setOn((p) => ({ ...p, [k]: v }))
  return <>
    <Group>
      <ToggleRow label="Не беспокоить" checked={dnd} onChange={setDnd} />
      {['Звук', 'Вибрация', 'Предпросмотр'].map((k) => <ToggleRow key={k} label={k} checked={on[k]} onChange={toggle(k)} />)}
    </Group>
    <Group label="Источники">
      {groups.map((k) => <ToggleRow key={k} label={k} checked={on[k]} onChange={toggle(k)} />)}
    </Group>
  </>
}
const profilePrivacyFields = [
  ['name','Имя и фамилия'],['avatar','Аватар'],['description','Описание'],['position','Должность и профессия'],
  ['rank','Ранг'],['league','Лига'],['status','Статус сотрудника'],['balance','Баланс: проценты, кубки, изумруды'],
  ['tasks','Задачи и результаты'],['workdays','Рабочие и нерабочие дни'],['fines','Штрафы'],['history','История баланса'],['phone','Номер телефона']
] as const
const audienceRules = [
  ...profilePrivacyFields,
  ['lastSeen', 'Кто видит последнее посещение'],
  ['messages', 'Кто может отправлять сообщения'],
  ['calls', 'Кто может звонить'],
  ['groups', 'Кто может добавлять в группы'],
] as const
type AudienceKey = typeof audienceRules[number][0]
type AudienceMode = 'all' | 'none' | 'selected'
type PrivacyUser = { id: string; name: string; avatarUrl?: string | null }
const audienceLabels: Record<AudienceMode, string> = { all: 'Все', none: 'Никто', selected: 'Выбранные' }

function PrivacySettings() {
  const keys = audienceRules.map(([key]) => key) as AudienceKey[]
  const defaults = Object.fromEntries(keys.map(key => [key, 'all'])) as Record<AudienceKey, AudienceMode>
  const emptySelections = Object.fromEntries(keys.map(key => [key, []])) as Record<AudienceKey, string[]>
  const [audiences, setAudiences] = useState<Record<AudienceKey, AudienceMode>>(defaults)
  const [selectedUsers, setSelectedUsers] = useState<Record<AudienceKey, string[]>>(emptySelections)
  const [users, setUsers] = useState<PrivacyUser[]>([])
  const [usersLoading, setUsersLoading] = useState(true)
  const [usersError, setUsersError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    fetch('/api/profile').then(r => r.ok ? r.json() : null).then(data => {
      const saved = data?.profile?.privacy_settings
      if (!saved) return
      const next = { ...defaults, ...(saved.audiences || {}) } as Record<AudienceKey, AudienceMode>
      for (const [key] of profilePrivacyFields) {
        if (typeof saved[key] === 'boolean' && !saved.audiences?.[key]) next[key] = saved[key] ? 'all' : 'none'
      }
      setAudiences(next)
      if (saved.audienceUsers) setSelectedUsers(prev => ({ ...prev, ...saved.audienceUsers }))
    }).catch(() => setMessage('Не удалось загрузить параметры')).finally(() => setLoading(false))

    fetch('/api/people').then(async r => {
      if (!r.ok) throw new Error('Не удалось загрузить список сотрудников')
      return r.json()
    }).then(data => setUsers(Array.isArray(data?.users) ? data.users : []))
      .catch(error => setUsersError(error instanceof Error ? error.message : 'Ошибка загрузки списка'))
      .finally(() => setUsersLoading(false))
  }, [])

  async function persist(nextAudiences: Record<AudienceKey, AudienceMode>, nextSelected: Record<AudienceKey, string[]>) {
    setSaving(true); setMessage('')
    try {
      const r = await fetch('/api/profile', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ privacySettings: { audiences: nextAudiences, audienceUsers: nextSelected } })
      })
      const data = await r.json()
      if (!r.ok) throw new Error(data.error || 'Не удалось сохранить')
      setMessage('Настройки приватности сохранены')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Ошибка сохранения')
    } finally { setSaving(false) }
  }

  async function chooseAudience(key: AudienceKey, value: AudienceMode) {
    const next = { ...audiences, [key]: value }
    setAudiences(next)
    await persist(next, selectedUsers)
  }

  async function chooseUser(key: AudienceKey, userId: string, checked: boolean) {
    const current = selectedUsers[key] || []
    const next = { ...selectedUsers, [key]: checked
      ? [...new Set([...current, userId])]
      : current.filter(id => id !== userId)
    }
    setSelectedUsers(next)
    await persist(audiences, next)
  }

  function renderRule(key: AudienceKey, label: string) {
    const selected = selectedUsers[key] || []
    return <li key={key} className="px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <span className="flex-1 text-sm font-medium">{label}</span>
        <select aria-label={label} value={audiences[key]} onChange={e => void chooseAudience(key, e.target.value as AudienceMode)} className="rounded-full border border-border bg-background/60 px-3 py-1.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring">
          {(['all','none','selected'] as const).map(value => <option key={value} value={value}>{audienceLabels[value]}</option>)}
        </select>
      </div>
      {audiences[key] === 'selected' ? <div className="mt-3 max-h-52 space-y-2 overflow-y-auto rounded-xl bg-foreground/[0.03] p-3">
        {usersLoading ? <p className="text-xs text-muted-foreground">Загружаем сотрудников…</p> : usersError ? <p role="alert" className="text-xs text-destructive">{usersError}. Обновите страницу и попробуйте снова.</p> : users.length ? <>
          {users.map(user => <label key={user.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-1 py-1.5 text-sm hover:bg-foreground/5">
            <input type="checkbox" checked={selected.includes(user.id)} onChange={e => void chooseUser(key, user.id, e.target.checked)} className="size-4 accent-primary" />
            <span className="min-w-0 flex-1 truncate">{user.name || 'Сотрудник'}</span>
          </label>)}
          <p className="pt-1 text-xs text-muted-foreground">Отмеченные сотрудники получат доступ. Снимите отметку, чтобы исключить человека.</p>
        </> : <p className="text-xs text-muted-foreground">Пока нет других сотрудников в списке.</p>}
        {!usersLoading && !usersError && users.length > 0 && selected.length === 0 ? <p className="text-xs font-medium text-amber-700 dark:text-amber-300">Никто не отмечен — доступ пока ни у кого не будет.</p> : null}
      </div> : null}
    </li>
  }

  return <>
    <Group label="Что видят другие сотрудники">
      {profilePrivacyFields.map(([key, label]) => renderRule(key, label))}
    </Group>
    <Group label="Дополнительная приватность">
      {audienceRules.slice(profilePrivacyFields.length).map(([key, label]) => renderRule(key, label))}
    </Group>
    <GlassCard className="p-4 text-xs leading-relaxed text-muted-foreground">Первогорный PLUS позволяет видеть время последнего посещения и прочтения сообщений собеседников, которые разрешили вам это, даже если вы скрыли собственное время посещения. Чужие настройки приватности при этом продолжают действовать.</GlassCard>
    {(loading || saving || message) ? <p role="status" className="px-1 text-xs text-muted-foreground">{loading ? 'Загружаем настройки…' : saving ? 'Сохраняем…' : message}</p> : null}
    <BlockedUsers />
  </>
}
function BlockedUsers() {
  const [users,setUsers]=useState<Array<{userId:string;name:string;avatarUrl?:string|null}>>([])
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState<string|null>(null)
  async function load(){try{const r=await fetch('/api/blocked-users',{cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Не удалось загрузить список');setUsers(d.users||[])}catch(e){setError(e instanceof Error?e.message:'Ошибка загрузки')}finally{setLoading(false)}}
  useEffect(()=>{void load()},[])
  async function unblock(userId:string){setBusy(userId);setError('');try{const r=await fetch('/api/blocked-users',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({userId})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Не удалось разблокировать');setUsers(prev=>prev.filter(x=>x.userId!==userId))}catch(e){setError(e instanceof Error?e.message:'Ошибка')}finally{setBusy(null)}}
  return <Group label="Чёрный список пользователей">
    {loading?<li className="px-4 py-4 text-sm text-muted-foreground">Загружаем список…</li>:users.length?users.map(user=><li key={user.userId} className="flex items-center gap-3 px-4 py-3"><Avatar initials={(user.name||'П').slice(0,1).toUpperCase()} tone={people.me.tone} size={38} src={user.avatarUrl}/><span className="min-w-0 flex-1 truncate text-sm font-medium">{user.name}</span><button type="button" disabled={busy===user.userId} onClick={()=>void unblock(user.userId)} className="rounded-full border border-border px-3 py-2 text-xs font-semibold disabled:opacity-50">{busy===user.userId?'…':'Разблокировать'}</button></li>):<li className="px-4 py-4 text-sm text-muted-foreground">Чёрный список пуст. Заблокированные пользователи не смогут отправлять вам сообщения.</li>}
    {error?<li role="alert" className="px-4 py-3 text-xs text-destructive">{error}</li>:null}
  </Group>
}
function DataSettings() {
  const [cache, setCache] = useState(0)
  const [auto, setAuto] = useState({ photo: true, video: false, docs: true })
  const [clearing, setClearing] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => {
    if ('caches' in window) caches.keys().then((keys) => setCache(keys.length)).catch(() => undefined)
    let alive=true
    fetch('/api/account-settings',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{
      if(alive&&data?.settings?.storage)setAuto({photo:true,video:false,docs:true,...data.settings.storage})
      else {try {const saved=localStorage.getItem('pervogorny:autodownload');if(saved)setAuto({photo:true,video:false,docs:true,...JSON.parse(saved)})}catch{}}
    }).catch(()=>undefined)
    return ()=>{alive=false}
  }, [])
  function updateAuto(key: 'photo' | 'video' | 'docs', value: boolean) {
    setAuto((prev) => {
      const next = { ...prev, [key]: value }
      try { localStorage.setItem('pervogorny:autodownload', JSON.stringify(next)) } catch {}
      void fetch('/api/account-settings',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({storage:next})}).catch(()=>undefined)
      return next
    })
  }
  async function clearCache() {
    setClearing(true)
    setMessage('')
    try {
      if ('caches' in window) {
        const keys = await caches.keys()
        await Promise.all(keys.map((key) => caches.delete(key)))
      }
      if ('indexedDB' in window && 'databases' in indexedDB) {
        const databases = await indexedDB.databases()
        await Promise.all(databases.filter((db) => db.name && /pervogorny.*cache|messenger.*cache/i.test(db.name)).map((db) => new Promise<void>((resolve) => {
          const request = indexedDB.deleteDatabase(db.name!)
          request.onsuccess = request.onerror = request.onblocked = () => resolve()
        })))
      }
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i)
        if (key && key.startsWith('pervogorny:cache:')) localStorage.removeItem(key)
      }
      setCache(0)
      setMessage('Кэш браузерного хранилища приложения и временные данные очищены.')
    } catch {
      setMessage('Не удалось очистить кэш. Попробуйте ещё раз.')
    } finally { setClearing(false) }
  }
  return (
    <>
      <GlassCard className="flex flex-col gap-3 p-5">
        <div className="flex items-baseline justify-between">
          <span className="font-semibold">Кэш приложения</span>
          <span className="text-sm text-muted-foreground tabular-nums">{cache.toLocaleString('ru-RU')} хранилищ</span>
        </div>
        <div className="flex h-3 overflow-hidden rounded-full bg-foreground/10" aria-hidden>
          <div className="bg-primary" style={{ width: '48%' }} />
          <div className="bg-accent transition-all" style={{ width: `${Math.min(cache * 20, 52)}%` }} />
        </div>
        <div className="flex gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-primary" />Данные аккаунта</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-accent" />Хранилища кэша: {cache}</span>
        </div>
        <button type="button" disabled={clearing} onClick={() => void clearCache()} className="mt-1 h-11 rounded-full bg-primary text-sm font-semibold text-primary-foreground transition active:scale-[0.98] disabled:opacity-50">
          {clearing ? 'Очищаем…' : 'Очистить кэш'}
        </button>
      </GlassCard>
      {message ? <p role="status" className="rounded-xl bg-primary/10 px-3 py-2 text-sm text-foreground">{message}</p> : null}
      <Group label="Автозагрузка">
        <ToggleRow label="Фотографии" checked={auto.photo} onChange={(v) => updateAuto('photo', v)} />
        <ToggleRow label="Видео" checked={auto.video} onChange={(v) => updateAuto('video', v)} />
        <ToggleRow label="Документы" checked={auto.docs} onChange={(v) => updateAuto('docs', v)} />
      </Group>
      <Group><NavRow label="Настройки хранения" /></Group>
    </>
  )
}
function Group({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div>
      {label ? <SectionLabel>{label}</SectionLabel> : null}
      <GlassCard className="overflow-hidden">
        <ul className="divide-y divide-border">{children}</ul>
      </GlassCard>
    </div>
  )
}

function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-3">
      <span className="font-medium">{label}</span>
      <Switch label={label} checked={checked} onChange={onChange} />
    </li>
  )
}

function NavRow({ label, value }: { label: string; value?: string }) {
  const [expanded, setExpanded] = useState(false)
  const detail = label === 'Заблокированные пользователи'
    ? 'Список заблокированных пользователей пока пуст.'
    : label === 'Настройки хранения'
      ? 'Автозагрузка файлов настраивается выше. Очистка кэша доступна в этом разделе.'
      : 'Дополнительные параметры появятся здесь после подключения серверной функции.'
  return (
    <li className="px-4 py-3.5">
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)} className="flex w-full items-center gap-3 text-left">
        <span className="flex-1 font-medium">{label}</span>
        {value ? <span className="text-sm text-muted-foreground">{value}</span> : null}
        <ChevronRight aria-hidden className={cn("size-4.5 text-muted-foreground transition-transform duration-300", expanded && "rotate-90")} />
      </button>
      {expanded && <p className="mt-3 rounded-xl bg-foreground/5 px-3 py-2 text-sm leading-relaxed text-muted-foreground animate-rise">{detail}</p>}
    </li>
  )
}

function ChoiceRow({ label, selected }: { label: string; selected?: boolean }) {
  return (
    <li className="flex items-center justify-between px-4 py-3.5">
      <span className="font-medium">{label}</span>
      {selected ? <Check aria-label="Выбрано" className="size-5 text-primary" /> : null}
    </li>
  )
}
