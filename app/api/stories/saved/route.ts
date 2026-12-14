import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)
const validId = (value: unknown) =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)

export async function GET(request: Request) {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  const storyId = new URL(request.url).searchParams.get('storyId')
  try {
    const sql = db()
    const plus = await sql`SELECT 1 FROM messenger.user_subscriptions WHERE user_id=${data.user.id} AND plan='plus' AND status IN ('active','grace') AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
    const maxSaved = plus.length ? 200 : 50
    if (storyId) {
      if (!validId(storyId)) return Response.json({ error: 'Некорректная история' }, { status: 400 })
      const rows = await sql`SELECT 1 FROM messenger.saved_stories WHERE user_id=${data.user.id} AND story_id=${storyId}::uuid LIMIT 1`
      return Response.json({ isSaved: rows.length > 0 })
    }
    const rows = await sql`
      SELECT s.id::text AS id, s.author_id AS "userId",
        COALESCE(NULLIF(p.display_name,''),u.name,'Пользователь') AS "authorName",
        p.avatar_url AS "avatarUrl", s.body AS text, s.caption,
        s.media, s.created_at AS "createdAt", s.expires_at AS "expiresAt",
        (s.is_priority AND sub.plan='plus' AND sub.status IN ('active','grace')
          AND (sub.expires_at IS NULL OR sub.expires_at>now())) AS priority,
        ss.saved_at AS "savedAt"
      FROM messenger.saved_stories ss
      JOIN messenger.stories s ON s.id=ss.story_id
      JOIN neon_auth."user" u ON u.id::text=s.author_id
      LEFT JOIN messenger.profiles p ON p.user_id=s.author_id
      LEFT JOIN messenger.user_subscriptions sub ON sub.user_id=s.author_id
      WHERE ss.user_id=${data.user.id}
        AND (s.author_id=${data.user.id} OR s.visibility='everyone' OR (
          s.visibility='contacts' AND EXISTS (
            SELECT 1 FROM messenger.chats c
            JOIN messenger.chat_members mine ON mine.chat_id=c.id AND mine.user_id=${data.user.id}
            JOIN messenger.chat_members author ON author.chat_id=c.id AND author.user_id=s.author_id
            WHERE c.kind='personal'
          )
        ))
        AND NOT EXISTS (SELECT 1 FROM messenger.user_blocks b WHERE
          (b.blocker_id=${data.user.id} AND b.blocked_id=s.author_id) OR
          (b.blocker_id=s.author_id AND b.blocked_id=${data.user.id}))
      ORDER BY ss.saved_at DESC LIMIT ${maxSaved}
    `
    return Response.json({ stories: rows, limit: maxSaved, hasPlus: plus.length > 0 })
  } catch (error) {
    console.error('GET saved stories failed', error)
    return Response.json({ error: 'Не удалось загрузить сохранённые истории' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  try {
    const body = await request.json() as { storyId?: unknown; action?: unknown }
    if (!validId(body.storyId)) return Response.json({ error: 'Некорректная история' }, { status: 400 })
    const sql = db()
    if (body.action === 'remove') {
      await sql`DELETE FROM messenger.saved_stories WHERE user_id=${data.user.id} AND story_id=${body.storyId}::uuid`
      return Response.json({ ok: true, isSaved: false })
    }
    const exists = await sql`SELECT 1 FROM messenger.stories s WHERE s.id=${body.storyId}::uuid AND s.expires_at>now()
      AND (s.author_id=${data.user.id} OR s.visibility='everyone' OR (
        s.visibility='contacts' AND EXISTS (
          SELECT 1 FROM messenger.chats c
          JOIN messenger.chat_members mine ON mine.chat_id=c.id AND mine.user_id=${data.user.id}
          JOIN messenger.chat_members author ON author.chat_id=c.id AND author.user_id=s.author_id
          WHERE c.kind='personal'
        )
      ))
      AND NOT EXISTS (SELECT 1 FROM messenger.user_blocks b WHERE
        (b.blocker_id=${data.user.id} AND b.blocked_id=s.author_id) OR
        (b.blocker_id=s.author_id AND b.blocked_id=${data.user.id})) LIMIT 1`
    if (!exists.length) return Response.json({ error: 'История не найдена или недоступна по настройкам приватности' }, { status: 404 })
    const already = await sql`SELECT 1 FROM messenger.saved_stories WHERE user_id=${data.user.id} AND story_id=${body.storyId}::uuid LIMIT 1`
    if (!already.length) {
      const plus = await sql`SELECT 1 FROM messenger.user_subscriptions WHERE user_id=${data.user.id} AND plan='plus' AND status IN ('active','grace') AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
      const maxSaved = plus.length ? 200 : 50
      const count = await sql`SELECT count(*)::int AS count FROM messenger.saved_stories WHERE user_id=${data.user.id}`
      if (Number(count[0]?.count || 0) >= maxSaved)
        return Response.json({ error: `На вашем тарифе можно сохранить не более ${maxSaved} историй. PLUS открывает до 200.`, limit: maxSaved }, { status: 403 })
    }
    await sql`INSERT INTO messenger.saved_stories(story_id,user_id) VALUES(${body.storyId}::uuid,${data.user.id}) ON CONFLICT DO NOTHING`
    return Response.json({ ok: true, isSaved: true })
  } catch (error) {
    console.error('POST saved stories failed', error)
    return Response.json({ error: 'Не удалось изменить сохранённые истории' }, { status: 500 })
  }
}
