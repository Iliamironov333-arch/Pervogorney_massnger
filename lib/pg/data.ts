import type { Chat, Message, Person, Story } from './types'

export const ME_ID = 'me'

export const people: Record<string, Person> = {
  me: { id: 'me', name: 'Алексей Горин', initials: 'АГ', tone: 'primary', online: true, position: 'Координатор проектов' },
  maria: { id: 'maria', name: 'Мария Вершинина', initials: 'МВ', tone: 'accent', online: true, position: 'Руководитель мероприятий' },
  dmitry: { id: 'dmitry', name: 'Дмитрий Склонов', initials: 'ДС', tone: 'ink', lastSeen: 'был(а) 12 минут назад', position: 'Инженер снежного отеля' },
  irina: { id: 'irina', name: 'Ирина Ледникова', initials: 'ИЛ', tone: 'primary', lastSeen: 'был(а) вчера', position: 'Кадровая служба' },
  pavel: { id: 'pavel', name: 'Павел Перевалов', initials: 'ПП', tone: 'accent', online: true, position: 'Аналитик лиг' },
  olga: { id: 'olga', name: 'Ольга Кручинина', initials: 'ОК', tone: 'ink', lastSeen: 'был(а) недавно', position: 'Юридический отдел' },
  agent: { id: 'agent', name: 'Agent', initials: 'AI', tone: 'primary', online: true, position: 'ИИ-помощник компании' },
  official: { id: 'official', name: 'Первогорный', initials: 'П', tone: 'primary' },
}

export const initialChats: Chat[] = [
  { id: 'saved', kind: 'saved', title: 'Избранное', initials: '', tone: 'primary', pinned: true, unread: 0 },
  { id: 'official', kind: 'channel', title: 'Первогорный · Официальный', initials: 'П', tone: 'primary', pinned: true, verified: true, work: true, unread: 3, subscribers: 1248, description: 'Официальный канал компании «Первогорный». Новости, приказы и объявления.' },
  { id: 'agent', kind: 'agent', title: 'Agent', initials: 'AI', tone: 'primary', personId: 'agent', pinned: true, unread: 0, description: 'ИИ-помощник компании' },
  { id: 'hotel', kind: 'group', title: 'Снежный отель — проект', initials: 'СО', tone: 'accent', work: true, unread: 12, members: 24, topics: ['Общий чат', 'Объявления', 'Этапы', 'Материалы', 'Гамаки'], description: 'Зимний проект снежного отеля и зоны отдыха с гамаками.' },
  { id: 'maria', kind: 'personal', title: 'Мария Вершинина', initials: 'МВ', tone: 'accent', personId: 'maria', work: true, unread: 2 },
  { id: 'company', kind: 'group', title: 'Общий чат компании', initials: 'ОЧ', tone: 'ink', work: true, unread: 0, muted: true, members: 312, topics: ['Общий чат', 'Вопросы', 'Предложения'] },
  { id: 'dmitry', kind: 'personal', title: 'Дмитрий Склонов', initials: 'ДС', tone: 'ink', personId: 'dmitry', unread: 0, draft: 'Скину чертежи вечером' },
  { id: 'games', kind: 'channel', title: 'Первогорный Games', initials: 'PG', tone: 'accent', unread: 1, subscribers: 486 },
  { id: 'irina', kind: 'personal', title: 'Ирина Ледникова', initials: 'ИЛ', tone: 'primary', personId: 'irina', work: true, unread: 0 },
  { id: 'league', kind: 'group', title: 'Лига 42 — участники', initials: '42', tone: 'primary', unread: 0, members: 38 },
  { id: 'pavel', kind: 'personal', title: 'Павел Перевалов', initials: 'ПП', tone: 'accent', personId: 'pavel', unread: 0 },
  { id: 'olga', kind: 'personal', title: 'Ольга Кручинина', initials: 'ОК', tone: 'ink', personId: 'olga', work: true, unread: 0 },
  { id: 'hammocks', kind: 'group', title: 'Гамаки 2025 — архив', initials: 'Г', tone: 'ink', archived: true, unread: 0, members: 9 },
  { id: 'old-events', kind: 'channel', title: 'Мероприятия прошлого сезона', initials: 'М', tone: 'accent', archived: true, unread: 0, subscribers: 210 },
]

const bars = (seed: number) =>
  Array.from({ length: 32 }, (_, i) => 0.25 + Math.abs(Math.sin(seed * 3.1 + i * 0.9)) * 0.75)

export const initialMessages: Record<string, Message[]> = {
  saved: [
    { id: 's1', authorId: 'me', text: 'Регламент начисления кубков — перечитать перед совещанием', time: '09:12', status: 'read' },
    { id: 's2', authorId: 'me', text: '', kind: 'file', file: { name: 'Приказ №118 — зимний сезон.pdf', size: '1,4 МБ' }, time: '09:14', status: 'read' },
    { id: 's3', authorId: 'me', text: 'Идея: отдельная тема в группе отеля для поставщиков', time: '11:40', status: 'read' },
  ],
  official: [
    { id: 'o1', authorId: 'official', text: 'Открыта регистрация на зимний фестиваль «Первая вершина». Записаться можно в разделе «Мероприятия» до 15 декабря.', time: '10:02', views: 1104, reactions: [{ emoji: '🔥', count: 86 }, { emoji: '👏', count: 41 }] },
    { id: 'o2', authorId: 'official', text: 'Приказ №121: обновлены правила начисления рабочих процентов. Документ доступен в разделе «Документы → Приказы».', time: '12:30', views: 982, pinned: true, reactions: [{ emoji: '👍', count: 120 }] },
    { id: 'o3', authorId: 'official', text: 'Поздравляем 14 сотрудников с переходом в новые лиги на этой неделе. Таблица лидеров обновлена.', time: '15:48', views: 640, reactions: [{ emoji: '🏆', count: 64 }, { emoji: '❤️', count: 22 }] },
  ],
  agent: [
    { id: 'a1', authorId: 'agent', text: 'Здравствуйте, Алексей! Я Agent — помощник компании. Могу найти документ, объяснить правило лиг или подсказать, где находится нужный раздел.', time: '08:00' },
    { id: 'a2', authorId: 'me', text: 'Сколько дней отдыха я могу взять при текущем проценте?', time: '08:03', status: 'read' },
    { id: 'a3', authorId: 'agent', text: 'Ваш рабочий процент — 68%. По действующим правилам это 6 дней отдыха с сохранением процента выше нуля. Оформить заявку можно в «Меню → Рабочие проценты → Заявки на отдых».', time: '08:03' },
  ],
  hotel: [
    { id: 'h0', authorId: 'system', kind: 'service', text: 'Мария Вершинина закрепила сообщение', time: '09:00' },
    { id: 'h1', authorId: 'maria', text: 'Коллеги, этап 2 — каркас ледяных номеров. Начинаем в понедельник, нужны 6 человек на смену.', time: '09:00', pinned: true, reactions: [{ emoji: '👍', count: 9, mine: true }] },
    { id: 'h2', authorId: 'dmitry', text: 'Снег по плотности подходит, замеры в файле.', time: '09:14' },
    { id: 'h3', authorId: 'dmitry', text: '', kind: 'file', file: { name: 'Замеры_плотности_снега.xlsx', size: '312 КБ' }, time: '09:14' },
    { id: 'h4', authorId: 'me', text: 'Отлично. Я беру на себя зону с гамаками — согласую крепления до среды.', time: '09:21', status: 'read', replyToId: 'h1' },
    { id: 'h5', authorId: 'pavel', text: '', kind: 'voice', voice: { duration: '0:34', bars: bars(4) }, time: '09:40' },
    { id: 'h6', authorId: 'maria', text: '', kind: 'poll', poll: { question: 'Когда проводим открытие зоны отдыха?', options: [{ label: '20 декабря', votes: 11 }, { label: '27 декабря', votes: 7 }, { label: 'После Нового года', votes: 3 }] }, time: '10:05' },
    { id: 'h7', authorId: 'maria', text: 'Голосуйте до вечера, пожалуйста 🙏', time: '10:06' },
  ],
  maria: [
    { id: 'm1', authorId: 'maria', text: 'Алексей, привет! Посмотришь смету по фестивалю?', time: '13:02' },
    { id: 'm2', authorId: 'me', text: 'Привет! Да, после обеда', time: '13:10', status: 'read' },
    { id: 'm3', authorId: 'maria', text: 'Спасибо! И ещё — ты в списке организаторов, подтверди в «Мероприятиях»', time: '16:20' },
    { id: 'm4', authorId: 'maria', text: 'Там же график смен', time: '16:21' },
  ],
  company: [
    { id: 'c1', authorId: 'irina', text: 'Напоминаю: до пятницы обновите должности в профиле, если были назначения.', time: 'Вт' },
  ],
  dmitry: [
    { id: 'd1', authorId: 'dmitry', text: 'Чертежи арок почти готовы', time: 'Вт' },
    { id: 'd2', authorId: 'me', text: 'Ждём, без них не стартуем', time: 'Вт', status: 'read' },
  ],
  games: [{ id: 'g1', authorId: 'official', text: 'Новый сезон турнира стартует в субботу. Лидеры получат бонусные кубки.', time: 'Пн', views: 402 }],
  irina: [{ id: 'i1', authorId: 'irina', text: 'Ваше назначение подтверждено, приказ в документах.', time: 'Пн' }],
  league: [{ id: 'l1', authorId: 'pavel', text: 'До перехода в Лигу 43 у троих осталось меньше 50 кубков 💪', time: 'Пн' }],
  pavel: [{ id: 'p1', authorId: 'me', text: 'Пришли, пожалуйста, динамику кубков за ноябрь', time: 'Вс', status: 'delivered' }],
  olga: [{ id: 'ol1', authorId: 'olga', text: 'Статья 14 устава обновлена, посмотри формулировку', time: '28.11' }],
  hammocks: [{ id: 'hm1', authorId: 'dmitry', text: 'Проект закрыт, отчёт загружен.', time: '02.10' }],
  'old-events': [{ id: 'oe1', authorId: 'official', text: 'Спасибо всем за сезон!', time: '30.09' }],
}

export const stories: Story[] = [
  { id: 'st1', personId: 'maria', text: 'Фестиваль «Первая вершина» — 20 декабря', caption: 'Регистрация открыта' },
  { id: 'st2', personId: 'dmitry', text: 'Первый ледяной номер готов на 40%', caption: 'Снежный отель' },
  { id: 'st3', personId: 'pavel', text: '14 переходов в новые лиги за неделю', caption: 'Статистика лиг' },
  { id: 'st4', personId: 'irina', text: 'Добро пожаловать, новые сотрудники!', seen: true },
  { id: 'st5', personId: 'olga', text: 'Обновлена статья 14 устава', seen: true },
]

export const profile = {
  username: '@gorin',
  status: 'На объекте — снежный отель',
  bio: 'Координирую зимние проекты. Пишите по зоне гамаков и логистике.',
  position: 'Координатор проектов',
  profession: 'Инженер-проектировщик',
  rank: 'Старший специалист',
  league: 42,
  leaguesTotal: 100,
  cups: 1284,
  cupsToNext: 1350,
  workPercent: 68,
  warnings: 0,
  joined: '12 марта 2024',
  employeeStatus: 'Активен',
  tasksDone: 217,
  cupsEarned: 1284,
  promotions: 5,
}
