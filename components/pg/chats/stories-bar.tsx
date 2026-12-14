'use client'

import { useEffect, useRef, useState } from 'react'
import { Plus, X, ChevronLeft, ChevronRight, Images, Bookmark } from 'lucide-react'
import { Avatar, IconButton } from '../ui'
import { authClient } from '@/lib/auth/client'
import { openPlusGate } from '@/lib/pg/plus-gate'
import { cloudinaryDeliveryUrl } from '@/lib/pg/cloudinary-delivery'

type StoryMedia = { type: 'image' | 'video'; url: string; publicId: string; format?: string; bytes?: number }

type StoryItem = {
  id: string
  userId: string
  authorName: string
  avatarUrl?: string | null
  text: string
  caption?: string | null
  createdAt: string
  priority?: boolean
  expiresAt?: string
  media?: StoryMedia | null
}

export function StoriesBar() {
  const { data: session } = authClient.useSession()
  const [stories, setStories] = useState<StoryItem[]>([])
  const [savedStories, setSavedStories] = useState<StoryItem[]>([])
  const [savedLimit, setSavedLimit] = useState(50)
  const [hasPlus, setHasPlus] = useState(false)
  const [canPostStory, setCanPostStory] = useState(true)
  const [storiesUsed, setStoriesUsed] = useState(0)
  const [savedOpen, setSavedOpen] = useState(false)
  const [myName, setMyName] = useState(session?.user?.name || 'Моя история')
  const [myAvatar, setMyAvatar] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [text, setText] = useState('')
  const [caption, setCaption] = useState('')
  const [visibility, setVisibility] = useState<'everyone'|'contacts'>('everyone')
  const [mediaFile, setMediaFile] = useState<File | null>(null)
  const [mediaPreview, setMediaPreview] = useState<string | null>(null)
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const [busy, setBusy] = useState(false)
  const mediaInputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [active, setActive] = useState<number | null>(null)
  const [highlights,setHighlights]=useState<Array<{id:string;title:string;stories:Array<{id:string;text:string;caption?:string;createdAt:string;media?:StoryMedia|null}>}>>([])
  const [highlightOpen,setHighlightOpen]=useState<string|null>(null)
  const [highlightCreateOpen,setHighlightCreateOpen]=useState(false)
  const [highlightTitle,setHighlightTitle]=useState('')
  const [selectedStoryIds,setSelectedStoryIds]=useState<string[]>([])
  const [highlightBusy,setHighlightBusy]=useState(false)
  const [highlightError,setHighlightError]=useState('')
  const [highlightStory,setHighlightStory]=useState<StoryItem|null>(null)

  async function loadPlan() {
    try {
      const response = await fetch('/api/plus/settings', { cache: 'no-store' })
      const data = await response.json()
      setHasPlus(response.ok && data.hasPlus === true)
    } catch { setHasPlus(false) }
  }

  async function loadStories() {
    try {
      const response = await fetch('/api/stories', { cache: 'no-store' })
      const data = await response.json()
      if (response.ok) { setStories(data.stories || []); setCanPostStory(data.storyQuota?.canPost !== false); setStoriesUsed(Number(data.storyQuota?.used || 0)) }
    } catch { /* история остаётся доступной для повторной загрузки */ }
  }

  async function loadSavedStories() {
    try {
      const response = await fetch('/api/stories/saved', { cache: 'no-store' })
      const data = await response.json()
      if (response.ok) { setSavedStories(data.stories || []); if (Number.isFinite(data.limit)) setSavedLimit(data.limit) }
    } catch { /* Повторим при следующем открытии. */ }
  }

  async function loadHighlights() {
    try {
      const response=await fetch('/api/story-highlights',{cache:'no-store'})
      const data=await response.json()
      if(response.ok)setHighlights(data.highlights||[])
    } catch { /* Повторим при следующей загрузке. */ }
  }

  async function loadProfile() {
    try {
      const response = await fetch('/api/profile', { cache: 'no-store' })
      const data = await response.json()
      if (response.ok && data.profile) {
        setMyName(data.profile.display_name || session?.user?.name || 'Моя история')
        setMyAvatar(data.profile.avatar_url || null)
      }
    } catch { /* профиль остаётся доступным из сессии */ }
  }

  useEffect(() => {
    void loadPlan()
    void loadStories()
    void loadHighlights()
    void loadSavedStories()
    void loadProfile()
    const timer = window.setInterval(() => void loadStories(), 5 * 60_000)
    return () => window.clearInterval(timer)
  }, [session?.user?.id])

  async function createHighlight() {
    setHighlightBusy(true);setHighlightError('')
    try {
      const response=await fetch('/api/story-highlights',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:highlightTitle,storyIds:selectedStoryIds})})
      const data=await response.json()
      if(!response.ok){if(response.status===403&&data.code==='PLUS_REQUIRED'){openPlusGate('Создание дополнительных подборок');return}throw new Error(data.error||'Не удалось создать подборку')}
      setHighlightCreateOpen(false);setHighlightTitle('');setSelectedStoryIds([])
      await loadHighlights()
    } catch(e) {setHighlightError(e instanceof Error?e.message:'Не удалось создать подборку')}
    finally {setHighlightBusy(false)}
  }

  async function deleteHighlight(id:string) {
    const response=await fetch('/api/story-highlights',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})})
    if(response.ok){setHighlights(prev=>prev.filter(item=>item.id!==id));setHighlightOpen(null)}
  }

  function chooseStoryMedia(file: File) {
    const isImage = file.type.startsWith('image/')
    const isVideo = file.type.startsWith('video/')
    if (!isImage && !isVideo) { setError('Выберите изображение или видео.'); return }
    const limit = isImage ? 10 * 1024 * 1024 : (hasPlus ? 100 : 25) * 1024 * 1024
    if (file.size > limit) { if (isVideo && !hasPlus) { openPlusGate('Загрузка видеоисторий увеличенного размера'); return } setError(isImage ? 'Фото должно быть не больше 10 МБ.' : 'Видео должно быть не больше 100 МБ.'); return }
    if (mediaPreview) URL.revokeObjectURL(mediaPreview)
    setMediaFile(file)
    setMediaPreview(URL.createObjectURL(file))
    setError('')
  }

  function clearStoryMedia() {
    if (mediaPreview) URL.revokeObjectURL(mediaPreview)
    setMediaFile(null)
    setMediaPreview(null)
    if (mediaInputRef.current) mediaInputRef.current.value = ''
  }

  async function uploadStoryMedia(file: File): Promise<StoryMedia> {
    const resourceType = file.type.startsWith('image/') ? 'image' : 'video'
    const signatureResponse = await fetch('/api/uploads/signature', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resourceType, purpose: 'story-media' }), cache: 'no-store',
    })
    const signature = await signatureResponse.json()
    if (!signatureResponse.ok) throw new Error(signature.error || 'Не удалось подготовить загрузку')
    if (!Number.isFinite(signature.maxBytes) || file.size > signature.maxBytes) throw new Error(`Размер файла превышает лимит вашего тарифа (${Math.round(Number(signature.maxBytes || 0) / 1024 / 1024)} МБ).`)
    const form = new FormData()
    form.append('file', file)
    form.append('backup', 'false')
    form.append('api_key', signature.apiKey)
    form.append('timestamp', String(signature.timestamp))
    form.append('folder', signature.folder)
    form.append('tags', signature.tags)
    form.append('signature', signature.signature)
    const uploadResponse = await fetch(`https://api.cloudinary.com/v1_1/${signature.cloudName}/${resourceType}/upload`, { method: 'POST', body: form })
    const uploaded = await uploadResponse.json()
    if (!uploadResponse.ok || !uploaded.secure_url || !uploaded.public_id) throw new Error(uploaded.error?.message || 'Не удалось загрузить медиа')
    return { type: resourceType, url: uploaded.secure_url, publicId: uploaded.public_id, format: uploaded.format, bytes: uploaded.bytes ?? file.size }
  }

  async function publish() {
    setBusy(true); setError('')
    try {
      let media: StoryMedia | null = null
      if (mediaFile) { setUploadingMedia(true); media = await uploadStoryMedia(mediaFile); setUploadingMedia(false) }
      const response = await fetch('/api/stories', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, caption, media, visibility }),
      })
      const data = await response.json()
      if (!response.ok) { if (response.status === 403 && data.code === 'PLUS_REQUIRED') { openPlusGate('Публикация историй без дневного ограничения'); return } throw new Error(data.error || 'Не удалось опубликовать историю') }
      setCreateOpen(false); setText(''); setCaption(''); setVisibility('everyone'); clearStoryMedia()
      await loadStories()
      await loadHighlights()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Ошибка публикации')
    } finally { setBusy(false); setUploadingMedia(false) }
  }

  const currentUserId = session?.user?.id
  return (
    <>
      <div className="no-scrollbar -mx-3 flex gap-3 overflow-x-auto px-3 pt-1 pb-2" aria-label="Истории">
        <button type="button" onClick={() => { if (!canPostStory && !hasPlus) { openPlusGate('Публикация историй без дневного ограничения'); return } setCreateOpen(true) }} className="flex w-16 shrink-0 flex-col items-center gap-1.5 text-xs">
          <span className="relative">
            <Avatar initials={(myName || 'П').split(/\s+/).slice(0,2).map((part)=>part[0]).join('').toUpperCase()} tone="accent" size={60} ring="seen" src={myAvatar} />
            <span className="absolute right-0 bottom-0 flex size-5 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground"><Plus className="size-3" strokeWidth={3}/></span>
          </span>
          <span className="w-full truncate text-center font-medium">Создать историю</span>
        </button>
        {stories.filter((item) => item.userId !== currentUserId).map((item) => (
          <button key={item.id} type="button" onClick={() => setActive(stories.findIndex((story) => story.id === item.id))} className="flex w-16 shrink-0 flex-col items-center gap-1.5 text-xs">
            <Avatar initials={(item.authorName || 'С').split(/\s+/).slice(0,2).map((part)=>part[0]).join('').toUpperCase()} tone="accent" size={60} ring="unseen" src={item.avatarUrl}/>
            <span className="w-full truncate text-center">{item.authorName.split(' ')[0]}</span>
          </button>
        ))}
        {stories.some((item) => item.userId === currentUserId) ? (
          <button type="button" onClick={() => setActive(stories.findIndex((item) => item.userId === currentUserId))} className="flex w-16 shrink-0 flex-col items-center gap-1.5 text-xs">
            <Avatar initials={(myName || 'П').split(/\s+/).slice(0,2).map((part)=>part[0]).join('').toUpperCase()} tone="accent" size={60} ring="seen" src={myAvatar}/>
            <span className="w-full truncate text-center">Мои истории</span>
          </button>
        ) : null}
      </div>

      <div className="mt-1 flex justify-end"><button type="button" onClick={()=>{void loadSavedStories();setSavedOpen(true)}} className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/60 px-3 py-2 text-xs font-semibold text-muted-foreground transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary active:scale-[0.98]"><Bookmark className="size-3.5"/>Сохранённые истории{savedStories.length ? <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-primary">{savedStories.length}</span> : null}</button></div>

      {savedOpen ? <div className="fixed inset-0 z-[113] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Сохранённые истории" onClick={()=>setSavedOpen(false)}><section className="glass-strong glass-sheen max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-3xl p-5 shadow-2xl" onClick={event=>event.stopPropagation()}><div className="flex items-center justify-between"><div><h2 className="text-xl font-bold">Сохранённые истории</h2><p className="mt-1 text-xs text-muted-foreground">Сохранено {savedStories.length} из {savedLimit}</p></div><IconButton label="Закрыть" onClick={()=>setSavedOpen(false)}><X className="size-5"/></IconButton></div><div className="mt-4 space-y-2">{savedStories.length ? savedStories.map(item=><button key={item.id} type="button" onClick={()=>{setSavedOpen(false);setHighlightStory(item)}} className="pg-dialog-enter flex w-full items-center gap-3 rounded-2xl border border-border/60 bg-background/55 p-3 text-left transition hover:-translate-y-0.5 hover:border-primary/40">{item.media ? <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-foreground/5">{item.media.type==='image'?<img src={item.media.url} alt="" className="size-full object-cover"/>:<span className="text-lg">▶</span>}</span> : <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Bookmark className="size-5"/></span>}<span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{item.authorName}</span><span className="mt-1 block line-clamp-2 text-xs text-muted-foreground">{item.caption || item.text || (item.media?.type==='video'?'Видеоистория':'Фотоистория')}</span><span className="mt-1 block text-[10px] text-muted-foreground">Сохранено {new Date((item as StoryItem & {savedAt?:string}).savedAt || item.createdAt).toLocaleDateString('ru-RU')}</span></span></button>) : <div className="py-10 text-center"><span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Bookmark className="size-6"/></span><p className="mt-3 text-sm font-semibold">Пока ничего не сохранено</p><p className="mt-1 text-xs text-muted-foreground">Откройте историю и нажмите на значок закладки.</p></div>}</div></section></div> : null}

      {highlights.length || stories.some(item=>item.userId===currentUserId) ? <section className="mt-2"><div className="mb-2 flex items-center justify-between"><p className="px-1 text-xs font-semibold text-muted-foreground">ПОДБОРКИ</p><button type="button" disabled={highlights.length >= (hasPlus ? 20 : 5)} onClick={()=>{setHighlightError('');setHighlightCreateOpen(true)}} className="rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary disabled:cursor-not-allowed disabled:opacity-40">{highlights.length >= (hasPlus ? 20 : 5) ? 'Лимит подборок' : 'Создать подборку'}</button></div><div className="no-scrollbar flex gap-2 overflow-x-auto pb-2">{highlights.map(item=><button key={item.id} type="button" onClick={()=>setHighlightOpen(item.id)} className="flex min-w-24 flex-col items-center gap-1 rounded-2xl border border-border/70 bg-background/40 p-3 text-center"><span className="flex size-11 items-center justify-center rounded-2xl bg-primary/12 text-lg text-primary">✦</span><span className="max-w-24 truncate text-xs font-semibold">{item.title}</span><span className="text-[10px] text-muted-foreground">{item.stories.length} историй</span></button>)}</div></section>:null}

      {highlightCreateOpen ? <div className="fixed inset-0 z-[112] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Создать подборку"><div className="glass-strong glass-sheen w-full max-w-md rounded-3xl p-5 shadow-2xl"><div className="flex items-center justify-between"><h2 className="text-xl font-bold">Новая подборка</h2><IconButton label="Закрыть" onClick={()=>setHighlightCreateOpen(false)}><X className="size-5"/></IconButton></div><label className="mt-4 block text-sm font-medium">Название<input value={highlightTitle} onChange={e=>setHighlightTitle(e.target.value)} maxLength={40} placeholder="Например, важные моменты" className="mt-2 h-11 w-full rounded-xl border border-border bg-background/60 px-3"/></label><p className="mt-4 text-sm font-semibold">Мои истории</p><p className="mt-1 text-[11px] text-muted-foreground">До {hasPlus ? 100 : 25} историй в одной подборке · подборок: {highlights.length}/{hasPlus ? 20 : 5}</p><div className="mt-2 max-h-56 space-y-2 overflow-y-auto rounded-xl bg-foreground/5 p-3">{stories.filter(item=>item.userId===currentUserId).length?stories.filter(item=>item.userId===currentUserId).map(item=><label key={item.id} className="flex items-start gap-2 text-sm"><input type="checkbox" checked={selectedStoryIds.includes(item.id)} onChange={e=>{if(e.target.checked&&selectedStoryIds.length >= (hasPlus ? 100 : 25)){if(!hasPlus)openPlusGate('Больше историй в одной подборке');return}setSelectedStoryIds(prev=>e.target.checked?[...prev,item.id]:prev.filter(id=>id!==item.id))}} className="mt-1 size-4 accent-primary"/><span className="min-w-0 flex-1"><span className="block line-clamp-2">{item.text}</span><span className="text-xs text-muted-foreground">{new Date(item.createdAt).toLocaleDateString('ru-RU')}</span></span></label>):<p className="text-xs text-muted-foreground">Сначала опубликуйте историю — затем её можно добавить в подборку.</p>}</div>{highlightError?<p role="alert" className="mt-3 text-sm text-destructive">{highlightError}</p>:null}<button type="button" disabled={highlightBusy||highlightTitle.trim().length<2||selectedStoryIds.length===0} onClick={()=>void createHighlight()} className="mt-4 h-11 w-full rounded-full bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-40">{highlightBusy?'Сохраняем…':'Создать подборку'}</button></div></div>:null}

      {highlightOpen ? <div className="fixed inset-0 z-[111] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Подборка историй"><div className="glass-strong glass-sheen max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-3xl p-5 shadow-2xl"><div className="flex items-center justify-between"><h2 className="text-xl font-bold">{highlights.find(item=>item.id===highlightOpen)?.title||'Подборка'}</h2><IconButton label="Закрыть" onClick={()=>setHighlightOpen(null)}><X className="size-5"/></IconButton></div><div className="mt-4 space-y-2">{(highlights.find(item=>item.id===highlightOpen)?.stories||[]).map(item=><button key={item.id} type="button" onClick={()=>setHighlightStory({id:item.id,userId:currentUserId||'',authorName:myName,avatarUrl:myAvatar,text:item.text,caption:item.caption,createdAt:item.createdAt,media:item.media})} className="w-full rounded-2xl bg-foreground/5 p-3 text-left"><p className="line-clamp-3 text-sm">{item.text}</p>{item.caption?<p className="mt-1 text-xs text-muted-foreground">{item.caption}</p>:null}<p className="mt-1 text-[10px] text-muted-foreground">{new Date(item.createdAt).toLocaleDateString('ru-RU')}</p></button>)}</div><button type="button" onClick={()=>void deleteHighlight(highlightOpen)} className="mt-4 rounded-full bg-destructive/10 px-4 py-2 text-xs font-semibold text-destructive">Удалить подборку</button></div></div>:null}
      {highlightStory ? <StoryViewer story={highlightStory} viewerId={currentUserId} onClose={()=>setHighlightStory(null)} onPrevious={()=>setHighlightStory(null)} onNext={()=>setHighlightStory(null)}/> : null}

      {createOpen ? <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Создать историю">
        <div className="glass-strong glass-sheen w-full max-w-md rounded-3xl p-5 shadow-2xl">
          <div className="flex items-center justify-between"><h2 className="text-xl font-bold">Создать историю</h2><IconButton label="Закрыть" onClick={() => { setCreateOpen(false); clearStoryMedia() }}><X className="size-5"/></IconButton></div>
          <input ref={mediaInputRef} type="file" accept="image/*,video/*" className="hidden" onChange={(event)=>{const file=event.currentTarget.files?.[0];if(file)chooseStoryMedia(file)}} />
          {mediaPreview && mediaFile ? <div className="pg-dialog-enter relative mt-4 overflow-hidden rounded-2xl border border-border/70 bg-foreground/5">
            {mediaFile.type.startsWith('video/') ? <video src={mediaPreview} controls playsInline className="max-h-64 w-full bg-black object-contain"/> : <img src={mediaPreview} alt="Предпросмотр истории" className="max-h-64 w-full object-contain"/>}
            <button type="button" onClick={clearStoryMedia} aria-label="Убрать медиа" className="absolute right-2 top-2 flex size-9 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur transition hover:scale-105"><X className="size-4"/></button>
            <p className="px-3 py-2 text-xs text-muted-foreground">{mediaFile.name} · {(mediaFile.size/1024/1024).toFixed(1)} МБ</p>
          </div> : <button type="button" onClick={()=>mediaInputRef.current?.click()} className="mt-4 flex w-full items-center gap-3 rounded-2xl border border-dashed border-primary/35 bg-primary/[0.045] p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:border-primary hover:bg-primary/10 active:scale-[0.99]">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/12 text-primary"><Images className="size-5"/></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Добавить фото или видео</span><span className="mt-0.5 block text-xs text-muted-foreground">Фото до 10 МБ · видео до {hasPlus ? 100 : 25} МБ</span></span><ChevronRight className="size-4 text-muted-foreground"/>
          </button>}
          <label className="mt-4 block text-sm font-medium">Текст истории (необязательно)<textarea value={text} onChange={(e)=>setText(e.target.value)} maxLength={500} rows={3} placeholder="Что хотите рассказать?" className="mt-2 w-full resize-none rounded-2xl border border-border bg-background/60 p-3 outline-none focus:border-primary"/></label>
          <div className="mt-1 text-right text-xs text-muted-foreground">{text.length}/500</div>
          {!hasPlus ? <p className="mt-3 rounded-xl bg-muted/60 px-3 py-2 text-xs text-muted-foreground">Бесплатный тариф: 1 история за 24 часа. PLUS снимает дневное ограничение.</p> : <p className="mt-3 rounded-xl bg-primary/8 px-3 py-2 text-xs text-primary">PLUS: публикация историй без дневного лимита.</p>}
          <label className="mt-3 block text-sm font-medium">Подпись (необязательно)<input value={caption} onChange={(e)=>setCaption(e.target.value)} maxLength={80} placeholder="Короткая подпись" className="mt-2 h-11 w-full rounded-xl border border-border bg-background/60 px-3 outline-none focus:border-primary"/></label>
          <div className="mt-4 rounded-2xl border border-border/70 bg-background/45 p-3">
            <p className="text-sm font-semibold">Кто увидит историю?</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button type="button" onClick={()=>setVisibility('everyone')} aria-pressed={visibility==='everyone'} className={`rounded-xl border px-3 py-2.5 text-left text-xs transition duration-200 ${visibility==='everyone'?'border-primary bg-primary/10 text-primary shadow-sm':'border-border bg-background/50 text-muted-foreground hover:border-primary/40'}`}>
                <span className="block font-semibold">Все</span><span className="mt-1 block opacity-75">История видна всем</span>
              </button>
              <button type="button" onClick={()=>setVisibility('contacts')} aria-pressed={visibility==='contacts'} className={`rounded-xl border px-3 py-2.5 text-left text-xs transition duration-200 ${visibility==='contacts'?'border-primary bg-primary/10 text-primary shadow-sm':'border-border bg-background/50 text-muted-foreground hover:border-primary/40'}`}>
                <span className="block font-semibold">Контакты</span><span className="mt-1 block opacity-75">С кем есть личный чат</span>
              </button>
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">Для режима «Контакты» учитываются участники ваших личных чатов. Заблокированные пользователи не увидят историю.</p>
          </div>
          {error ? <p role="alert" className="mt-3 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p> : null}
          {uploadingMedia ? <div className="mt-3 flex items-center gap-2 rounded-xl bg-primary/8 px-3 py-2 text-xs text-primary"><span className="size-2 animate-pulse rounded-full bg-primary"/>Загружаем медиа в защищённое хранилище…</div> : null}
          <button type="button" disabled={busy || (!text.trim() && !mediaFile)} onClick={()=>void publish()} className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground shadow-lg shadow-primary/15 transition duration-200 hover:brightness-110 active:scale-[0.99] disabled:opacity-40">{busy?'Публикуем…':'Опубликовать историю'}</button>
        </div>
      </div> : null}

      {active !== null && stories[active] ? <StoryViewer story={stories[active]} viewerId={currentUserId} onClose={()=>setActive(null)} onPrevious={()=>setActive((value)=>value!==null&&value>0?value-1:null)} onNext={()=>setActive((value)=>value!==null&&value<stories.length-1?value+1:null)}/> : null}
    </>
  )
}

function StoryViewer({ story, viewerId, onClose, onPrevious, onNext }: { story: StoryItem; viewerId?: string; onClose: () => void; onPrevious: () => void; onNext: () => void }) {
  const [viewsOpen, setViewsOpen] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const [saveBusy, setSaveBusy] = useState(false)
  const [viewers, setViewers] = useState<Array<{ viewerName: string; avatarUrl?: string | null; viewedAt: string }>>([])
  const [hiddenCount, setHiddenCount] = useState(0)
  const [viewsLoading, setViewsLoading] = useState(false)
  const [viewsError, setViewsError] = useState('')

  useEffect(() => {
    setViewsOpen(false)
    setViewers([])
    setHiddenCount(0)
    setViewsError('')
    setIsSaved(false)
    void fetch('/api/stories/saved?storyId=' + encodeURIComponent(story.id), { cache: 'no-store' }).then(response=>response.json()).then(data=>setIsSaved(data.isSaved===true)).catch(()=>undefined)
    if (!viewerId || viewerId === story.userId) return
    void fetch('/api/stories/' + encodeURIComponent(story.id) + '/views', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }).catch(() => undefined)
  }, [story.id, story.userId, viewerId])

  async function toggleSaved() {
    if (saveBusy) return
    setSaveBusy(true)
    try {
      const response = await fetch('/api/stories/saved', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ storyId: story.id, action: isSaved ? 'remove' : 'save' }) })
      const data = await response.json()
      if (!response.ok) { if (response.status === 403 && data.code === 'PLUS_REQUIRED') { openPlusGate('Сохранение большего количества историй'); return } throw new Error(data.error || 'Не удалось сохранить историю') }
      setIsSaved(data.isSaved === true)
    } catch { /* Состояние остаётся прежним; пользователь может повторить. */ }
    finally { setSaveBusy(false) }
  }

  async function loadViews() {
    setViewsLoading(true)
    setViewsError('')
    try {
      const response = await fetch('/api/stories/' + encodeURIComponent(story.id) + '/views', { cache: 'no-store' })
      const data = await response.json()
      if (!response.ok) { if (response.status === 403 && data.code === 'PLUS_REQUIRED') { openPlusGate('Полная история просмотров'); return } throw new Error(data.error || 'Не удалось загрузить просмотры') }
      setViewers(data.viewers || [])
      setHiddenCount(Number(data.hiddenCount || 0))
      setViewsOpen(true)
    } catch (error) {
      setViewsError(error instanceof Error ? error.message : 'Ошибка загрузки просмотров')
    } finally {
      setViewsLoading(false)
    }
  }

  return <div className="fixed inset-0 z-[105] flex items-center justify-center bg-foreground/70 p-0 backdrop-blur-xl sm:p-5" role="dialog" aria-modal="true" aria-label="История">
    <div className="relative flex h-full w-full max-w-md flex-col justify-between overflow-hidden bg-gradient-to-br from-primary to-accent p-5 text-primary-foreground sm:h-[86dvh] sm:rounded-4xl">
      <div className="flex items-center gap-3 pt-[max(env(safe-area-inset-top),0.5rem)]">
        <Avatar initials={(story.authorName||'С').split(/\s+/).slice(0,2).map((part)=>part[0]).join('').toUpperCase()} tone="ink" size={40} src={story.avatarUrl}/>
        <div className="min-w-0 flex-1"><p className="font-semibold">{story.authorName}</p><p className="text-xs text-primary-foreground/70">{new Date(story.createdAt).toLocaleString('ru-RU')}</p></div>
        <button type="button" onClick={()=>void toggleSaved()} disabled={saveBusy} aria-label={isSaved?'Убрать из сохранённых':'Сохранить историю'} title={isSaved?'Убрать из сохранённых':'Сохранить историю'} className="flex size-9 items-center justify-center rounded-full bg-primary-foreground/15 transition hover:scale-105 hover:bg-primary-foreground/25 active:scale-95 disabled:opacity-50"><Bookmark className="size-4" fill={isSaved?'currentColor':'none'}/></button>
        
        {viewerId === story.userId ? <button type="button" onClick={()=>void loadViews()} disabled={viewsLoading} className="rounded-full bg-primary-foreground/15 px-3 py-2 text-xs font-semibold disabled:opacity-50">{viewsLoading?'…':'Просмотры'}</button> : null}
        <IconButton label="Закрыть историю" onClick={onClose} className="text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"><X className="size-5"/></IconButton>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-5 px-4 py-5 text-center">{story.media ? <div className="pg-dialog-enter flex max-h-[58dvh] w-full items-center justify-center overflow-hidden rounded-3xl bg-black/15 shadow-2xl ring-1 ring-white/15">{story.media.type === 'video' ? <video src={cloudinaryDeliveryUrl(story.media.url, 'video')} controls playsInline preload="metadata" className="max-h-[58dvh] w-full object-contain"/> : <img src={cloudinaryDeliveryUrl(story.media.url, 'image')} loading="lazy" decoding="async" alt="Фото в истории" className="max-h-[58dvh] w-full object-contain"/>}</div> : null}<div className="max-w-full">{story.text ? <p className="font-display text-3xl font-bold leading-tight">{story.text}</p> : null}{story.caption?<p className="mt-4 inline-flex rounded-full bg-primary-foreground/20 px-4 py-2 text-sm backdrop-blur">{story.caption}</p>:null}</div></div>
      <div className="flex items-center justify-between pb-[max(env(safe-area-inset-bottom),0.5rem)]"><button type="button" onClick={onPrevious} className="flex items-center gap-1 rounded-full bg-primary-foreground/15 px-4 py-2 text-sm"><ChevronLeft className="size-4"/>Назад</button><button type="button" onClick={onNext} className="flex items-center gap-1 rounded-full bg-primary-foreground/15 px-4 py-2 text-sm">Далее<ChevronRight className="size-4"/></button></div>
    </div>
    {viewsError ? <div role="alert" className="absolute bottom-5 left-4 right-4 mx-auto max-w-md rounded-xl bg-black/70 p-3 text-sm text-white">{viewsError}</div> : null}
    {viewsOpen ? <div className="absolute inset-0 z-10 flex items-end justify-center bg-black/55 p-3 backdrop-blur-sm sm:items-center" onClick={()=>setViewsOpen(false)}>
      <section role="dialog" aria-modal="true" aria-label="История просмотров" className="w-full max-w-md rounded-3xl border border-white/15 bg-background p-4 text-foreground shadow-2xl" onClick={(event)=>event.stopPropagation()}>
        <div className="flex items-center justify-between"><div><h2 className="text-lg font-bold">Просмотры истории</h2><p className="text-xs text-muted-foreground">Видимые просмотры: {viewers.length}</p></div><button type="button" onClick={()=>setViewsOpen(false)} className="rounded-full p-2 hover:bg-foreground/8" aria-label="Закрыть"><X className="size-5"/></button></div>
        {hiddenCount>0 ? <p className="mt-3 rounded-xl bg-primary/10 px-3 py-2 text-xs text-primary">Ещё {hiddenCount} скрытых просмотров в режиме инкогнито. Имена пользователей не раскрываются.</p> : null}
        <div className="mt-3 max-h-[45dvh] space-y-2 overflow-y-auto">{viewers.length ? viewers.map((item,index)=><div key={item.viewerName+'-'+item.viewedAt+'-'+index} className="flex items-center gap-3 rounded-xl bg-foreground/5 p-2"><Avatar initials={(item.viewerName||'П').slice(0,1).toUpperCase()} tone="accent" size={36} src={item.avatarUrl}/><span className="min-w-0 flex-1 truncate text-sm font-medium">{item.viewerName}</span><span className="text-[10px] text-muted-foreground">{new Date(item.viewedAt).toLocaleString('ru-RU')}</span></div>) : <p className="py-6 text-center text-sm text-muted-foreground">Пока нет видимых просмотров.</p>}</div>
      </section>
    </div> : null}
  </div>
}
