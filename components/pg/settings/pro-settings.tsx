'use client'

import { useEffect, useState } from 'react'
import { Check, Crown, LockKeyhole, Sparkles, WandSparkles } from 'lucide-react'
import { GlassCard, SectionLabel } from '../ui'

type Feature = { id: string; title: string; description: string; group: string; availability: 'ready' | 'in-progress' | 'platform-limited' }
const groupTitles: Record<string,string> = {
  appearance: 'Оформление', chat: 'Чаты и общение', media: 'Медиа', privacy: 'Приватность',
  productivity: 'Работа и удобство', profile: 'Профиль',
}
const statusTitles = { ready: 'Готово', 'in-progress': 'В работе', 'platform-limited': 'Зависит от платформы' }

export function ProSettings() {
  const [features,setFeatures] = useState<Feature[]>([])
  const [preview,setPreview] = useState(true)
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState('')
  useEffect(() => {
    let alive = true
    fetch('/api/pro',{cache:'no-store'}).then(async r => { const data=await r.json(); if(!r.ok) throw new Error(data.error||'Не удалось загрузить PRO'); return data })
      .then(data => { if(alive) { setFeatures(Array.isArray(data.features)?data.features:[]); setPreview(data.previewMode===true) } })
      .catch(e => { if(alive) setError(e instanceof Error?e.message:'Ошибка загрузки') })
      .finally(() => { if(alive) setLoading(false) })
    return () => { alive=false }
  },[])
  const groups = [...new Set(features.map(item=>item.group))]
  return <>
    <GlassCard className="relative overflow-hidden border-primary/20 p-5">
      <div className="pointer-events-none absolute -right-8 -top-10 size-40 rounded-full bg-primary/15 blur-3xl" />
      <div className="relative flex items-center gap-3">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><Crown className="size-6"/></div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl font-bold">Первогорный PRO</p>
          <p className="text-sm text-muted-foreground">Расширенные возможности мессенджера</p>
        </div>
        <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">PRO</span>
      </div>
      <div className="relative mt-5 flex items-center gap-2 rounded-2xl bg-primary/10 px-3 py-3 text-sm">
        <Sparkles className="size-5 shrink-0 text-primary"/>
        <span><b>Предварительный доступ открыт.</b> Все функции доступны без подписки, пока раздел подписок готовится.</span>
      </div>
      <p className="relative mt-3 text-xs leading-relaxed text-muted-foreground">Это тестовый режим, а не активная платная подписка. Покупки и списания пока не подключены.</p>
    </GlassCard>
    <div>
      <SectionLabel>Возможности PRO</SectionLabel>
      {loading ? <GlassCard className="p-4 text-sm text-muted-foreground">Загружаем каталог…</GlassCard> : error ? <GlassCard className="p-4 text-sm text-destructive">{error}</GlassCard> : groups.map(group=><div key={group} className="mb-4">
        <h3 className="mb-2 px-1 text-sm font-semibold text-muted-foreground">{groupTitles[group]||group}</h3>
        <GlassCard className="overflow-hidden">
          <ul className="divide-y divide-border">
            {features.filter(item=>item.group===group).map(feature=><li key={feature.id} className="flex items-start gap-3 px-4 py-3.5">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><WandSparkles className="size-4"/></span>
              <span className="min-w-0 flex-1"><b className="block text-sm">{feature.title}</b><span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{feature.description}</span></span>
              <span className="mt-1 flex shrink-0 items-center gap-1 text-[10px] font-semibold text-primary">{feature.availability==='ready'?<Check className="size-3"/>:<LockKeyhole className="size-3 opacity-60"/>}{statusTitles[feature.availability]}</span>
            </li>)}
          </ul>
        </GlassCard>
      </div>)}
    </div>
    <p className="text-xs leading-relaxed text-muted-foreground">Пока режим предварительного доступа включён, PRO-функции не блокируются. Когда появится подписка, доступ будет проверяться централизованно, а обычные функции мессенджера останутся бесплатными.</p>
  </>
}
