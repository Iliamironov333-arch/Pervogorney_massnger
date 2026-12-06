export interface LeagueLevel {
  name: string
  cups?: number
  note?: string
}

export interface League {
  id: string
  name: string
  rank: number
  subtitle: string
  color: string
  levels: LeagueLevel[]
}

export const companyLeagues: League[] = [
  { id: 'coal', name: 'Угольная лига', rank: 1, subtitle: 'Начальные уровни', color: 'slate', levels: [
    { name: 'Лентяй', cups: 0 }, { name: 'Наёмник', cups: 25 }, { name: 'Служанка', cups: 60 },
    { name: 'Поклонник', cups: 90 }, { name: 'Кадет', cups: 120 }, { name: 'Игрок III', cups: 160 },
    { name: 'Игрок II', cups: 210 }, { name: 'Игрок I', cups: 280 },
  ]},
  { id: 'wood', name: 'Деревянная лига', rank: 2, subtitle: 'Продвижение сотрудника', color: 'amber', levels: [
    { name: 'Продолжающий сотрудник', cups: 350 }, { name: 'Помощник III', cups: 420 }, { name: 'Помощник II', cups: 500 },
  ]},
  { id: 'stone', name: 'Каменная лига', rank: 3, subtitle: 'Уровни стремительных игроков', color: 'stone', levels: [
    { name: 'Молодец', cups: 600 }, { name: 'Молодец II', cups: 680 }, { name: 'Молодец I', cups: 760 },
    { name: 'Стремительный III', cups: 840 }, { name: 'Стремительный II', cups: 920 }, { name: 'Стремительный I', cups: 1000 },
  ]},
  { id: 'gold', name: 'Золотая лига', rank: 4, subtitle: 'Уровни VIP-игроков', color: 'yellow', levels: [
    { name: 'VIP-клиент', cups: 1100 }, { name: 'Магистр', cups: 1250 }, { name: 'Советник', cups: 1400 },
    { name: 'Казначей I', cups: 1550 }, { name: 'Командир III', cups: 1700 }, { name: 'Командир II', cups: 1850 },
    { name: 'Командир I', cups: 2000 }, { name: 'Барин III', cups: 2150 }, { name: 'Барин II', cups: 2300 },
    { name: 'Барин I', cups: 2450 }, { name: 'Золотоискатель', cups: 2600 }, { name: 'Император', cups: 2800 },
  ]},
  { id: 'emerald', name: 'Изумрудная лига', rank: 5, subtitle: 'Судейские, медийные и учёные уровни', color: 'emerald', levels: [
    { name: 'Судья', cups: 2500 }, { name: 'Хан', cups: 2700 }, { name: 'Головорез', cups: 2900 },
    { name: 'Медиа-лига', cups: 3100 }, { name: 'Дуэтист', cups: 3300 }, { name: 'Трибунал', cups: 3500 },
    { name: 'Учёный III', cups: 3700 }, { name: 'Учёный II', cups: 3900 }, { name: 'Учёный I', cups: 4100 },
    { name: 'Лига III', cups: 4300 }, { name: 'Лига II', cups: 4500 }, { name: 'Лига I', cups: 4700 },
  ]},
  { id: 'ruby', name: 'Рубиновая лига', rank: 6, subtitle: 'Высшие титулы', color: 'rose', levels: [
    { name: 'Паж', cups: 5200 }, { name: 'Пан', cups: 5500 }, { name: 'Король', cups: 5800 },
    { name: 'Министр', cups: 6100 }, { name: 'Герцог', cups: 6400 }, { name: 'Император III', cups: 6700 },
    { name: 'Император II', cups: 7000 }, { name: 'Император I', cups: 7300 }, { name: 'Гипнотизёр III', cups: 7600 },
    { name: 'Колдун III', cups: 7900 }, { name: 'Колдун II', cups: 8200 }, { name: 'Колдун I', cups: 8500 },
  ]},
  { id: 'diamond', name: 'Алмазная лига', rank: 7, subtitle: 'Великие колдуны и финансисты', color: 'sky', levels: [
    { name: 'Великий колдун III', cups: 8700 }, { name: 'Великий колдун II', cups: 8850 },
    { name: 'Великий колдун I', cups: 9000 }, { name: 'Римский папа II', cups: 9150 },
    { name: 'Казначей II', cups: 9300 }, { name: 'Римский папа I', cups: 9450 },
    { name: 'Казначей I', cups: 9600 }, { name: 'Гипнотизёр II', cups: 9750 },
    { name: 'Гипнотизёр I', cups: 9900 }, { name: 'Финалист 99', cups: 10050 },
  ]},
  { id: 'aquamarine', name: 'Зачарованная аквамариновая лига', rank: 8, subtitle: 'Особые уровни', color: 'cyan', levels: [
    { name: 'Казимир', cups: 10100 }, { name: 'Казначей', cups: 10400 },
  ]},
  { id: 'premium', name: 'Премиум-лига', rank: 9, subtitle: 'Лига писца и мудрецов', color: 'violet', levels: [
    { name: 'Писец', cups: 10500 }, { name: 'Мудрец III', cups: 10700 },
    { name: 'Мудрец II', cups: 10900 }, { name: 'Мудрец I', cups: 12300 },
  ]},
  { id: 'royal', name: 'Королевская лига', rank: 10, subtitle: 'Уровни боссов команды', color: 'amber', levels: [
    { name: 'Призёр', cups: 13000 }, { name: 'Элитный член', cups: 13500 },
    { name: 'Капитан третьей степени', cups: 14000 }, { name: 'Капитан второй степени', cups: 14500 },
    { name: 'Капитан первой степени', cups: 15000 }, { name: 'Проверка', cups: 15500 },
    { name: 'Босс команды', cups: 16000 },
  ]},
]

export function getLeagueProgress(cups: number, isOwner = false) {
  if (isOwner) return { leagueId: 'royal', leagueName: 'Босс команды', levelName: 'Босс команды', currentCups: cups, nextCups: null as number | null, nextLevel: null as string | null }
  const all = companyLeagues.flatMap((league) => league.levels.filter((level) => level.cups !== undefined).map((level) => ({ league, level, cups: level.cups as number }))).sort((a, b) => a.cups - b.cups)
  const current = all.filter((item) => item.cups <= cups).at(-1) ?? all[0]
  const next = all.find((item) => item.cups > cups) ?? null
  return { leagueId: current.league.id, leagueName: current.league.name, levelName: current.level.name, currentCups: cups, nextCups: next?.cups ?? null, nextLevel: next?.level.name ?? null }
}
