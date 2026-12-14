import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)
type Context = { params: Promise<{ storyId: string }> }

export async function POST(_request: Request, context: Context) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  const { storyId } = await context.params
  try {
    const sql = db()
    const story = await sql`SELECT author_id FROM messenger.stories
      WHERE id=${storyId}::uuid AND expires_at>now() LIMIT 1`
    if (!story.length) return Response.json({ error: 'История не найдена или уже истекла' }, { status: 404 })
    if (story[0].author_id === session.user.id) return Response.json({ ok: true, ownStory: true })
    const preferences = await sql`SELECT s.incognito_story_views,
        (sub.plan='plus' AND sub.status IN ('active','grace') AND (sub.expires_at IS NULL OR sub.expires_at>now())) AS has_plus
      FROM (SELECT user_id FROM messenger.plus_account_settings WHERE user_id=${session.user.id}) p
      JOIN messenger.plus_account_settings s ON s.user_id=p.user_id
      LEFT JOIN messenger.user_subscriptions sub ON sub.user_id=p.user_id
      LIMIT 1`
    const incognito = preferences[0]?.has_plus === true && preferences[0]?.incognito_story_views === true
    await sql`INSERT INTO messenger.story_views(story_id,viewer_id,hidden_from_author)
      VALUES(${storyId}::uuid,${session.user.id},${incognito})
      ON CONFLICT(story_id,viewer_id) DO UPDATE SET
        viewed_at=now(),hidden_from_author=messenger.story_views.hidden_from_author OR EXCLUDED.hidden_from_author`
    return Response.json({ ok: true, incognito })
  } catch (error) {
    console.error('POST story view failed', error)
    return Response.json({ error: 'Не удалось сохранить просмотр истории' }, { status: 500 })
  }
}

export async function GET(_request: Request, context: Context) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  const { storyId } = await context.params
  try {
    const sql = db()
    const owner = await sql`SELECT author_id FROM messenger.stories WHERE id=${storyId}::uuid LIMIT 1`
    if (!owner.length || owner[0].author_id !== session.user.id)
      return Response.json({ error: 'История не найдена или нет доступа' }, { status: 404 })
    const plus = await sql`SELECT 1 FROM messenger.user_subscriptions
      WHERE user_id=${session.user.id} AND plan='plus' AND status IN ('active','grace')
        AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
    if (!plus.length) return Response.json({ error: 'Полная история просмотров доступна с подпиской Первогорный PLUS' }, { status: 403 })
    const rows = await sql`SELECT v.viewed_at AS "viewedAt",
        COALESCE(NULLIF(p.display_name,''),u.name,'Пользователь') AS "viewerName",
        p.avatar_url AS "avatarUrl"
      FROM messenger.story_views v
      JOIN neon_auth."user" u ON u.id::text=v.viewer_id
      LEFT JOIN messenger.profiles p ON p.user_id=v.viewer_id
      WHERE v.story_id=${storyId}::uuid AND v.hidden_from_author=false
      ORDER BY v.viewed_at DESC LIMIT 500`
    const hidden = await sql`SELECT count(*)::int AS count FROM messenger.story_views
      WHERE story_id=${storyId}::uuid AND hidden_from_author=true`
    return Response.json({ viewers: rows, hiddenCount: Number(hidden[0]?.count || 0) })
  } catch (error) {
    console.error('GET story views failed', error)
    return Response.json({ error: 'Не удалось загрузить историю просмотров' }, { status: 500 })
  }
}
