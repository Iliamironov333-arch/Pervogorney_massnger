'use client'

import { useMemo, useState } from 'react'
import { ArrowDownLeft, ArrowLeft, ArrowRight, ArrowUpRight, Eye, RotateCcw, RotateCw, ZoomIn, ZoomOut } from 'lucide-react'

type Room = { id: string; name: string; x: number; y: number; w: number; h: number; color: string; detail: string; items: { label: string; x: number; y: number }[] }

const rooms: Room[] = [
  { id: 'spa', name: 'SPA', x: 0, y: 0, w: 3, h: 2.2, color: '#b8c6b8', detail: 'Зона SPA. На схеме отмечен отдельный гамак и небольшой стол.', items: [{ label: 'Г.', x: .45, y: .55 }, { label: 'СТ.', x: 2.15, y: .35 }] },
  { id: 'left-room', name: 'Комната', x: 3, y: 0, w: 2.1, h: 2.2, color: '#c7b9a6', detail: 'Помещение слева от верхнего коридора. Название пока оставлено нейтральным, чтобы не придумывать его.', items: [{ label: 'Хор и двор', x: 1.05, y: 1.05 }] },
  { id: 'upper-corridor', name: 'Коридор', x: 5.1, y: 0, w: 2.1, h: 1, color: '#c7cbd2', detail: 'Верхний коридор, соединяющий помещения верхней части здания.', items: [] },
  { id: 'butler', name: 'Комната дворецкого', x: 5.1, y: 1, w: 2.1, h: 2, color: '#c8b7d8', detail: 'Комната дворецкого расположена между двумя коридорами и комнатой босса. На схеме внутри отмечены столы/стулья.', items: [{ label: 'СТ.', x: 1.7, y: .75 }, { label: 'СТ.', x: 1.05, y: 1.7 }] },
  { id: 'boss', name: 'Комната босса', x: 7.2, y: 0, w: 3, h: 3, color: '#d8c29a', detail: 'Комната босса. Гамак расположен у верхнего правого края; два предмета с пометкой «СТ.» стоят ближе к нижней части комнаты.', items: [{ label: 'ГАМАК', x: 2.55, y: .35 }, { label: 'СТ.', x: .55, y: 2.15 }, { label: 'СТ.', x: 2.35, y: 2.15 }] },
  { id: 'lower-corridor', name: 'Нижний коридор', x: 1.1, y: 3.2, w: 9.1, h: .8, color: '#bdc5cc', detail: 'Нижний проход связывает входы и помещения. Его трасса на рисунке показана длинными изогнутыми линиями; здесь она представлена как единый коридор.', items: [] },
  { id: 'employees', name: 'Комната сотрудников', x: 3.2, y: 4, w: 6.8, h: 3, color: '#a9c7bc', detail: 'Большая общая комната сотрудников. Она непосредственно примыкает к комнате босса общей стеной. Гамак сотрудников находится у нижнего края комнаты — по другую сторону общей стены от гамака босса.', items: [{ label: 'СКАМ.', x: 2.5, y: .45 }, { label: 'СТОЛИК', x: 3.7, y: 1.45 }, { label: 'ГАМАК', x: 4.6, y: 2.55 }, { label: 'СКАМ.', x: 6.05, y: 1.25 }] },
]

function project(x: number, y: number, z = 0) {
  return { x: 500 + (x - y) * 47, y: 110 + (x + y) * 23 - z * 34 }
}
function points(values: { x: number; y: number }[]) { return values.map(p => `${p.x},${p.y}`).join(' ') }

export function Company3DView() {
  const [selected, setSelected] = useState('employees')
  const [rotation, setRotation] = useState(0)
  const [zoom, setZoom] = useState(1)
  const active = rooms.find(r => r.id === selected) ?? rooms[6]
  const sceneTransform = `translate(500 350) rotate(${rotation}) scale(${zoom}) translate(-500 -350)`
  const renderedRooms = useMemo(() => rooms.map(room => {
    const z = 1.05
    const a = project(room.x, room.y, z), b = project(room.x + room.w, room.y, z)
    const c = project(room.x + room.w, room.y + room.h, z), d = project(room.x, room.y + room.h, z)
    const A = project(room.x, room.y, 0), B = project(room.x + room.w, room.y, 0)
    const C = project(room.x + room.w, room.y + room.h, 0), D = project(room.x, room.y + room.h, 0)
    const center = project(room.x + room.w / 2, room.y + room.h / 2, z + .08)
    return { room, top: points([a,b,c,d]), front: points([d,c,C,D]), side: points([b,c,C,B]), center, furniture: room.items.map(item => ({ ...item, at: project(room.x + item.x, room.y + item.y, z + .12) })) }
  }), [])
  return <section className="flex flex-col gap-3 pb-24">
    <div className="overflow-hidden rounded-[28px] border border-white/30 bg-[radial-gradient(ellipse_at_50%_20%,rgba(255,255,255,.98),rgba(224,232,238,.88)_58%,rgba(191,205,216,.75))] p-3 shadow-[0_20px_60px_rgba(30,50,70,.12)] dark:border-white/10 dark:bg-[radial-gradient(ellipse_at_50%_20%,rgba(54,66,79,.95),rgba(29,39,51,.98)_70%)]">
      <div className="flex items-center justify-between gap-2 px-1 pb-2">
        <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-muted-foreground">Первогорный · архитектура</p><h2 className="text-lg font-bold tracking-tight">Здание компании · 3D</h2></div>
        <span className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-[10px] font-semibold text-primary">Черновая модель</span>
      </div>
      <div className="relative overflow-hidden rounded-2xl bg-white/25 dark:bg-black/10">
        <svg viewBox="0 0 1000 720" role="img" aria-label="Интерактивная изометрическая модель здания Первогорного" className="block h-auto w-full touch-pan-y">
          <defs><filter id="roomShadow" x="-30%" y="-30%" width="160%" height="180%"><feDropShadow dx="0" dy="10" stdDeviation="9" floodColor="#243447" floodOpacity=".18"/></filter></defs>
          <g transform={sceneTransform} filter="url(#roomShadow)">
            {renderedRooms.map(({room,top,front,side,center,furniture}) => <g key={room.id} onClick={() => setSelected(room.id)} className="cursor-pointer">
              <polygon points={front} fill={room.color} opacity=".82" stroke="#71808b" strokeWidth="1.5"/>
              <polygon points={side} fill="#657584" opacity=".58" stroke="#71808b" strokeWidth="1.5"/>
              <polygon points={top} fill={room.color} stroke={selected === room.id ? '#2876d2' : '#71808b'} strokeWidth={selected === room.id ? 4 : 1.8} opacity={selected === room.id ? 1 : .9}/>
              <polygon points={top} fill={selected === room.id ? '#ffffff' : '#ffffff'} opacity={selected === room.id ? .12 : .04}/>
              <text x={center.x} y={center.y - 7} textAnchor="middle" fontSize={room.id === 'employees' || room.id === 'butler' ? 16 : 17} fontWeight="700" fill="#243342" style={{pointerEvents:'none'}}>{room.name}</text>
              {furniture.map((item,i)=><g key={i} style={{pointerEvents:'none'}}><rect x={item.at.x-25} y={item.at.y-12} width="50" height="23" rx="8" fill="#f7f4ec" stroke="#647482" strokeWidth="1.2"/><text x={item.at.x} y={item.at.y+4} textAnchor="middle" fontSize="10" fontWeight="800" fill="#334454">{item.label}</text></g>)}
              {selected === room.id ? <circle cx={center.x} cy={center.y+22} r="5" fill="#2876d2" stroke="white" strokeWidth="2"/> : null}
            </g>)}
          </g>
          <g transform="translate(30 34)"><rect width="190" height="54" rx="16" fill="#ffffff" fillOpacity=".72" stroke="#ffffff"/><text x="16" y="22" fontSize="11" fill="#526273" fontWeight="700">ВЫБРАННОЕ ПОМЕЩЕНИЕ</text><text x="16" y="42" fontSize="15" fill="#233344" fontWeight="800">{active.name}</text></g>
        </svg>
        <div className="absolute bottom-3 right-3 flex gap-1.5">
          <button type="button" aria-label="Повернуть влево" onClick={() => setRotation(v => v-15)} className="flex size-9 items-center justify-center rounded-full border border-white/50 bg-white/80 text-slate-700 shadow backdrop-blur"><RotateCcw className="size-4"/></button>
          <button type="button" aria-label="Повернуть вправо" onClick={() => setRotation(v => v+15)} className="flex size-9 items-center justify-center rounded-full border border-white/50 bg-white/80 text-slate-700 shadow backdrop-blur"><RotateCw className="size-4"/></button>
          <button type="button" aria-label="Приблизить" onClick={() => setZoom(v => Math.min(1.3,v+.08))} className="flex size-9 items-center justify-center rounded-full border border-white/50 bg-white/80 text-slate-700 shadow backdrop-blur"><ZoomIn className="size-4"/></button>
          <button type="button" aria-label="Отдалить" onClick={() => setZoom(v => Math.max(.72,v-.08))} className="flex size-9 items-center justify-center rounded-full border border-white/50 bg-white/80 text-slate-700 shadow backdrop-blur"><ZoomOut className="size-4"/></button>
        </div>
      </div>
      <p className="px-1 pt-2 text-[11px] text-muted-foreground">Нажимай на помещения, чтобы выбрать их. Модель можно вращать и приближать кнопками.</p>
    </div>
    <article className="glass glass-sheen rounded-3xl border border-primary/15 p-4">
      <div className="flex items-center gap-2"><Eye className="size-4 text-primary"/><p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Осмотр помещения</p></div>
      <h3 className="mt-2 text-xl font-bold">{active.name}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{active.detail}</p>
      <div className="mt-3 flex flex-wrap gap-2">{active.items.map((item,i)=><span key={i} className="rounded-full border border-border/70 bg-background/40 px-3 py-1.5 text-xs font-semibold">{item.label}</span>)}</div>
    </article>
    <div className="grid grid-cols-2 gap-2">{rooms.map(room=><button type="button" key={room.id} onClick={()=>setSelected(room.id)} className={`rounded-2xl border px-3 py-3 text-left text-sm font-semibold transition ${selected===room.id?'border-primary/40 bg-primary/10 text-primary':'border-border/70 bg-background/30'}`}>{room.name}</button>)}</div>
  </section>
}
