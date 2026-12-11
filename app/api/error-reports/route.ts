import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)

export async function POST(request: Request) {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  try {
    const body = await request.json() as { title?: unknown; description?: unknown; imageUrl?: unknown; reportType?: unknown; chatId?: unknown; reportedUserId?: unknown; messageIds?: unknown }
    const reportType = body.reportType === 'complaint' ? 'complaint' : 'error'
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : (reportType === 'complaint' ? 'Жалоба на пользователя' : '')
    const description = typeof body.description === 'string' ? body.description.trim().slice(0, 4000) : ''
    const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : null
    if (title.length < 3 || description.length < 10) return Response.json({ error: 'Опишите ситуацию подробнее (не менее 10 символов)' }, { status: 400 })
    if (imageUrl && (!imageUrl.startsWith('https://res.cloudinary.com/') || imageUrl.length > 2000)) return Response.json({ error: 'Недопустимая ссылка на изображение' }, { status: 400 })

    let chatId: string | null = null
    let reportedUserId: string | null = null
    let messageIds: string[] = []
    let snapshot: unknown[] = []
    if (reportType === 'complaint') {
      chatId = typeof body.chatId === 'string' ? body.chatId : null
      reportedUserId = typeof body.reportedUserId === 'string' ? body.reportedUserId : null
      messageIds = Array.isArray(body.messageIds)
        ? body.messageIds.filter((id): id is string => typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)).slice(0, 30)
        : []
      if (!chatId || !reportedUserId) return Response.json({ error: 'Не удалось определить чат и участника жалобы' }, { status: 400 })
      const sql = db()
      const member = await sql`SELECT 1 FROM messenger.chat_members WHERE chat_id=${chatId}::uuid AND user_id=${data.user.id} LIMIT 1`
      const target = await sql`SELECT 1 FROM messenger.chat_members WHERE chat_id=${chatId}::uuid AND user_id=${reportedUserId} LIMIT 1`
      if (!member.length || !target.length || reportedUserId === data.user.id) return Response.json({ error: 'Участник жалобы не найден в этом чате' }, { status: 403 })
      if (messageIds.length) {
        const rows = await sql`
          SELECT m.id::text AS id,m.author_id AS "authorId",m.body AS text,m.created_at AS "createdAt",
            COALESCE(p.display_name,u.name,'Пользователь') AS "authorName"
          FROM messenger.messages m
          LEFT JOIN neon_auth."user" u ON u.id::text=m.author_id
          LEFT JOIN messenger.profiles p ON p.user_id=m.author_id
          WHERE m.chat_id=${chatId}::uuid AND m.id=ANY(${messageIds}::uuid[]) AND m.author_id=${reportedUserId} AND m.deleted_at IS NULL
          ORDER BY m.created_at
        `
        snapshot = rows
      }
    }
    const rows = await db()`
      INSERT INTO messenger.error_reports(user_id,title,description,image_url,report_type,chat_id,reported_user_id,message_ids,message_snapshot)
      VALUES(${data.user.id},${title},${description},${imageUrl},${reportType},${chatId}::uuid,${reportedUserId},${messageIds}::uuid[],${JSON.stringify(snapshot)}::jsonb)
      RETURNING id::text,created_at
    `
    return Response.json({ report: rows[0] }, { status: 201 })
  } catch (error) {
    console.error('POST /api/error-reports failed', error)
    return Response.json({ error: 'Не удалось отправить обращение' }, { status: 500 })
  }
}

export async function GET() {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  try {
    const rows = await db()`
      SELECT r.id::text,r.title,r.description,r.image_url,r.created_at,r.status,r.report_type,r.chat_id::text,r.reported_user_id,r.message_snapshot,
        COALESCE(p.display_name,u.name,'Пользователь') AS user_name,u.email AS user_email,
        COALESCE(c.title,'Чат') AS chat_title,
        COALESCE(rp.display_name,ru.name,'Сотрудник') AS reported_user_name
      FROM messenger.error_reports r
      LEFT JOIN neon_auth."user" u ON u.id::text=r.user_id
      LEFT JOIN messenger.profiles p ON p.user_id=r.user_id
      LEFT JOIN messenger.chats c ON c.id=r.chat_id
      LEFT JOIN neon_auth."user" ru ON ru.id::text=r.reported_user_id
      LEFT JOIN messenger.profiles rp ON rp.user_id=r.reported_user_id
      ORDER BY r.created_at DESC LIMIT 100
    `
    const owner = await db()`SELECT role FROM neon_auth."user" WHERE id::text=${data.user.id} LIMIT 1`
    if (owner[0]?.role !== 'owner') return Response.json({ error: 'Доступ запрещён' }, { status: 403 })
    return Response.json({ reports: rows })
  } catch (error) {
    console.error('GET /api/error-reports failed', error)
    return Response.json({ error: 'Не удалось загрузить обращения' }, { status: 500 })
  }
}
