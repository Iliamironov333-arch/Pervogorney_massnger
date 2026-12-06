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
    const rows = await sql`
      INSERT INTO messenger.profiles (user_id, display_name)
      VALUES (${user.id}, ${fallbackName})
      ON CONFLICT (user_id) DO UPDATE SET
        display_name = CASE WHEN messenger.profiles.display_name = '' THEN EXCLUDED.display_name ELSE messenger.profiles.display_name END
      RETURNING user_id, display_name, username, avatar_url, contact_email, phone, status_text, privacy_settings, updated_at
    `
    return Response.json({ profile: rows[0] })
  } catch (error) {
    console.error('GET /api/profile failed', error)
    return Response.json({ error: 'Не удалось загрузить профиль' }, { status: 500 })
  }
}
export async function PATCH(request: Request) {
  const user = await currentUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const body = await request.json() as { displayName?: unknown; statusText?: unknown; avatarUrl?: unknown; contactEmail?: unknown; phone?: unknown; privacySettings?: unknown }
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : undefined
    const statusText = typeof body.statusText === 'string' ? body.statusText.trim() : undefined
    const avatarUrl = typeof body.avatarUrl === 'string' ? body.avatarUrl.trim() : undefined
    const contactEmail = typeof body.contactEmail === 'string' ? body.contactEmail.trim() : undefined
    const phone = typeof body.phone === 'string' ? body.phone.trim() : undefined
    const incoming = body.privacySettings && typeof body.privacySettings === 'object' && !Array.isArray(body.privacySettings) ? body.privacySettings as Record<string, unknown> : undefined
    if (displayName !== undefined && (displayName.length < 2 || displayName.length > 80)) return Response.json({ error: 'Имя должно содержать от 2 до 80 символов' }, { status: 400 })
    if (statusText !== undefined && statusText.length > 240) return Response.json({ error: 'Описание не должно превышать 240 символов' }, { status: 400 })
    if (avatarUrl !== undefined && avatarUrl.length > 2000) return Response.json({ error: 'Ссылка на аватар слишком длинная' }, { status: 400 })
    if (contactEmail !== undefined && contactEmail.length > 254) return Response.json({ error: 'Почта для связи слишком длинная' }, { status: 400 })
    if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) return Response.json({ error: 'Укажите корректную почту для связи' }, { status: 400 })
    if (phone !== undefined && phone.length > 40) return Response.json({ error: 'Номер телефона слишком длинный' }, { status: 400 })
    if (displayName === undefined && statusText === undefined && avatarUrl === undefined && contactEmail === undefined && phone === undefined && incoming === undefined) return Response.json({ error: 'Нет изменений для сохранения' }, { status: 400 })
    const sql = database()
    const current = await sql`SELECT display_name, status_text, avatar_url, contact_email, phone, privacy_settings FROM messenger.profiles WHERE user_id = ${user.id}`
    const nextName = displayName ?? current[0]?.display_name ?? user.name ?? user.email?.split('@')[0] ?? 'Новый пользователь'
    const nextStatus = statusText ?? current[0]?.status_text ?? null
    const nextAvatar = avatarUrl ?? current[0]?.avatar_url ?? null
    const nextContactEmail = contactEmail ?? current[0]?.contact_email ?? null
    const nextPhone = phone ?? current[0]?.phone ?? null
    const oldPrivacy = current[0]?.privacy_settings && typeof current[0].privacy_settings === 'object' ? current[0].privacy_settings : {}
    const nextPrivacy = incoming ? { ...oldPrivacy, ...Object.fromEntries(privacyKeys.filter((key) => typeof incoming[key] === 'boolean').map((key) => [key, incoming[key]])), ...(incoming.audiences && typeof incoming.audiences === 'object' && !Array.isArray(incoming.audiences) ? { audiences: Object.fromEntries(Object.entries(incoming.audiences as Record<string, unknown>).filter(([key, value]) => audienceKeys.includes(key) && ['all','none','selected'].includes(String(value)))) } : {}), ...(incoming.audienceUsers && typeof incoming.audienceUsers === 'object' && !Array.isArray(incoming.audienceUsers) ? { audienceUsers: Object.fromEntries(Object.entries(incoming.audienceUsers as Record<string, unknown>).filter(([key, value]) => ['avatar','status','lastSeen','messages','calls','groups'].includes(key) && Array.isArray(value)).map(([key, value]) => [key, (value as unknown[]).filter((id): id is string => typeof id === 'string' && id.length <= 128).slice(0, 100)])) } : {}) } : oldPrivacy
    const rows = await sql`
      INSERT INTO messenger.profiles (user_id, display_name, status_text, avatar_url, contact_email, phone, privacy_settings)
      VALUES (${user.id}, ${nextName}, ${nextStatus}, ${nextAvatar}, ${nextContactEmail}, ${nextPhone}, ${JSON.stringify(nextPrivacy)}::jsonb)
      ON CONFLICT (user_id) DO UPDATE SET display_name=EXCLUDED.display_name, status_text=EXCLUDED.status_text,
        avatar_url=EXCLUDED.avatar_url, contact_email=EXCLUDED.contact_email, phone=EXCLUDED.phone,
        privacy_settings=EXCLUDED.privacy_settings, updated_at=now()
      RETURNING user_id, display_name, username, avatar_url, contact_email, phone, status_text, privacy_settings, updated_at
    `
    return Response.json({ profile: rows[0] })
  } catch (error) {
    console.error('PATCH /api/profile failed', error)
    return Response.json({ error: 'Не удалось сохранить профиль' }, { status: 500 })
  }
}
