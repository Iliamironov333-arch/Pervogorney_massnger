import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const database = () => neon(process.env.DATABASE_URL!)

export async function POST(request: Request) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const body = await request.json() as { type?: unknown; payload?: unknown }
    const allowed = ['profession_change', 'project_item', 'project_room', 'leave_request']
    if (typeof body.type !== 'string' || !allowed.includes(body.type)) {
      return Response.json({ error: 'Неизвестный тип заявки' }, { status: 400 })
    }
    const payload = body.payload && typeof body.payload === 'object' && !Array.isArray(body.payload)
      ? body.payload as Record<string, unknown> : {}
    const encoded = JSON.stringify(payload).slice(0, 8000)
    const sql = database()
    const rows = await sql`INSERT INTO messenger.company_requests (requester_id, request_type, payload) VALUES (${session.user.id}, ${body.type}, ${encoded}::jsonb) RETURNING id::text AS id`
    return Response.json({ id: rows[0]?.id, status: 'pending' }, { status: 201 })
  } catch (error) {
    console.error('POST /api/company-requests failed', error)
    return Response.json({ error: 'Не удалось сохранить заявку' }, { status: 500 })
  }
}
