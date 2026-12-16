import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'

export async function POST(request: Request) {
  try {
    const body = await request.json() as { login?: unknown; password?: unknown }
    const login = typeof body.login === 'string' ? body.login.trim().toLowerCase() : ''
    const password = typeof body.password === 'string' ? body.password : ''

    if (!/^[a-z0-9_]{4,24}$/.test(login) || !password) {
      return Response.json({ error: 'Введите логин и пароль' }, { status: 400 })
    }

    const databaseUrl = process.env.DATABASE_URL
    if (!databaseUrl) throw new Error('DATABASE_URL is not configured')

    const sql = neon(databaseUrl)
    const matches = await sql`
      SELECT u.id::text AS user_id, u.email
      FROM messenger.account_logins al
      JOIN neon_auth."user" u ON u.id = al.user_id
      WHERE al.login = ${login}
        AND COALESCE(u.banned, false) = false
      LIMIT 2
    `

    if (matches.length !== 1) {
      return Response.json({ error: 'Не удалось войти. Проверьте логин и пароль.' }, { status: 401 })
    }

    const { error } = await auth.signIn.email({
      email: String(matches[0].email),
      password,
    })

    if (error) {
      return Response.json({ error: 'Не удалось войти. Проверьте логин и пароль.' }, { status: 401 })
    }

    return Response.json({ success: true })
  } catch (error) {
    console.error('POST /api/auth/name-login failed', error)
    return Response.json({ error: 'Сервис входа временно недоступен. Попробуйте ещё раз.' }, { status: 500 })
  }
}
