'use client'

import { useEffect, useState } from 'react'
import { Activity, ArrowLeft, ChartNoAxesCombined, CircleHelp, ShieldAlert, Sparkles, Trophy, UserRound } from 'lucide-react'
import { ProfileOverlay } from '../profile/profile-view'

type Criterion = { id:string; title:string; score:number|null; status:string; detail:string }
type Person = { userId:string; name:string; avatarUrl?:string|null; overall:number|string; criteria:Criterion[]; isOwner?:boolean }

function ScoreLine({ points, company }: { points:any[]; company:boolean }) {
  const values = points.filter(p=>Number.isFinite(Number(p.score)))
  const coords = values.map((p,i)=>{
    const x = values.length===1 ? 300 : 18 + i/(values.length-1)*564
    const y = 112 - Number(p.score)*0.92
    return {x,y,score:Number(p.score),date:p.score_date}
  })
  const polyline = coords.map(p=>\`\${p.x},\${p.y}\`).join(' ')
  return <div className="mt-4 rounded-2xl bg-background/45 p-3">
    <div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold text-muted-foreground">{company?'Средняя оценка сотрудников':'Моя оценка'}</span><span className="text-[10px] text-muted-foreground">30 дней</span></div>
    <svg viewBox="0 0 600 140" role="img" aria-label="График оценки за последние 30 дней" className="h-40 w-full overflow-visible">
      {[20,45,70,95,120].map(y=><line key={y} x1="18" x2="582" y1={y} y2={y} stroke="currentColor" opacity=".10" strokeDasharray="4 5"/>)}
      <polyline points={polyline} fill="none" stroke="var(--primary)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
      {coords.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r="5" fill="var(--primary)" stroke="var(--background)" strokeWidth="2"><title>{p.date}: {p.score} баллов</title></circle>)}
      <text x="18" y="136" fill="currentColor" opacity=".55" fontSize="10">30 дней назад</text>
      <text x="582" y="136" textAnchor="end" fill="currentColor" opacity=".55" fontSize="10">Сегодня</text>
    </svg>
    {!coords.length ? <p className="text-center text-xs text-muted-foreground">История оценок начнёт накапливаться после запуска статистики.</p> : coords.length===1 ? <p className="text-center text-xs text-muted-foreground">Сохранена первая точка. График будет строиться по мере ежедневных обновлений.</p> : null}
  </div>
}

export function CompanyStatisticsView() {
  const [data,setData]=useState<any>(null)
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [selected,setSelected]=useState<string|null>(null)
  async function load(){
    try{const r=await fetch('/api/company-agent-statistics',{cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Не удалось загрузить статистику');setData(d);setError('')}
    catch(e){setError(e instanceof Error?e.message:'Ошибка загрузки статистики')}
    finally{setLoading(false)}
  }
  useEffect(()=>{void load();const timer=window.setInterval(()=>void load(),60000);return()=>window.clearInterval(timer)},[])
  if(loading&&!data)return <div className="glass rounded-3xl p-5 text-sm text-muted-foreground">Agent рассчитывает показатели…</div>
  if(error&&!data)return <div className="glass rounded-3xl p-5 text-sm text-destructive">{error}</div>
  const mine=data?.mine||{},criteria=(data?.criteria||[]) as Criterion[],people=(data?.employees||[]) as Person[]
  return <section className="flex flex-col gap-4">
    <div className="glass glass-sheen rounded-3xl p-4">
      <p className="text-xs font-bold tracking-widest text-primary">AGENT · АНАЛИТИКА</p>
      <h2 className="mt-1 font-display text-2xl font-bold">Моя статистика</h2>
      <p className="mt-1 text-sm text-muted-foreground">Оценка формируется по подтверждённым данным сервера. Каждый критерий можно проверить.</p>
      <div className="mt-4 flex items-end justify-between gap-3">
        <div><p className="text-xs text-muted-foreground">Общая оценка</p><p className="mt-1 font-display text-5xl font-bold tabular-nums">{mine.overall==='∞'?'∞':mine.overall??'—'}<span className="ml-1 text-base font-semibold text-muted-foreground">{mine.overall==='∞'?'':'/100'}</span></p></div>
        <span className="rounded-2xl bg-primary/10 p-3 text-primary"><Sparkles className="size-7"/></span>
      </div>
      <ScoreLine points={data?.chart||[]} company={data?.chartScope==='company'}/>
    </div>
    <div className="glass glass-sheen rounded-3xl p-4">
      <div className="flex items-center gap-2"><Activity className="size-5 text-primary"/><h3 className="font-bold">Критерии оценки</h3></div>
      <div className="mt-3 space-y-3">
        {criteria.map((item)=> <article key={item.id} className="rounded-2xl bg-background/45 p-3">
          <div className="flex items-center justify-between gap-3"><b className="text-sm">{item.title}</b><strong className="shrink-0 text-sm tabular-nums">{item.score===null?'Ожидает':\`\${item.score}/100\`}</strong></div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-foreground/8"><div className="h-full rounded-full bg-primary transition-all" style={{width:item.score===null?'0%':\`\${item.score}%\`}}/></div>
          <p className="mt-2 text-xs text-muted-foreground">{item.detail}</p>
          <p className="mt-1 text-[10px] text-muted-foreground">{item.status}</p>
        </article>)}
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">Шкала 0–100. Выполнение заданий — доля завершённых назначений за 30 дней; штрафы уменьшают балл; зарплата сравнивается с предыдущей неделей. Активность в группе пока не оценивается: правила ещё не заданы.</p>
    </div>
    <div className="glass glass-sheen rounded-3xl p-4">
      <div className="mb-3 flex items-center gap-2"><Trophy className="size-5 text-primary"/><h3 className="font-bold">Статистика сотрудников</h3></div>
      {mine.isOwner?<p className="mb-3 rounded-xl bg-primary/8 p-3 text-sm font-semibold">Босс команды: безлимит. Ниже — индивидуальные оценки сотрудников.</p>:null}
      <div className="space-y-2">
        {people.map(person=><button key={person.userId} type="button" onClick={()=>setSelected(person.userId)} className="flex w-full items-center gap-3 rounded-2xl bg-background/45 p-3 text-left transition hover:bg-primary/5">
          <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-sm font-bold text-primary">{person.avatarUrl?<img src={person.avatarUrl} alt="" className="size-full object-cover"/>:<UserRound className="size-5"/>}</span>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{person.name}</span><span className="block text-xs text-muted-foreground">{person.criteria?.filter(x=>x.score!==null).length||0} критерия рассчитано</span></span>
          <strong className="text-lg tabular-nums">{person.overall}</strong>
        </button>)}
        {!people.length?<p className="text-sm text-muted-foreground">Пока нет сотрудников для отображения.</p>:null}
      </div>
    </div>
    {selected?<ProfileOverlay userId={selected} onClose={()=>setSelected(null)}/>:null}
  </section>
}
