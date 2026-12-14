import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)
type Context = { params: Promise<{ chatId: string }> }

async function hasPlus(sql: ReturnType<typeof db>, userId: string) {
  const rows = await sql`SELECT 1 FROM messenger.user_subscriptions
    WHERE user_id=${userId} AND plan='plus' AND status IN ('active','grace')
      AND (expires_at IS NULL OR expires_at>now())
    LIMIT 1`
  return rows.length > 0
}

export async function GET(_request: Request, context: Context) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  const { chatId } = await context.params
  try {
    const sql = db()
    const member = await sql`SELECT 1 FROM messenger.chat_members
      WHERE chat_id=${chatId}::uuid AND user_id=${session.user.id} LIMIT 1`
    if (!member.length) return Response.json({ error: 'Чат не найден или нет доступа' }, { status: 404 })
    const rows = await sql`SELECT wallpaper_url AS "wallpaperUrl",wallpaper_key AS "wallpaperKey"
      FROM messenger.chat_personalizations
      WHERE chat_id=${chatId}::uuid AND user_id=${session.user.id} LIMIT 1`
    return Response.json({ hasPlus: await hasPlus(sql, session.user.id), personalization: rows[0] ?? { wallpaperUrl: null, wallpaperKey: null } })
  } catch (error) {
    console.error('GET chat personalization failed', error)
    return Response.json({ error: 'Не удалось загрузить оформление чата' }, { status: 500 })
  }
}

export async function PATCH(request: Request, context: Context) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  const { chatId } = await context.params
  try {
    const sql = db()
    const member = await sql`SELECT 1 FROM messenger.chat_members
      WHERE chat_id=${chatId}::uuid AND user_id=${session.user.id} LIMIT 1`
    if (!member.length) return Response.json({ error: 'Чат не найден или нет доступа' }, { status: 404 })
    if (!(await hasPlus(sql, session.user.id)))
      return Response.json({ error: 'Персональное оформление чата доступно с подпиской Первогорный PLUS' }, { status: 403 })

    const body = await request.json() as { wallpaperUrl?: unknown; wallpaperKey?: unknown }
    const hasUrl = Object.prototype.hasOwnProperty.call(body, 'wallpaperUrl')
    const hasKey = Object.prototype.hasOwnProperty.call(body, 'wallpaperKey')
    if (!hasUrl && !hasKey) return Response.json({ error: 'Не выбрано оформление' }, { status: 400 })
    const url = body.wallpaperUrl
    const key = body.wallpaperKey
    if (hasUrl && !(url === null || (typeof url === 'string' && url.length <= 2000 &&
      /^https:\/\/res\.cloudinary\.com\/[a-zA-Z0-9_-]+\//.test(url))))
      return Response.json({ error: 'Недопустимая ссылка на обои' }, { status: 400 })
    if (hasKey && !(key === null || (typeof key === 'string' && /^[a-z0-9_-]{1,64}$/i.test(key))))
      return Response.json({ error: 'Недопустимый вариант оформления' }, { status: 400 })

    const current = await sql`SELECT wallpaper_url,wallpaper_key FROM messenger.chat_personalizations
      WHERE chat_id=${chatId}::uuid AND user_id=${session.user.id} LIMIT 1`
    const wallpaperUrl = hasUrl ? url : current[0]?.wallpaper_url ?? null
    const wallpaperKey = hasKey ? key : current[0]?.wallpaper_key ?? null
    const rows = await sql`INSERT INTO messenger.chat_personalizations(chat_id,user_id,wallpaper_url,wallpaper_key)
      VALUES(${chatId}::uuid,${session.user.id},${wallpaperUrl},${wallpaperKey})
      ON CONFLICT(chat_id,user_id) DO UPDATE SET
        wallpaper_url=EXCLUDED.wallpaper_url,wallpaper_key=EXCLUDED.wallpaper_key,updated_at=now()
      RETURNING wallpaper_url AS "wallpaperUrl",wallpaper_key AS "wallpaperKey"`
    return Response.json({ ok: true, personalization: rows[0] })
  } catch (error) {
    console.error('PATCH chat personalization failed', error)
    return Response.json({ error: 'Не удалось сохранить оформление чата' }, { status: 500 })
  }
}
