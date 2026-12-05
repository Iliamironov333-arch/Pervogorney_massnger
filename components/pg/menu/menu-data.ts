import {
  Bot,
  Building2,
  CalendarDays,
  ChartColumn,
  ClipboardList,
  FileText,
  Gamepad2,
  Gauge,
  Hammer,
  MessageSquareWarning,
  ShieldCheck,
  Trophy,
  Users,
  type LucideIcon,
} from 'lucide-react'

export interface ShopProduct {
  id: string
  name: string
  category: string
  price: number
}

export interface ShopStore {
  id: string
  name: string
  description: string
  products: ShopProduct[]
  sharedCatalog?: string
}

export const gamesStores: ShopStore[] = [
  {
    id: 'tolan',
    name: 'Tolan',
    description: 'Игровые предметы и эффекты',
    products: [
      { id: 'tolan-time', name: 'Дополнительное время', category: '+ бонус', price: 3 },
      { id: 'tolan-slow', name: 'Зелье замедления (30 сек.)', category: 'Эффект', price: 2 },
      { id: 'tolan-invisible', name: 'Зелье невидимости (30 сек.)', category: 'Эффект', price: 4 },
      { id: 'tolan-tornado', name: 'Торнадо на игрока', category: 'Атака', price: 4 },
      { id: 'tolan-shield', name: 'Щит', category: 'Защита', price: 2 },
    ],
  },
  {
    id: 'colours',
    name: 'Colours',
    description: 'Время, управление раундом и эффекты',
    products: [
      { id: 'colours-time', name: '+50 к времени вам', category: 'Бонус времени', price: 1 },
      { id: 'colours-freeze', name: 'Заморозить раунд', category: 'Контроль', price: 3 },
      { id: 'colours-nemo', name: 'Немо-отпрос I', category: 'Эффект', price: 3 },
      { id: 'colours-rule', name: 'Отключить правило', category: 'Наблюдательство', price: 1 },
      { id: 'colours-color', name: 'Сменить цвет', category: 'Кастомизация', price: 2 },
      { id: 'colours-shield', name: 'Щит времени', category: 'Защита', price: 2 },
    ],
  },
  {
    id: 'tasks',
    name: 'Tasks',
    description: 'Купоны, награды и управление заданиями',
    products: [
      { id: 'tasks-vip-coupon', name: '1× VIP-купон', category: 'Pay Payments', price: 6 },
      { id: 'tasks-coupon', name: '1× купон', category: 'Pay Payments', price: 2 },
      { id: 'tasks-double-rewards', name: '×2 импортных наград', category: 'Silver', price: 5 },
      { id: 'tasks-more', name: 'Больше заданий', category: '1 десерт', price: 3 },
      { id: 'tasks-second-chance', name: 'Второй шанс', category: '1 десерт', price: 4 },
      { id: 'tasks-take', name: 'Отобрать задания', category: 'Только с разрешения', price: 4 },
      { id: 'tasks-offer', name: 'Своё предложение', category: 'Предложение', price: 4 },
      { id: 'tasks-create', name: 'Создать своё задание', category: 'Создание', price: 5 },
    ],
  },
  {
    id: 'gazebo',
    name: 'Беседка',
    description: 'Тот же каталог, что и у Tolan',
    products: [],
    sharedCatalog: 'tolan',
  },
]

export interface MenuCategory {
  id: string
  title: string
  description: string
  icon: LucideIcon
  items: string[]
  note?: string
  restricted?: boolean
}

export const menuCategories: MenuCategory[] = [
  {
    id: 'company',
    title: 'Компания',
    description: 'Новости, объявления и структура',
    icon: Building2,
    items: ['Главная компании', 'Новости', 'Объявления', 'О компании', 'Структура компании', 'Организационная схема', 'История компании'],
  },
  {
    id: 'employees',
    title: 'Сотрудники',
    description: 'Карточки, должности и кадровые изменения',
    icon: Users,
    items: ['Общий список', 'Карточки сотрудников', 'Должности', 'Профессии', 'Ранги', 'История назначений', 'Кадровые изменения', 'Активность сотрудников'],
  },
  {
    id: 'leagues',
    title: 'Лиги и кубки',
    description: 'Около 100 лиг, кубки за реальные задачи',
    icon: Trophy,
    items: ['Все лиги', 'Моя лига', 'Таблица лидеров', 'Кубки', 'История начислений', 'Преимущества', 'Достижения', 'История переходов'],
    note: 'Кубки начисляются только за выполненные задачи. Преимущества лиг активируются автоматически по утверждённым правилам.',
  },
  {
    id: 'tasks',
    title: 'Задачи',
    description: 'От новых до архива, создание заданий',
    icon: ClipboardList,
    items: ['Все задачи', 'Мои задачи', 'Новые', 'Активные', 'На проверке', 'Выполненные', 'Отклонённые', 'Просроченные', 'Архив', 'Создание задания'],
  },
  {
    id: 'percent',
    title: 'Рабочие проценты',
    description: 'Рабочие дни, отдых и предупреждения',
    icon: Gauge,
    items: ['Текущий процент', 'История начислений', 'История расходов', 'Рабочие дни', 'Отдых', 'Заявки на отдых', 'Предупреждения', 'История изменений'],
    note: 'Проценты за рабочие дни расходуются на отдых. При 0% действует система из трёх предупреждений.',
  },
  {
    id: 'events',
    title: 'Мероприятия',
    description: 'Календарь, регистрация и отчёты',
    icon: CalendarDays,
    items: ['Календарь', 'Предстоящие мероприятия', 'Текущие мероприятия', 'Завершённые мероприятия', 'Регистрация участников', 'Организаторы', 'Планирование', 'Отчёты', 'Архив'],
  },
  {
    id: 'projects',
    title: 'Проекты',
    description: 'Снежный отель, зона гамаков и другие',
    icon: Hammer,
    items: ['Все проекты', 'Активные', 'Планируемые', 'Завершённые', 'Этапы реализации', 'Ответственные', 'Участники', 'Ресурсы', 'Отчёты'],
  },
  {
    id: 'documents',
    title: 'Документы',
    description: 'Законы, приказы и история редакций',
    icon: FileText,
    items: ['Законы', 'Статьи', 'Приказы', 'Распоряжения', 'Решения', 'Штрафные документы', 'Предупреждения', 'Отчёты', 'Архив документов'],
  },
  {
    id: 'professions',
    title: 'Профессии и должности',
    description: 'Обязанности, полномочия, назначения',
    icon: ShieldCheck,
    items: ['Каталог профессий', 'Каталог должностей', 'Обязанности', 'Полномочия', 'Назначения', 'История изменений'],
    note: 'Ранги, лиги, должности и профессии — независимые системы.',
  },
  {
    id: 'appeals',
    title: 'Жалобы и обращения',
    description: 'Статусы и история рассмотрения',
    icon: MessageSquareWarning,
    items: ['Создать обращение', 'Мои обращения', 'Ожидающие рассмотрения', 'Рассматриваемые', 'Завершённые', 'Архив'],
  },
  {
    id: 'stats',
    title: 'Статистика',
    description: 'Графики и рабочие показатели',
    icon: ChartColumn,
    items: ['Общая статистика', 'Статистика сотрудников', 'Статистика задач', 'Статистика лиг', 'Динамика кубков', 'Рабочие показатели', 'Мероприятия', 'Проекты', 'Аналитические графики', 'Отчёты'],
  },
  {
    id: 'games',
    title: 'Первогорный Games',
    description: 'Четыре магазина, товары и игровые события',
    icon: Gamepad2,
    items: ['Tolan', 'Colours', 'Tasks', 'Беседка'],
    note: 'Цены указаны в изумрудах. Tolan и Беседка используют общий каталог.',
  },
  {
    id: 'agent',
    title: 'Agent',
    description: 'ИИ-помощник по делам компании',
    icon: Bot,
    items: ['ИИ-помощник', 'Вопросы компании', 'Поиск по документам', 'Помощь сотрудникам', 'Навигация', 'Обработка обращений'],
  },
  {
    id: 'admin',
    title: 'Администрирование',
    description: 'Только для уполномоченных лиц',
    icon: ShieldCheck,
    restricted: true,
    items: ['Панель руководителя', 'Управление сотрудниками', 'Управление должностями', 'Управление профессиями', 'Управление рангами', 'Управление лигами', 'Управление кубками', 'Управление задачами', 'Управление рабочими процентами', 'Управление мероприятиями', 'Управление проектами', 'Управление законами', 'Управление документами', 'Рассмотрение жалоб', 'Управление доступом', 'Журнал действий', 'Системные настройки'],
  },
]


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
