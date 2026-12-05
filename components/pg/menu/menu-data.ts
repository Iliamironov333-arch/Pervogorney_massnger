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
  {
    id: 'coal', name: 'Угольная лига', rank: 1, subtitle: 'Уровни отстающих', color: 'slate',
    levels: [
      { name: 'Лентяй', cups: 0 },
      { name: 'Бездельник', cups: 25 },
      { name: 'Скучанка', cups: 60 },
      { name: 'Помощник', cups: 80 },
      { name: 'Картель', cups: 100 },
      { name: 'Игрок III', cups: 150 },
      { name: 'Игрок II', cups: 210 },
      { name: 'Игрок I', cups: 280 },
    ],
  },
  {
    id: 'wood', name: 'Деревянная лига', rank: 2, subtitle: 'Продолжающие уровни', color: 'amber',
    levels: [
      { name: 'Начальный уровень', cups: 300, note: 'Надпись на карточке частично размыта' },
      { name: 'Сотрудник начальный', cups: 360 },
      { name: 'Помощник III', cups: 400 },
      { name: 'Помощник II', cups: 450 },
    ],
  },
  {
    id: 'copper', name: 'Медная лига', rank: 3, subtitle: 'Уровни трудолюбивых игроков', color: 'orange',
    levels: [
      { name: 'Молодец', cups: 430 },
      { name: 'Помощник II', cups: 550 },
      { name: 'Младший I', cups: 590 },
      { name: 'Сотрудник III', cups: 650 },
      { name: 'Сотрудник II', cups: 740 },
      { name: 'Сотрудник I', cups: 840 },
    ],
  },
  {
    id: 'gold', name: 'Золотая лига', rank: 4, subtitle: 'Уровни VIP-игроков', color: 'yellow',
    levels: [
      { name: 'VIP-клиент', cups: 900 },
      { name: 'Магистр', cups: 930 },
      { name: 'Советник', cups: 890, note: 'Порог на карточке выглядит как 890; расположен после Магистра на схеме' },
      { name: 'Назначенец I', cups: 950 },
      { name: 'Командир III', cups: 1000 },
      { name: 'Командир II', cups: 1060 },
      { name: 'Командир I', cups: 1100 },
      { name: 'Барон III', cups: 1200 },
      { name: 'Барон II', cups: 1250 },
      { name: 'Барон I', cups: 1300 },
      { name: 'Золотой ...', cups: 1390, note: 'Название на карточке неразборчиво' },
      { name: 'Магистрат', cups: 1450, note: 'Название требует подтверждения по более чёткому снимку' },
    ],
  },
  {
    id: 'emerald', name: 'Изумрудная лига', rank: 5, subtitle: 'Уровни 2-й степени', color: 'emerald',
    levels: [
      { name: 'Скуф', cups: 1600 },
      { name: 'Хан', cups: 1800 },
      { name: 'Головорез', cups: 1900 },
      { name: 'Ниндзя-лига', cups: 2000 },
      { name: 'Авторитет', cups: 2200 },
      { name: 'Гребунал', cups: 2500 },
      { name: 'Учёный III', cups: 2700 },
      { name: 'Учёный II', cups: 2900 },
      { name: 'Учёный I', cups: 3100 },
      { name: 'Лига III', cups: 3400 },
      { name: 'Лига II', cups: 3800 },
      { name: 'Лига I', note: 'Карточка частично обрезана краем фотографии' },
    ],
  },
  {
    id: 'ruby', name: 'Рубиновая лига', rank: 6, subtitle: 'Уровни 1-й степени', color: 'rose',
    levels: [
      { name: 'Граф', cups: 4200 },
      { name: 'Паж', cups: 4500 },
      { name: 'Король', cups: 4400 },
      { name: 'Министр', cups: 5000 },
      { name: 'Герцог', cups: 5100 },
      { name: 'Император III', cups: 5400 },
      { name: 'Император II', cups: 5600 },
      { name: 'Император I', cups: 5800 },
      { name: 'Гипнотизёр III', cups: 6000 },
      { name: 'Колдун III', cups: 6300 },
      { name: 'Колдун II', cups: 6500 },
      { name: 'Колдун I', cups: 6700 },
    ],
  },
  {
    id: 'diamond', name: 'Алмазная лига', rank: 7, subtitle: 'Уровни элитных магистров', color: 'sky',
    levels: [
      { name: 'Великий колдун III', cups: 6900 },
      { name: 'Великий колдун II', cups: 7000 },
      { name: 'Римский папа III', cups: 7400 },
      { name: 'Великий колдун I', cups: 7500 },
      { name: 'Казначей II', cups: 7600 },
      { name: 'Римский папа II', cups: 7800 },
      { name: 'Римский папа I', cups: 8000 },
      { name: 'Гипнотизёр III', cups: 8200 },
      { name: 'Гипнотизёр II', cups: 8400 },
      { name: 'Финансист 999', cups: 8600 },
    ],
  },
  {
    id: 'semi-financial', name: 'Лига полуфинансистов', rank: 8, subtitle: 'Запасная / промежуточная лига', color: 'cyan',
    levels: [
      { name: 'Казначей младший', cups: 9000 },
      { name: 'Казначей III', cups: 10000 },
    ],
  },
  {
    id: 'premium', name: 'Премиум-лига', rank: 9, subtitle: 'Уровни финансистов', color: 'violet',
    levels: [
      { name: 'Амбициозный финансист VIP', cups: 10300 },
      { name: 'Мудрец III', cups: 10550 },
      { name: 'Мудрец II', cups: 10900 },
      { name: 'Мудрец I', cups: 12300 },
    ],
  },
  {
    id: 'royal', name: 'Королевская лига', rank: 10, subtitle: 'Уровни боссов команды', color: 'amber',
    levels: [
      { name: 'Укротитель', cups: 12000 },
      { name: 'Главный ...', note: 'Название на карточке неразборчиво' },
      { name: 'Капитан III степени VIP' },
      { name: 'Капитан II степени VIP' },
      { name: 'Капитан I степени VIP' },
      { name: 'Проверка' },
      { name: 'Босс команды', cups: 19000 },
    ],
  },
]
