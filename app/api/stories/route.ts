import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)

export async function GET() {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  try {
    const sql = db()
    await sql`DELETE FROM messenger.stories WHERE created_at <= now() - interval '24 hours'`
    const rows = await sql`
      SELECT s.id::text AS id, s.author_id AS "userId",
        COALESCE(NULLIF(p.display_name,''),u.name,'Сотрудник') AS "authorName",
        p.avatar_url AS "avatarUrl", s.body AS text, s.caption, s.created_at AS "createdAt"
      FROM messenger.stories s
      JOIN neon_auth."user" u ON u.id::text=s.author_id
      LEFT JOIN messenger.profiles p ON p.user_id=s.author_id
      WHERE COALESCE(u.banned,false)=false AND s.created_at > now() - interval '24 hours'
      ORDER BY s.created_at DESC
      LIMIT 100
    `
    return Response.json({ stories: rows })
  } catch (error) {
    console.error('GET /api/stories failed', error)
    return Response.json({ error: 'Не удалось загрузить истории' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  try {
    const body = await request.json() as { text?: unknown; caption?: unknown }
    const text = typeof body.text === 'string' ? body.text.trim() : ''
    const caption = typeof body.caption === 'string' ? body.caption.trim() : ''
    if (!text || text.length > 500) return Response.json({ error: 'Текст истории должен содержать от 1 до 500 символов' }, { status: 400 })
    if (caption.length > 80) return Response.json({ error: 'Подпись не должна превышать 80 символов' }, { status: 400 })
    const sql = db()
    const rows = await sql`
      INSERT INTO messenger.stories(author_id,body,caption)
      VALUES(${data.user.id},${text},${caption})
      RETURNING id::text AS id, author_id AS "userId", body AS text, caption, created_at AS "createdAt"
    `
    return Response.json({ story: { ...rows[0], authorName: data.user.name || 'Профиль', avatarUrl: null } }, { status: 201 })
  } catch (error) {
    console.error('POST /api/stories failed', error)
    return Response.json({ error: 'Не удалось опубликовать историю' }, { status: 500 })
  }
}
