import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)

async function currentUser() {
  const { data } = await auth.getSession()
  return data?.user ?? null
}

async function canManage(userId: string) {
  const sql = db()
  const rows = await sql`SELECT role FROM neon_auth."user" WHERE id::text=${userId} LIMIT 1`
  return rows[0]?.role === 'owner' || rows[0]?.role === 'admin'
}

export async function GET() {
  const user = await currentUser()
  if (!user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  try {
    const sql = db()
    const events = await sql`SELECT id::text,title,description,image_url,starts_at,ends_at,all_day,bonus_fruits,bonus_cups,bonus_percent,created_at
      FROM messenger.company_events ORDER BY starts_at ASC LIMIT 500`
    return Response.json({ events, canManage: await canManage(user.id) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Company events load failed', error)
    return Response.json({ error: 'Не удалось загрузить мероприятия' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const user = await currentUser()
  if (!user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  if (!await canManage(user.id)) return Response.json({ error: 'Создавать мероприятия может только владелец' }, { status: 403 })
  try {
    const body = await request.json() as { title?: unknown; description?: unknown; imageUrl?: unknown; startsAt?: unknown; allDay?: unknown }
    const title = String(body.title || '').trim().slice(0, 160)
    const description = String(body.description || '').trim().slice(0, 3000)
    const imageUrl = typeof body.imageUrl === 'string' && body.imageUrl.startsWith('https://') ? body.imageUrl.slice(0, 2048) : null
    const startsAt = String(body.startsAt || '')
    const startDate = new Date(startsAt)
    if (!title || !startsAt || Number.isNaN(startDate.getTime())) return Response.json({ error: 'Укажите название и корректную дату мероприятия' }, { status: 400 })
    const allDay = body.allDay === true
    const sql = db()
    const rows = await sql`INSERT INTO messenger.company_events(title,description,image_url,starts_at,all_day,created_by)
      VALUES(${title},${description},${imageUrl},${startDate.toISOString()},${allDay},${user.id})
      RETURNING id::text,title,description,image_url,starts_at,ends_at,all_day,bonus_fruits,bonus_cups,bonus_percent,created_at`
    return Response.json({ ok: true, event: rows[0] }, { status: 201 })
  } catch (error) {
    console.error('Company event create failed', error)
    return Response.json({ error: 'Не удалось создать мероприятие' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  const user = await currentUser()
  if (!user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  if (!await canManage(user.id)) return Response.json({ error: 'Удалять мероприятия может только владелец' }, { status: 403 })
  const id = new URL(request.url).searchParams.get('id') || ''
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: 'Некорректный идентификатор мероприятия' }, { status: 400 })
  const sql = db()
  const deleted = await sql`DELETE FROM messenger.company_events WHERE id=${id}::uuid RETURNING id`
  if (!deleted.length) return Response.json({ error: 'Мероприятие не найдено' }, { status: 404 })
  return Response.json({ ok: true })
}
