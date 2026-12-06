import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)

export async function POST(request: Request) {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  try {
    const body = await request.json() as { title?: unknown; description?: unknown; imageUrl?: unknown }
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : ''
    const description = typeof body.description === 'string' ? body.description.trim().slice(0, 4000) : ''
    const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : null
    if (title.length < 3 || description.length < 10) return Response.json({ error: 'Укажите название ошибки и описание не короче 10 символов' }, { status: 400 })
    if (imageUrl && (!imageUrl.startsWith('https://res.cloudinary.com/') || imageUrl.length > 2000)) return Response.json({ error: 'Недопустимая ссылка на изображение' }, { status: 400 })
    const rows = await db()`INSERT INTO messenger.error_reports(user_id,title,description,image_url) VALUES(${data.user.id},${title},${description},${imageUrl}) RETURNING id::text,created_at`
    return Response.json({ report: rows[0] }, { status: 201 })
  } catch (error) {
    console.error('POST /api/error-reports failed', error)
    return Response.json({ error: 'Не удалось отправить сообщение об ошибке' }, { status: 500 })
  }
}

export async function GET() {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  try {
    const rows = await db()`
      SELECT r.id::text,r.title,r.description,r.image_url,r.created_at,r.status,
        COALESCE(p.display_name,u.name,'Пользователь') AS user_name,u.email AS user_email
      FROM messenger.error_reports r
      LEFT JOIN neon_auth."user" u ON u.id::text=r.user_id
      LEFT JOIN messenger.profiles p ON p.user_id=r.user_id
      WHERE u.role='owner'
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
