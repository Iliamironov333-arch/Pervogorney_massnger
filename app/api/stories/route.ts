import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)

type StoryMedia = { type: 'image' | 'video'; url: string; publicId: string; format?: string; bytes?: number }

function parseStoryMedia(value: unknown, hasPlus: boolean): StoryMedia | null {
  if (!value || typeof value !== 'object') return null
  const media = value as Record<string, unknown>
  if (media.type !== 'image' && media.type !== 'video') return null
  if (typeof media.url !== 'string' || typeof media.publicId !== 'string') return null
  try {
    const url = new URL(media.url)
    const expectedPath = media.type === 'image' ? '/image/upload/' : '/video/upload/'
    if (url.protocol !== 'https:' || url.hostname !== 'res.cloudinary.com' || !url.pathname.includes(expectedPath)) return null
  } catch { return null }
  const maxBytes = media.type === 'image' ? 10 * 1024 * 1024 : (hasPlus ? 100 : 25) * 1024 * 1024
  if (media.publicId.length > 300 || typeof media.bytes !== 'number' || !Number.isFinite(media.bytes) || media.bytes < 1 || media.bytes > maxBytes) return null
  return { type: media.type, url: media.url, publicId: media.publicId, format: typeof media.format === 'string' ? media.format.slice(0, 20) : undefined, bytes: typeof media.bytes === 'number' ? media.bytes : undefined }
}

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
    const recentOwn = await sql`SELECT count(*)::int AS count FROM messenger.stories WHERE author_id=${data.user.id} AND created_at>now()-interval '24 hours'`
    const usedToday = Number(recentOwn[0]?.count || 0)
    const storyQuota = { limit: plus ? null : 1, used: usedToday, canPost: plus || usedToday < 1 }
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
      ORDER BY (s.is_priority AND sub.plan='plus' AND sub.status IN ('active','grace') AND (sub.expires_at IS NULL OR sub.expires_at>now())) DESC, s.created_at DESC
      LIMIT ${limit}
    `
    return Response.json({ stories: rows, hasPlus, storyQuota })
  } catch (error) {
    console.error('GET /api/stories failed', error)
    return Response.json({ error: 'Не удалось загрузить истории' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  try {
    const body = await request.json() as { text?: unknown; caption?: unknown; media?: unknown; visibility?: unknown }
    const text = typeof body.text === 'string' ? body.text.trim() : ''
    const caption = typeof body.caption === 'string' ? body.caption.trim() : ''
    const sql = db()
    const plus = await hasPlus(sql, data.user.id)
    const media = body.media == null ? null : parseStoryMedia(body.media, plus)
    const visibility = body.visibility === 'contacts' ? 'contacts' : 'everyone'
    if (body.media != null && !media) return Response.json({ error: 'Файл истории не прошёл проверку. Загрузите фото или видео ещё раз.' }, { status: 400 })
    if (!text && !media) return Response.json({ error: 'Добавьте текст, фото или видео' }, { status: 400 })
    if (text.length > 500) return Response.json({ error: 'Текст истории не должен превышать 500 символов' }, { status: 400 })
    if (caption.length > 80) return Response.json({ error: 'Подпись не должна превышать 80 символов' }, { status: 400 })
    if (!plus) {
      const recent = await sql`SELECT count(*)::int AS count FROM messenger.stories
        WHERE author_id=${data.user.id} AND created_at>now()-interval '24 hours'`
      if (Number(recent[0]?.count || 0) >= 1)
        return Response.json({ error: 'На бесплатном тарифе можно публиковать 1 историю за 24 часа. PLUS снимает это ограничение.' , limit: 1, resetInHours: 24 }, { status: 403 })
    }
    const rows = await sql`
      INSERT INTO messenger.stories(author_id,body,caption,is_priority,media,visibility)
      VALUES(${data.user.id},${text},${caption},${plus},${media ? JSON.stringify(media) : null}::jsonb,${visibility})
      RETURNING id::text AS id, author_id AS "userId", body AS text, caption, media,
        created_at AS "createdAt", expires_at AS "expiresAt", is_priority AS priority
    `
    return Response.json({ story: { ...rows[0], authorName: data.user.name || 'Профиль', avatarUrl: null } }, { status: 201 })
  } catch (error) {
    console.error('POST /api/stories failed', error)
    return Response.json({ error: 'Не удалось опубликовать историю' }, { status: 500 })
  }
}
