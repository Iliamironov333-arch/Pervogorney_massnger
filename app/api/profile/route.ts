import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
function database() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not configured')
  return neon(url)
}
async function currentUser() {
  const { data } = await auth.getSession()
  return data?.user ?? null
}
const privacyKeys = ['name','avatar','description','position','rank','league','status','balance','tasks','workdays','fines','history','phone']
const audienceKeys = [...privacyKeys, 'lastSeen', 'messages', 'calls', 'groups']

export async function GET() {
  const user = await currentUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const sql = database()
    const fallbackName = user.name?.trim() || user.email?.split('@')[0] || 'Новый пользователь'
    const plus = await sql`SELECT 1 FROM messenger.user_subscriptions WHERE user_id=${user.id} AND plan='plus' AND status IN ('active','grace') AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
    const rows = await sql`
      INSERT INTO messenger.profiles (user_id, display_name)
      VALUES (${user.id}, ${fallbackName})
      ON CONFLICT (user_id) DO UPDATE SET
        display_name = CASE WHEN messenger.profiles.display_name = '' THEN EXCLUDED.display_name ELSE messenger.profiles.display_name END
      RETURNING user_id, display_name, username, avatar_url, contact_email, phone, status_text, privacy_settings, profile_video_url, public_profile, contact_website, contact_location, business_enabled, business_hours, business_quick_replies, updated_at
    `
    return Response.json({ profile: { ...rows[0], business_enabled: plus.length > 0 && rows[0].business_enabled === true, business_quick_replies: plus.length > 0 ? rows[0].business_quick_replies : [] } })
  } catch (error) {
    console.error('GET /api/profile failed', error)
    return Response.json({ error: 'Не удалось загрузить профиль' }, { status: 500 })
  }
}
export async function PATCH(request: Request) {
  const user = await currentUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const body = await request.json() as { displayName?: unknown; statusText?: unknown; avatarUrl?: unknown; contactEmail?: unknown; phone?: unknown; privacySettings?: unknown; username?: unknown; profileVideoUrl?: unknown; publicProfile?: unknown; contactWebsite?: unknown; contactLocation?: unknown; businessEnabled?: unknown; businessHours?: unknown; businessQuickReplies?: unknown }
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : undefined
    const statusText = typeof body.statusText === 'string' ? body.statusText.trim() : undefined
    const avatarUrl = typeof body.avatarUrl === 'string' ? body.avatarUrl.trim() : undefined
    const contactEmail = typeof body.contactEmail === 'string' ? body.contactEmail.trim() : undefined
    const phone = typeof body.phone === 'string' ? body.phone.trim() : undefined
    const username = typeof body.username === 'string' ? (body.username.trim().replace(/^@/,'').toLowerCase() || null) : undefined
    const profileVideoUrl = typeof body.profileVideoUrl === 'string' ? body.profileVideoUrl.trim() : undefined
    const publicProfile = typeof body.publicProfile === 'boolean' ? body.publicProfile : undefined
    const contactWebsite = typeof body.contactWebsite === 'string' ? body.contactWebsite.trim() : undefined
    const contactLocation = typeof body.contactLocation === 'string' ? body.contactLocation.trim() : undefined
    const hasBusinessFields = ['businessEnabled','businessHours','businessQuickReplies'].some((key) => Object.prototype.hasOwnProperty.call(body, key))
    const businessEnabled = typeof body.businessEnabled === 'boolean' ? body.businessEnabled : undefined
    const businessHours = typeof body.businessHours === 'string' ? body.businessHours.trim() : body.businessHours === null ? null : undefined
    const rawBusinessQuickReplies = body.businessQuickReplies
    const incoming = body.privacySettings && typeof body.privacySettings === 'object' && !Array.isArray(body.privacySettings) ? body.privacySettings as Record<string, unknown> : undefined
    if (displayName !== undefined && (displayName.length < 2 || displayName.length > 80)) return Response.json({ error: 'Имя должно содержать от 2 до 80 символов' }, { status: 400 })
    if (statusText !== undefined && statusText.length > 240) return Response.json({ error: 'Описание не должно превышать 240 символов' }, { status: 400 })
    if (avatarUrl !== undefined && avatarUrl.length > 2000) return Response.json({ error: 'Ссылка на аватар слишком длинная' }, { status: 400 })
    if (contactEmail !== undefined && contactEmail.length > 254) return Response.json({ error: 'Почта для связи слишком длинная' }, { status: 400 })
    if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) return Response.json({ error: 'Укажите корректную почту для связи' }, { status: 400 })
    if (phone !== undefined && phone.length > 40) return Response.json({ error: 'Номер телефона слишком длинный' }, { status: 400 })
    if (username !== undefined && username && !/^[a-z0-9_]{4,32}$/.test(username)) return Response.json({ error: 'Ссылка профиля: 4–32 символа, латиница, цифры и _' }, { status: 400 })
    if (profileVideoUrl !== undefined && profileVideoUrl && (!profileVideoUrl.startsWith('https://res.cloudinary.com/') || profileVideoUrl.length > 2000)) return Response.json({ error: 'Недопустимая ссылка на видео профиля' }, { status: 400 })
    if (contactWebsite !== undefined && contactWebsite.length > 300) return Response.json({ error: 'Ссылка на сайт слишком длинная' }, { status: 400 })
    if (contactWebsite) { try { const website = new URL(contactWebsite); if (!['https:','http:'].includes(website.protocol)) throw new Error('protocol') } catch { return Response.json({ error: 'Ссылка на сайт должна начинаться с https:// или http://' }, { status: 400 }) } }
    if (contactLocation !== undefined && contactLocation.length > 120) return Response.json({ error: 'Местоположение слишком длинное' }, { status: 400 })
    if (businessHours !== undefined && businessHours !== null && businessHours.length > 500) return Response.json({ error: 'Часы работы не должны превышать 500 символов' }, { status: 400 })
    if (hasBusinessFields && (businessEnabled === undefined || (businessHours !== undefined && businessHours !== null && typeof businessHours !== 'string') || !Array.isArray(rawBusinessQuickReplies))) return Response.json({ error: 'Некорректные настройки бизнес-профиля' }, { status: 400 })
    if (displayName === undefined && statusText === undefined && avatarUrl === undefined && contactEmail === undefined && phone === undefined && username === undefined && profileVideoUrl === undefined && publicProfile === undefined && contactWebsite === undefined && contactLocation === undefined && !hasBusinessFields && incoming === undefined) return Response.json({ error: 'Нет изменений для сохранения' }, { status: 400 })
    const sql = database()
    const current = await sql`SELECT display_name, status_text, avatar_url, contact_email, phone, username, profile_video_url, public_profile, contact_website, contact_location, privacy_settings, business_enabled, business_hours, business_quick_replies FROM messenger.profiles WHERE user_id = ${user.id}`
    if (hasBusinessFields) {
      const plus = await sql`SELECT 1 FROM messenger.user_subscriptions WHERE user_id=${user.id} AND plan='plus' AND status IN ('active','grace') AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
      if (!plus.length) return Response.json({ error: 'Инструменты бизнеса доступны с подпиской Первогорный PLUS' }, { status: 403 })
    }
    const nextName = displayName ?? current[0]?.display_name ?? user.name ?? user.email?.split('@')[0] ?? 'Новый пользователь'
    const nextStatus = statusText ?? current[0]?.status_text ?? null
    const nextAvatar = avatarUrl ?? current[0]?.avatar_url ?? null
    const nextContactEmail = contactEmail ?? current[0]?.contact_email ?? null
    const nextPhone = phone ?? current[0]?.phone ?? null
    const nextUsername = username ?? current[0]?.username ?? null
    if (username && !current[0]?.username) {
      const plus = await sql`SELECT 1 FROM messenger.user_subscriptions WHERE user_id=${user.id} AND plan='plus' AND status IN ('active','grace') AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
      const maxLinks = plus.length ? 20 : 10
      const chatLinks = await sql`SELECT count(*)::int AS count FROM messenger.chats WHERE created_by=${user.id} AND username IS NOT NULL AND username<>''`
      const currentProfileLink = current[0]?.username ? 1 : 0
      if (Number(chatLinks[0]?.count || 0) + currentProfileLink >= maxLinks)
        return Response.json({ error: `Лимит публичных ссылок достигнут: ${maxLinks}. PLUS открывает до 20.`, limit: maxLinks }, { status: 403 })
    }
    const nextVideo = profileVideoUrl ?? current[0]?.profile_video_url ?? null
    const nextPublic = publicProfile ?? current[0]?.public_profile ?? true
    const nextWebsite = contactWebsite ?? current[0]?.contact_website ?? null
    const nextLocation = contactLocation ?? current[0]?.contact_location ?? null
    const nextBusinessEnabled = businessEnabled ?? current[0]?.business_enabled ?? false
    const nextBusinessHours = businessHours === undefined ? current[0]?.business_hours ?? null : businessHours || null
    let nextBusinessQuickReplies = current[0]?.business_quick_replies ?? []
    if (hasBusinessFields) {
      const items = Array.isArray(rawBusinessQuickReplies) ? rawBusinessQuickReplies : []
      if (items.length > 20) return Response.json({ error: 'Можно сохранить не более 20 быстрых ответов' }, { status: 400 })
      const normalized = items.map((item) => {
        if (!item || typeof item !== 'object') return null
        const value = item as Record<string, unknown>
        const shortcut = typeof value.shortcut === 'string' ? value.shortcut.trim() : ''
        const text = typeof value.text === 'string' ? value.text.trim() : ''
        if (!/^[!/#][a-zA-Z0-9_-]{1,23}$/.test(shortcut) || !text || text.length > 500) return null
        return { shortcut, text }
      })
      if (normalized.some((item) => item === null) || new Set(normalized.map((item) => item!.shortcut.toLowerCase())).size !== normalized.length)
        return Response.json({ error: 'Быстрые ответы: команда должна начинаться с !, / или #, быть уникальной, а текст — содержать до 500 символов' }, { status: 400 })
      nextBusinessQuickReplies = normalized
    }
    const oldPrivacy = current[0]?.privacy_settings && typeof current[0].privacy_settings === 'object' ? current[0].privacy_settings : {}
    const nextPrivacy = incoming ? { ...oldPrivacy, ...Object.fromEntries(privacyKeys.filter((key) => typeof incoming[key] === 'boolean').map((key) => [key, incoming[key]])), ...(incoming.audiences && typeof incoming.audiences === 'object' && !Array.isArray(incoming.audiences) ? { audiences: Object.fromEntries(Object.entries(incoming.audiences as Record<string, unknown>).filter(([key, value]) => audienceKeys.includes(key) && ['all','none','selected'].includes(String(value)))) } : {}), ...(incoming.audienceUsers && typeof incoming.audienceUsers === 'object' && !Array.isArray(incoming.audienceUsers) ? { audienceUsers: Object.fromEntries(Object.entries(incoming.audienceUsers as Record<string, unknown>).filter(([key, value]) => ['avatar','status','lastSeen','messages','calls','groups'].includes(key) && Array.isArray(value)).map(([key, value]) => [key, (value as unknown[]).filter((id): id is string => typeof id === 'string' && id.length <= 128).slice(0, 100)])) } : {}) } : oldPrivacy
    const rows = await sql`
      INSERT INTO messenger.profiles (user_id, display_name, status_text, avatar_url, contact_email, phone, username, profile_video_url, public_profile, contact_website, contact_location, privacy_settings, business_enabled, business_hours, business_quick_replies)
      VALUES (${user.id}, ${nextName}, ${nextStatus}, ${nextAvatar}, ${nextContactEmail}, ${nextPhone}, ${nextUsername}, ${nextVideo}, ${nextPublic}, ${nextWebsite}, ${nextLocation}, ${JSON.stringify(nextPrivacy)}::jsonb, ${nextBusinessEnabled}, ${nextBusinessHours}, ${JSON.stringify(nextBusinessQuickReplies)}::jsonb)
      ON CONFLICT (user_id) DO UPDATE SET display_name=EXCLUDED.display_name, status_text=EXCLUDED.status_text,
        avatar_url=EXCLUDED.avatar_url, contact_email=EXCLUDED.contact_email, phone=EXCLUDED.phone, username=EXCLUDED.username,
        profile_video_url=EXCLUDED.profile_video_url, public_profile=EXCLUDED.public_profile,
        contact_website=EXCLUDED.contact_website, contact_location=EXCLUDED.contact_location,
        privacy_settings=EXCLUDED.privacy_settings, business_enabled=EXCLUDED.business_enabled, business_hours=EXCLUDED.business_hours,
        business_quick_replies=EXCLUDED.business_quick_replies, updated_at=now()
      RETURNING user_id, display_name, username, avatar_url, contact_email, phone, status_text, privacy_settings, profile_video_url, public_profile, contact_website, contact_location, business_enabled, business_hours, business_quick_replies, updated_at
    `
    return Response.json({ profile: rows[0] })
  } catch (error) {
    console.error('PATCH /api/profile failed', error)
    return Response.json({ error: 'Не удалось сохранить профиль' }, { status: 500 })
  }
}
