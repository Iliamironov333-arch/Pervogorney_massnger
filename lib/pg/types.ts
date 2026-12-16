export type Tone = 'primary' | 'accent' | 'ink'

export interface Person {
  id: string
  name: string
  initials: string
  tone: Tone
  online?: boolean
  lastSeen?: string
  position?: string
}

export type ChatKind = 'personal' | 'group' | 'channel' | 'saved' | 'agent'

export interface Chat {
  id: string
  kind: ChatKind
  title: string
  initials: string
  tone: Tone
  personId?: string
  peerLastSeenAt?: string | null
  peerLastReadAt?: string | null
  peerPresenceVisible?: boolean
  peerPresenceLabel?: string | null
  pinned?: boolean
  muted?: boolean
  archived?: boolean
  verified?: boolean
  work?: boolean
  unread: number
  members?: number
  subscribers?: number
  topics?: string[]
  description?: string
  avatarUrl?: string
  username?: string
  draft?: string
}

export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'error'

export interface Reaction {
  emoji: string
  count: number
  mine?: boolean
}

export type MessageKind = 'text' | 'voice' | 'file' | 'poll' | 'service' | 'image' | 'video' | 'audio'

export interface MessageAttachment {
  type: 'image' | 'video' | 'audio' | 'file'
  url?: string
  publicId: string
  assetFolder?: string
  resourceType: 'image' | 'video' | 'raw'
  format?: string
  name: string
  bytes: number
  uploadedAt?: string
  expiresAt?: string
  expired?: boolean
  transcript?: string
}

export interface Message {
  id: string
  authorId: string
  text: string
  time: string
  createdAt?: string
  kind?: MessageKind
  status?: MessageStatus
  reactions?: Reaction[]
  replyToId?: string
  topicId?: string | null
  edited?: boolean
  pinned?: boolean
  views?: number
  forwardedFrom?: string
  voice?: { duration: string; bars: number[] }
  file?: { name: string; size: string }
  attachment?: MessageAttachment
  announcement?: boolean
  poll?: { id?: string; question: string; multipleAnswers?: boolean; isQuiz?: boolean; anonymous?: boolean; correctOptionIndex?: number | null; closesAt?: string | null; rewardCups?: number; rewardPercent?: number; rewardEmeralds?: number; options: { id?: string; label: string; votes: number; mine?: boolean; correct?: boolean }[] }
}

export interface Story {
  id: string
  personId: string
  seen?: boolean
  text: string
  caption?: string
}

export type TabId = 'home' | 'agent' | 'tasks' | 'leagues' | 'menu' | 'profile' | 'settings' | 'chats'

export type ThemeId =
  | 'light'
  | 'dark'
  | 'auto'
  | 'brand'
  | 'winter'
  | 'newyear'
  | 'custom'

export type MotionMode = 'full' | 'moderate' | 'minimal'
