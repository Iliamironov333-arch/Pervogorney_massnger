import { auth } from '@/lib/auth/server'
import { neon } from '@neondatabase/serverless'

export const runtime = 'edge'

const hex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('')

export async function POST(request: Request) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Требуется войти в аккаунт' }, { status: 401 })

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET
  if (!cloudName || !apiKey || !apiSecret) {
    return Response.json({ error: 'Cloudinary ещё не подключён к серверу. Добавьте секреты Worker.' }, { status: 503 })
  }

  try {
    const body = await request.json() as { resourceType?: unknown; purpose?: unknown }
    const resourceType = body.resourceType === 'image' ? 'image' : body.resourceType === 'video' ? 'video' : body.resourceType === 'raw' ? 'raw' : null
    if (!resourceType) return Response.json({ error: 'Неподдерживаемый тип медиа' }, { status: 400 })

    const isAvatar = body.purpose === 'avatar' && resourceType === 'image'
    const isProfileGallery = body.purpose === 'profile-gallery' && resourceType === 'image'
    const isProfileVideo = body.purpose === 'profile-video' && resourceType === 'video'
    const isEvent = body.purpose === 'event' && resourceType === 'image'
    const isCompanyNews = body.purpose === 'company-news' && resourceType === 'image'
    const isPlusWallpaper = body.purpose === 'plus-wallpaper' && resourceType === 'image'
    const isStoryMedia = body.purpose === 'story-media' && (resourceType === 'image' || resourceType === 'video')
    if (body.purpose === 'plus-wallpaper' && !isPlusWallpaper) return Response.json({ error: 'Для обоев поддерживаются только изображения' }, { status: 400 })
    if (body.purpose === 'story-media' && !isStoryMedia) return Response.json({ error: 'Для истории поддерживаются фото и видео' }, { status: 400 })
    let storyMaxBytes = resourceType === 'image' ? 10 * 1024 * 1024 : 25 * 1024 * 1024
    if (isStoryMedia) {
      const sql = neon(process.env.DATABASE_URL!)
      const plus = await sql`SELECT 1 FROM messenger.user_subscriptions WHERE user_id=${session.user.id} AND plan='plus' AND status IN ('active','grace') AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
      if (resourceType === 'video' && plus.length) storyMaxBytes = 100 * 1024 * 1024
    }
    if (isPlusWallpaper) {
      const sql = neon(process.env.DATABASE_URL!)
      const plus = await sql`SELECT 1 FROM messenger.user_subscriptions WHERE user_id=${session.user.id} AND plan='plus' AND status IN ('active','grace') AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
      if (!plus.length) return Response.json({ error: 'Требуется подписка', code: 'PLUS_REQUIRED' }, { status: 403 })
    }
    if (isEvent) {
      const sql = neon(process.env.DATABASE_URL!)
      const roles = await sql`SELECT role FROM neon_auth."user" WHERE id::text=${session.user.id} LIMIT 1`
      if (roles[0]?.role !== 'owner' && roles[0]?.role !== 'admin') {
        return Response.json({ error: 'Загружать фото мероприятий может только владелец' }, { status: 403 })
      }
    }
    const timestamp = Math.floor(Date.now() / 1000)
    const folder = isAvatar ? `pervogorny-messenger/${session.user.id}/avatars` : (isProfileGallery || isProfileVideo) ? `pervogorny-messenger/${session.user.id}/profile` : isEvent ? 'pervogorny-messenger/company-events' : isCompanyNews ? 'pervogorny-messenger/company-news' : isPlusWallpaper ? `pervogorny-messenger/${session.user.id}/plus-wallpapers` : isStoryMedia ? `pervogorny-messenger/${session.user.id}/stories` : `pervogorny-messenger/${session.user.id}`
    const tags = isAvatar ? 'pervogorny_messenger_avatar' : isProfileGallery || isProfileVideo ? 'pervogorny_messenger_profile' : isEvent ? 'pervogorny_messenger_event' : isCompanyNews ? 'pervogorny_messenger_company_news' : isPlusWallpaper ? 'pervogorny_messenger_plus_wallpaper' : isStoryMedia ? 'pervogorny_messenger_story_ttl30' : 'pervogorny_messenger_ttl30'
    const params = `backup=false&folder=${folder}&tags=${tags}&timestamp=${timestamp}`
    const digest = await crypto.subtle.digest(
      'SHA-1',
      new TextEncoder().encode(params + apiSecret),
    )

    return Response.json({
      cloudName,
      apiKey,
      timestamp,
      folder,
      tags,
      signature: hex(digest),
      resourceType,
      maxBytes: isStoryMedia ? storyMaxBytes : undefined,
    }, {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (error) {
    console.error('Cloudinary signature failed', error)
    return Response.json({ error: 'Не удалось подготовить загрузку медиа' }, { status: 500 })
  }
}
