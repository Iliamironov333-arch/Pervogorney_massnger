import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const database = () => neon(process.env.DATABASE_URL!)

async function currentUser() {
  const { data } = await auth.getSession()
  return data?.user ?? null
}

async function canManage(userId: string) {
  const sql = database()
  const rows = await sql`SELECT role FROM neon_auth."user" WHERE id::text = ${userId} LIMIT 1`
  return rows[0]?.role === 'owner' || rows[0]?.role === 'admin'
}

const cleanImage = (value: unknown) => {
  if (typeof value !== 'string' || !value.startsWith('https://')) return null
  return value.slice(0, 2048)
}

export async function GET() {
  const user = await currentUser()
  if (!user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })

  try {
    const sql = database()
    const manager = await canManage(user.id)
    const [news, staffNews, submissions, stats, fines] = await Promise.all([
      sql`SELECT n.id::text, n.title, n.description, n.image_url, n.is_featured,
          n.published_at, n.created_at,
          COALESCE(p.display_name, u.name, 'Сотрудник') AS author_name,
          u.role AS author_role
        FROM messenger.company_news n
        LEFT JOIN messenger.profiles p ON p.user_id = n.created_by
        LEFT JOIN neon_auth."user" u ON u.id::text = n.created_by
        WHERE n.status = 'published'
        ORDER BY n.is_featured DESC, n.published_at DESC NULLS LAST, n.created_at DESC
        LIMIT 40`,
      sql`SELECT n.id::text, n.title, n.description, n.image_url, n.published_at,
          COALESCE(p.display_name, u.name, 'Сотрудник') AS author_name
        FROM messenger.company_news n
        LEFT JOIN messenger.profiles p ON p.user_id = n.created_by
        LEFT JOIN neon_auth."user" u ON u.id::text = n.created_by
        WHERE n.status = 'published' AND u.role <> 'owner'
        ORDER BY n.published_at DESC NULLS LAST, n.created_at DESC
        LIMIT 30`,
      sql`SELECT n.id::text, n.title, n.description, n.image_url, n.status,
          n.rejection_reason, n.created_at,
          COALESCE(p.display_name, u.name, 'Сотрудник') AS author_name
        FROM messenger.company_news n
        LEFT JOIN messenger.profiles p ON p.user_id = n.created_by
        LEFT JOIN neon_auth."user" u ON u.id::text = n.created_by
        WHERE n.created_by = ${user.id} AND n.status <> 'published'
        ORDER BY n.created_at DESC LIMIT 10`,
      sql`SELECT COUNT(*)::int AS employees,
          COALESCE(SUM(COALESCE(e.cups, 0)), 0)::int AS cups,
          COALESCE(SUM(COALESCE(e.work_percent, 0)), 0)::int AS percent,
          COALESCE(SUM(COALESCE(e.emeralds, 0)), 0)::int AS emeralds
        FROM neon_auth."user" u
        LEFT JOIN messenger.company_employees e ON e.user_id = u.id::text
        WHERE COALESCE(u.banned, false) = false AND u.role <> 'owner'`,
      sql`SELECT COUNT(*)::int AS total
        FROM messenger.company_ledger l
        JOIN neon_auth."user" u ON u.id::text = l.user_id
        WHERE (l.entry_type = 'fine' OR l.note ILIKE '%штраф%') AND u.role <> 'owner'`,
    ])
    const pending = manager ? await sql`SELECT n.id::text, n.title, n.description, n.image_url, n.created_at,
        COALESCE(p.display_name, u.name, 'Сотрудник') AS author_name
      FROM messenger.company_news n
      LEFT JOIN messenger.profiles p ON p.user_id = n.created_by
      LEFT JOIN neon_auth."user" u ON u.id::text = n.created_by
      WHERE n.status = 'pending'
      ORDER BY n.created_at ASC LIMIT 100` : []
    return Response.json({
      news,
      staffNews,
      submissions,
      pending,
      stats: { ...((stats[0] || {}) as Record<string, unknown>), fines: Number(fines[0]?.total || 0) },
      canManage: manager,
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('GET /api/company-news failed', error)
    return Response.json({ error: 'Не удалось загрузить раздел компании' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const user = await currentUser()
  if (!user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })

  try {
    const body = await request.json() as {
      type?: unknown
      title?: unknown
      description?: unknown
      imageUrl?: unknown
      featured?: unknown
      id?: unknown
      decision?: unknown
      rejectionReason?: unknown
    }
    const sql = database()

    if (body.type === 'create') {
      if (!await canManage(user.id)) return Response.json({ error: 'Публиковать новости компании может только руководство' }, { status: 403 })
      const title = String(body.title || '').trim().slice(0, 120)
      const description = String(body.description || '').trim().slice(0, 5000)
      const imageUrl = cleanImage(body.imageUrl)
      if (!title || !description) return Response.json({ error: 'Укажите название и описание новости' }, { status: 400 })
      const rows = await sql`INSERT INTO messenger.company_news
        (title, description, image_url, status, is_featured, created_by, reviewed_by, reviewed_at, published_at)
        VALUES (${title}, ${description}, ${imageUrl}, 'published', ${body.featured === true}, ${user.id}, ${user.id}, now(), now())
        RETURNING id::text`
      return Response.json({ ok: true, id: rows[0]?.id }, { status: 201 })
    }

    if (body.type === 'submit') {
      const title = String(body.title || '').trim().slice(0, 120)
      const description = String(body.description || '').trim().slice(0, 5000)
      const imageUrl = cleanImage(body.imageUrl)
      if (!title || !description) return Response.json({ error: 'Укажите название и описание новости' }, { status: 400 })
      const rows = await sql`INSERT INTO messenger.company_news
        (title, description, image_url, status, created_by)
        VALUES (${title}, ${description}, ${imageUrl}, 'pending', ${user.id})
        RETURNING id::text`
      return Response.json({ ok: true, id: rows[0]?.id, status: 'pending' }, { status: 201 })
    }

    if (body.type === 'review') {
      if (!await canManage(user.id)) return Response.json({ error: 'Рассматривать заявки может только руководство' }, { status: 403 })
      const id = String(body.id || '')
      const decision = body.decision
      if (!/^[0-9a-f-]{36}$/i.test(id) || !['approve', 'reject'].includes(String(decision))) {
        return Response.json({ error: 'Некорректное решение' }, { status: 400 })
      }
      const reason = String(body.rejectionReason || '').trim().slice(0, 500)
      const rows = await sql`UPDATE messenger.company_news
        SET status = ${decision === 'approve' ? 'published' : 'rejected'},
            reviewed_by = ${user.id}, reviewed_at = now(),
            published_at = CASE WHEN ${decision === 'approve'} THEN now() ELSE NULL END,
            rejection_reason = CASE WHEN ${decision === 'reject'} THEN ${reason} ELSE NULL END,
            updated_at = now()
        WHERE id = ${id}::uuid AND status = 'pending'
        RETURNING id::text`
      if (!rows.length) return Response.json({ error: 'Заявка уже рассмотрена или не найдена' }, { status: 404 })
      return Response.json({ ok: true })
    }

    return Response.json({ error: 'Неизвестное действие' }, { status: 400 })
  } catch (error) {
    console.error('POST /api/company-news failed', error)
    return Response.json({ error: 'Не удалось сохранить новость' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  const user = await currentUser()
  if (!user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  if (!await canManage(user.id)) return Response.json({ error: 'Удалять новости может только руководство' }, { status: 403 })
  const id = new URL(request.url).searchParams.get('id') || ''
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: 'Некорректный идентификатор' }, { status: 400 })
  const sql = database()
  const rows = await sql`DELETE FROM messenger.company_news WHERE id = ${id}::uuid RETURNING id`
  if (!rows.length) return Response.json({ error: 'Новость не найдена' }, { status: 404 })
  return Response.json({ ok: true })
}
