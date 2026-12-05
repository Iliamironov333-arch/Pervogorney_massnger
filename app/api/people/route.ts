import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'

export async function GET() {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const sql = neon(process.env.DATABASE_URL!)
    const users = await sql`
      SELECT u.id, COALESCE(NULLIF(p.display_name, ''), u.name) AS name,
        p.avatar_url AS "avatarUrl", p.status_text AS "statusText"
      FROM neon_auth."user" u
      LEFT JOIN messenger.profiles p ON p.user_id = u.id::text
      WHERE u.id <> ${session.user.id} AND COALESCE(u.banned, false) = false
      ORDER BY name
      LIMIT 100
    `
    return Response.json({ users })
  } catch (error) {
    console.error('GET /api/people failed', error)
    return Response.json({ error: 'Не удалось загрузить список пользователей' }, { status: 500 })
  }
}
