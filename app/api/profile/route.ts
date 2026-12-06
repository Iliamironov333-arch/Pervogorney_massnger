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
const privacyKeys = ['name','avatar','description','position','rank','league','status','balance','tasks','workdays','leaves','fines','activity','history']
const audienceKeys = privacyKeys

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
      RETURNING user_id, display_name, username, avatar_url, status_text, privacy_settings, privacy_audiences, employee_rank, updated_at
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
    const body = await request.json() as { displayName?: unknown; statusText?: unknown; privacySettings?: unknown; privacyAudiences?: unknown }
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : undefined
    const statusText = typeof body.statusText === 'string' ? body.statusText.trim() : undefined
    const incoming = body.privacySettings && typeof body.privacySettings === 'object' && !Array.isArray(body.privacySettings) ? body.privacySettings as Record<string, unknown> : undefined
    const incomingAudiences = body.privacyAudiences && typeof body.privacyAudiences === 'object' && !Array.isArray(body.privacyAudiences) ? body.privacyAudiences as Record<string, unknown> : undefined
    if (displayName !== undefined && (displayName.length < 2 || displayName.length > 80)) return Response.json({ error: 'Имя должно содержать от 2 до 80 символов' }, { status: 400 })
    if (statusText !== undefined && statusText.length > 240) return Response.json({ error: 'Описание не должно превышать 240 символов' }, { status: 400 })
    if (displayName === undefined && statusText === undefined && incoming === undefined && incomingAudiences === undefined) return Response.json({ error: 'Нет изменений для сохранения' }, { status: 400 })
    const sql = database()
    const current = await sql`SELECT display_name, status_text, privacy_settings, privacy_audiences FROM messenger.profiles WHERE user_id = ${user.id}`
    const nextName = displayName ?? current[0]?.display_name ?? user.name ?? user.email?.split('@')[0] ?? 'Новый пользователь'
    const nextStatus = statusText ?? current[0]?.status_text ?? null
    const oldPrivacy = current[0]?.privacy_settings && typeof current[0].privacy_settings === 'object' ? current[0].privacy_settings : {}
    const nextPrivacy = incoming ? { ...oldPrivacy, ...Object.fromEntries(privacyKeys.filter((key) => typeof incoming[key] === 'boolean').map((key) => [key, incoming[key]])) } : oldPrivacy
    const oldAudiences = current[0]?.privacy_audiences && typeof current[0].privacy_audiences === 'object' ? current[0].privacy_audiences : {}
    const nextAudiences = incomingAudiences ? { ...oldAudiences, ...Object.fromEntries(audienceKeys.filter((key) => incomingAudiences[key] === 'employees' || incomingAudiences[key] === 'boss').map((key) => [key, incomingAudiences[key]])) } : oldAudiences
    const rows = await sql`
      INSERT INTO messenger.profiles (user_id, display_name, status_text, privacy_settings, privacy_audiences)
      VALUES (${user.id}, ${nextName}, ${nextStatus}, ${JSON.stringify(nextPrivacy)}::jsonb, ${JSON.stringify(nextAudiences)}::jsonb)
      ON CONFLICT (user_id) DO UPDATE SET display_name=EXCLUDED.display_name, status_text=EXCLUDED.status_text,
        privacy_settings=EXCLUDED.privacy_settings, privacy_audiences=EXCLUDED.privacy_audiences, updated_at=now()
      RETURNING user_id, display_name, username, avatar_url, status_text, privacy_settings, privacy_audiences, employee_rank, updated_at
    `
    return Response.json({ profile: rows[0] })
  } catch (error) {
    console.error('PATCH /api/profile failed', error)
    return Response.json({ error: 'Не удалось сохранить профиль' }, { status: 500 })
  }
}
