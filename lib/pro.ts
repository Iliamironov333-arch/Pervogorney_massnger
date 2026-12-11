export const PRO_PREVIEW_MODE = true

export type ProFeatureGroup = 'appearance' | 'chat' | 'media' | 'privacy' | 'productivity' | 'profile'

export const PRO_FEATURES: Array<{
  id: string
  title: string
  description: string
  group: ProFeatureGroup
  availability: 'ready' | 'in-progress' | 'platform-limited'
}> = [
  { id: 'chat-folders', title: 'Расширенные папки чатов', description: 'Больше папок, гибкие подборки и порядок в переписках.', group: 'chat', availability: 'ready' },
  { id: 'saved-tags', title: 'Метки избранного', description: 'Теги и быстрые фильтры для сохранённых сообщений.', group: 'productivity', availability: 'in-progress' },
  { id: 'advanced-search', title: 'Расширенный поиск', description: 'Фильтры по типу сообщения, периоду и темам переписки.', group: 'productivity', availability: 'ready' },
  { id: 'chat-themes', title: 'Оформление каждого чата', description: 'Индивидуальные темы для каждой переписки с синхронизацией между устройствами.', group: 'appearance', availability: 'ready' },
  { id: 'profile-colors', title: 'Цвет профиля и сообщений', description: 'Персональная цветовая палитра и оформление карточки профиля.', group: 'appearance', availability: 'in-progress' },
  { id: 'chat-wallpapers', title: 'Обои переписок', description: 'Свои изображения и фоны для чатов.', group: 'appearance', availability: 'in-progress' },
  { id: 'profile-badge', title: 'Значок PRO', description: 'Аккуратная отметка PRO рядом с именем.', group: 'profile', availability: 'in-progress' },
  { id: 'animated-avatar', title: 'Анимированная аватарка', description: 'Видео или анимация в профиле с поддержкой интерфейса.', group: 'profile', availability: 'platform-limited' },
  { id: 'emoji-status', title: 'Статус-эмодзи', description: 'Короткий визуальный статус рядом с именем.', group: 'profile', availability: 'in-progress' },
  { id: 'premium-reactions', title: 'Расширенные реакции', description: 'Дополнительные реакции и наборы эмодзи.', group: 'chat', availability: 'in-progress' },
  { id: 'custom-emoji', title: 'Пользовательские эмодзи', description: 'Свои наборы эмодзи для сообщений и статусов.', group: 'chat', availability: 'in-progress' },
  { id: 'premium-stickers', title: 'Расширенные стикеры', description: 'Дополнительные стикерпаки и эффекты.', group: 'chat', availability: 'in-progress' },
  { id: 'voice-transcription', title: 'Расшифровка аудио', description: 'Преобразование голосовых сообщений в текст.', group: 'media', availability: 'in-progress' },
  { id: 'translation', title: 'Перевод переписок', description: 'Перевод сообщений и целых переписок.', group: 'productivity', availability: 'in-progress' },
  { id: 'large-uploads', title: 'Большие вложения', description: 'Повышенный лимит загрузки файлов с учётом возможностей хранилища.', group: 'media', availability: 'platform-limited' },
  { id: 'faster-downloads', title: 'Приоритетная загрузка', description: 'Более быстрая очередь загрузки там, где это поддерживает сеть.', group: 'media', availability: 'platform-limited' },
  { id: 'auto-archive', title: 'Умная архивация', description: 'Автоматически убирать новые и неактивные переписки в архив.', group: 'chat', availability: 'in-progress' },
  { id: 'read-times', title: 'Время прочтения', description: 'Подробная информация о доставке и прочтении сообщений.', group: 'privacy', availability: 'in-progress' },
  { id: 'voice-privacy', title: 'Приватность голосовых', description: 'Настройка того, кто может присылать голосовые и видеосообщения.', group: 'privacy', availability: 'in-progress' },
  { id: 'private-chat-protection', title: 'Защита личных переписок', description: 'Ограничение пересылки и копирования внутри поддерживаемых экранов.', group: 'privacy', availability: 'platform-limited' },
  { id: 'message-effects', title: 'Эффекты сообщений', description: 'Дополнительные визуальные эффекты отправки.', group: 'appearance', availability: 'in-progress' },
  { id: 'premium-app-icons', title: 'Иконки приложения', description: 'Дополнительные варианты значка приложения, если платформа позволяет.', group: 'appearance', availability: 'platform-limited' },
  { id: 'checklists', title: 'Чек-листы в чатах', description: 'Совместные списки задач и отметки выполнения.', group: 'productivity', availability: 'in-progress' },
  { id: 'long-bio', title: 'Расширенное описание профиля', description: 'Больше места для информации о себе.', group: 'profile', availability: 'ready' },
]

export async function hasProAccess(userId: string, sql: (strings: TemplateStringsArray, ...values: unknown[]) => Promise<any[]>): Promise<boolean> {
  if (PRO_PREVIEW_MODE) return true
  const rows = await sql`SELECT 1 FROM messenger.user_subscriptions
    WHERE user_id=${userId} AND plan='pro' AND status IN ('active','grace')
      AND (expires_at IS NULL OR expires_at > now()) LIMIT 1`
  return rows.length > 0
}
