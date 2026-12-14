import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)

async function hasPlus(sql: ReturnType<typeof db>, userId: string) {
  const rows = await sql`SELECT 1 FROM messenger.user_subscriptions
    WHERE user_id=${userId} AND plan='plus' AND status IN ('active','grace')
      AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
  return rows.length > 0
}

export async function GET() {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  try {
    const sql = db()
    const plus = await hasPlus(sql, data.user.id)
    const limit = plus ? 1000 : 100
    const rows = await sql`
      SELECT s.id::text AS id, s.author_id AS "userId",
        COALESCE(NULLIF(p.display_name,''),u.name,'Сотрудник') AS "authorName",
        p.avatar_url AS "avatarUrl", s.body AS text, s.caption, s.created_at AS "createdAt",
        s.expires_at AS "expiresAt", (s.is_priority AND sub.plan='plus' AND sub.status IN ('active','grace') AND (sub.expires_at IS NULL OR sub.expires_at>now())) AS "priority",
        s.media AS media, s.visibility AS visibility
      FROM messenger.stories s
      JOIN neon_auth."user" u ON u.id::text=s.author_id
      LEFT JOIN messenger.profiles p ON p.user_id=s.author_id
      LEFT JOIN messenger.user_subscriptions sub ON sub.user_id=s.author_id
      WHERE COALESCE(u.banned,false)=false AND s.expires_at>now()
      ORDER BY (s.is_priority AND sub.plan='plus' AND sub.status IN ('active','grace') AND (sub.expires_at IS NULL OR sub.expires_at>now())) DESC, s.created_at DESC
      LIMIT ${limit}
    `
    return Response.json({ stories: rows, hasPlus })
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
    const plus = await hasPlus(sql, data.user.id)
    const rows = await sql`
      INSERT INTO messenger.stories(author_id,body,caption,is_priority)
      VALUES(${data.user.id},${text},${caption},${plus})
      RETURNING id::text AS id, author_id AS "userId", body AS text, caption,
        created_at AS "createdAt", expires_at AS "expiresAt", is_priority AS priority
    `
    return Response.json({ story: { ...rows[0], authorName: data.user.name || 'Профиль', avatarUrl: null } }, { status: 201 })
  } catch (error) {
    console.error('POST /api/stories failed', error)
    return Response.json({ error: 'Не удалось опубликовать историю' }, { status: 500 })
  }
}
