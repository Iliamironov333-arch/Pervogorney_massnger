import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)

async function currentPlus(sql: ReturnType<typeof db>, userId: string) {
  const rows = await sql`SELECT plan,status,expires_at
    FROM messenger.user_subscriptions
    WHERE user_id=${userId}
    LIMIT 1`
  const row = rows[0]
  const active = row?.plan === 'plus' &&
    ['active','grace'].includes(String(row.status)) &&
    (!row.expires_at || new Date(String(row.expires_at)).getTime() > Date.now())
  return { active, plan: row?.plan ?? 'free', status: row?.status ?? 'inactive', expiresAt: row?.expires_at ?? null }
}

export async function GET() {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  try {
    const sql = db()
    const subscription = await currentPlus(sql, session.user.id)
    const rows = await sql`INSERT INTO messenger.plus_account_settings(user_id)
      VALUES(${session.user.id})
      ON CONFLICT(user_id) DO UPDATE SET user_id=EXCLUDED.user_id
      RETURNING global_wallpaper_url AS "globalWallpaperUrl",
        emoji_status AS "emojiStatus",
        default_chat_folder AS "defaultChatFolder",
        incognito_story_views AS "incognitoStoryViews"`
    const limits = subscription.active
      ? { communities: 1000, folders: 30, chatsPerFolder: 200, pinnedChats: 10, publicLinks: 20, storiesPer24Hours: null, storyVideoBytes: 100 * 1024 * 1024, savedStories: 200, highlights: 20, storiesPerHighlight: 100 }
      : { communities: 500, folders: 10, chatsPerFolder: 100, pinnedChats: 5, publicLinks: 10, storiesPer24Hours: 1, storyVideoBytes: 25 * 1024 * 1024, savedStories: 50, highlights: 5, storiesPerHighlight: 25 }
    return Response.json({ hasPlus: subscription.active, subscription, limits, settings: rows[0] })
  } catch (error) {
    console.error('GET /api/plus/settings failed', error)
    return Response.json({ error: 'Не удалось загрузить настройки PLUS' }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  try {
    const sql = db()
    const subscription = await currentPlus(sql, session.user.id)
    if (!subscription.active) return Response.json({ error: 'Эта настройка доступна с подпиской Первогорный PLUS' }, { status: 403 })

    const body = await request.json() as {
      globalWallpaperUrl?: unknown
      emojiStatus?: unknown
      defaultChatFolder?: unknown
      incognitoStoryViews?: unknown
    }
    const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key)
    const validWallpaper = (value: unknown) =>
      value === null || (typeof value === 'string' && value.length <= 2000 &&
        /^https:\/\/res\.cloudinary\.com\/[a-zA-Z0-9_-]+\//.test(value))

    if (has('globalWallpaperUrl') && !validWallpaper(body.globalWallpaperUrl))
      return Response.json({ error: 'Обои должны быть загружены в защищённое хранилище Cloudinary' }, { status: 400 })
    if (has('emojiStatus') && !(body.emojiStatus === null ||
      (typeof body.emojiStatus === 'string' && [...body.emojiStatus].length <= 8 && body.emojiStatus.trim().length > 0)))
      return Response.json({ error: 'Некорректный эмодзи-статус' }, { status: 400 })
    if (has('defaultChatFolder') && !(body.defaultChatFolder === null ||
      (typeof body.defaultChatFolder === 'string' && body.defaultChatFolder.length <= 100)))
      return Response.json({ error: 'Некорректная папка по умолчанию' }, { status: 400 })
    if (has('incognitoStoryViews') && typeof body.incognitoStoryViews !== 'boolean')
      return Response.json({ error: 'Некорректный режим просмотра историй' }, { status: 400 })

    const rows = await sql`INSERT INTO messenger.plus_account_settings(
        user_id,global_wallpaper_url,emoji_status,default_chat_folder,incognito_story_views
      ) VALUES (
        ${session.user.id},
        ${has('globalWallpaperUrl') ? body.globalWallpaperUrl : null},
        ${has('emojiStatus') ? body.emojiStatus : null},
        ${has('defaultChatFolder') ? body.defaultChatFolder : null},
        ${has('incognitoStoryViews') ? body.incognitoStoryViews : false}
      )
      ON CONFLICT(user_id) DO UPDATE SET
        global_wallpaper_url=CASE WHEN ${has('globalWallpaperUrl')} THEN EXCLUDED.global_wallpaper_url ELSE messenger.plus_account_settings.global_wallpaper_url END,
        emoji_status=CASE WHEN ${has('emojiStatus')} THEN EXCLUDED.emoji_status ELSE messenger.plus_account_settings.emoji_status END,
        default_chat_folder=CASE WHEN ${has('defaultChatFolder')} THEN EXCLUDED.default_chat_folder ELSE messenger.plus_account_settings.default_chat_folder END,
        incognito_story_views=CASE WHEN ${has('incognitoStoryViews')} THEN EXCLUDED.incognito_story_views ELSE messenger.plus_account_settings.incognito_story_views END,
        updated_at=now()
      RETURNING global_wallpaper_url AS "globalWallpaperUrl",
        emoji_status AS "emojiStatus",
        default_chat_folder AS "defaultChatFolder",
        incognito_story_views AS "incognitoStoryViews"`
    return Response.json({ ok: true, settings: rows[0] })
  } catch (error) {
    console.error('PATCH /api/plus/settings failed', error)
    return Response.json({ error: 'Не удалось сохранить настройки PLUS' }, { status: 500 })
  }
}
