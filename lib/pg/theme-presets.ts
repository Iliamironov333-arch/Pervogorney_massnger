import type { ThemeId } from './types'

export const themePresets: { id: ThemeId; label: string; swatch: string }[] = [
  { id: 'light', label: 'Светлая', swatch: 'bg-[url(/images/wall-day.png)]' },
  { id: 'dark', label: 'Тёмная', swatch: 'bg-[url(/images/wall-night.png)]' },
  { id: 'auto', label: 'Авто', swatch: 'bg-[linear-gradient(135deg,var(--background)_50%,var(--foreground)_50%)]' },
  { id: 'brand', label: 'Фирменная', swatch: 'bg-[url(/images/wall-day.png)]' },
  { id: 'winter', label: 'Зимняя', swatch: 'bg-[url(/images/wall-winter.png)]' },
  { id: 'newyear', label: 'Новогодняя', swatch: 'bg-[url(/images/wall-newyear.png)]' },
]

export function normalizeChatThemeKey(key: string | null | undefined) {
  if (key === 'day') return 'light'
  if (key === 'night') return 'dark'
  return key ?? null
}

export function getThemeWallpaper(key: string | null | undefined, currentTheme: string) {
  const normalized = normalizeChatThemeKey(key)
  if (!normalized) return null
  const resolved = normalized === 'auto' || normalized === 'custom'
    ? currentTheme
    : normalized === 'brand' ? 'light' : normalized
  const wallpapers: Record<string, string> = {
    light: '/images/wall-day.png',
    dark: '/images/wall-night.png',
    winter: '/images/wall-winter.png',
    newyear: '/images/wall-newyear.png',
  }
  return wallpapers[resolved] ?? null
}
