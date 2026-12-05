import type { Chat, Message, Person, Story } from './types'

export const ME_ID = 'me'

export const people: Record<string, Person> = {
  me: { id: 'me', name: 'Профиль', initials: 'П', tone: 'primary', position: 'Пользователь' },
  agent: { id: 'agent', name: 'Agent', initials: 'AI', tone: 'primary', online: true, position: 'ИИ-помощник компании' },
}

// The database is the source of truth. No seeded demo conversations or messages.
export const initialChats: Chat[] = []
export const initialMessages: Record<string, Message[]> = {}
export const stories: Story[] = []

export const profile = {
  username: '',
  status: '',
  bio: '',
  position: '',
  profession: '',
  rank: '',
  league: 0,
  leaguesTotal: 0,
  cups: 0,
  cupsToNext: 0,
  workPercent: 0,
  warnings: 0,
  joined: '',
  employeeStatus: '',
  tasksDone: 0,
  cupsEarned: 0,
  promotions: 0,
}
