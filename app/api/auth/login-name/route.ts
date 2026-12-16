import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'

export async function POST(request: Request) {
  const { data } = await auth.getSession()
  const user = data?.user
  if (!user) return Response.json({ error: 'Сначала войдите в аккаунт' }, { status: 401 })

  try {
    const body = await request.json() as { login?: unknown }
    const login = typeof body.login === 'string' ? body.login.trim().toLowerCase() : ''
    if (!/^[a-z0-9_]{4,24}$/.test(login)) {
      return Response.json({ error: 'Логин: 4–24 символа, только латинские буквы, цифры и _' }, { status: 400 })
    }

    const databaseUrl = process.env.DATABASE_URL
    if (!databaseUrl) throw new Error('DATABASE_URL is not configured')
    const sql = neon(databaseUrl)
    const rows = await sql`
      INSERT INTO messenger.account_logins (user_id, login)
      VALUES (${user.id}::uuid, ${login})
      ON CONFLICT (user_id) DO UPDATE SET login = EXCLUDED.login
      RETURNING login
    `
    return Response.json({ success: true, login: rows[0].login })
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (message.includes('account_logins_login_key') || message.includes('duplicate key')) {
      return Response.json({ error: 'Этот логин уже занят. Придумайте другой.' }, { status: 409 })
    }
    console.error('POST /api/auth/login-name failed', error)
    return Response.json({ error: 'Не удалось сохранить логин' }, { status: 500 })
  }
}
