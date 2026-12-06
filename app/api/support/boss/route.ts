import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
export async function GET() {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  try {
    const rows = await neon(process.env.DATABASE_URL!)`SELECT id::text FROM neon_auth."user" WHERE role='owner' AND COALESCE(banned,false)=false LIMIT 1`
    if (!rows.length) return Response.json({ error: 'Владелец пока недоступен' }, { status: 404 })
    return Response.json({ userId: rows[0].id, isOwner: rows[0].id === data.user.id })
  } catch (error) {
    console.error('GET /api/support/boss failed', error)
    return Response.json({ error: 'Не удалось открыть поддержку' }, { status: 500 })
  }
}
