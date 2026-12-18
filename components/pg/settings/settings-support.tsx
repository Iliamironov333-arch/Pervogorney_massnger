'use client'

import { Sparkles } from 'lucide-react'
import { useApp } from '../app-provider'

export function SettingsSupport() {
  const { setTab } = useApp()
  return <section className="glass glass-sheen rounded-3xl p-4">
    <h3 className="flex items-center gap-2 font-bold"><Sparkles className="size-4 text-primary"/>Поддержка платформы</h3>
    <p className="mt-1 text-sm text-muted-foreground">Задайте вопрос нашему Agent — он поможет разобраться с возможностями и работой Первогорного.</p>
    <button type="button" onClick={() => setTab('agent')} className="mt-3 h-11 w-full rounded-full bg-primary font-semibold text-primary-foreground transition active:scale-[0.98]">
      Открыть Agent
    </button>
  </section>
}
