import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'

export async function POST() {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const sql = neon(process.env.DATABASE_URL!)
    const name = session.user.name?.trim() || session.user.email?.split('@')[0] || 'Пользователь'
    const rows = await sql`INSERT INTO messenger.profiles (user_id, display_name, last_seen_at)
      VALUES (${session.user.id}, ${name}, now())
      ON CONFLICT (user_id) DO UPDATE SET last_seen_at=now(), updated_at=now()
      RETURNING last_seen_at AS "lastSeenAt"`
    return Response.json({ ok: true, lastSeenAt: rows[0]?.lastSeenAt ?? null })
  } catch (error) {
    console.error('POST /api/presence failed', error)
    return Response.json({ error: 'Не удалось обновить время посещения' }, { status: 500 })
  }
}
