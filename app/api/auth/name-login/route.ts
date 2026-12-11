import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'

export async function POST(request: Request) {
  try {
    const body = await request.json() as { name?: unknown; password?: unknown }
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const password = typeof body.password === 'string' ? body.password : ''

    if (name.length < 2 || name.length > 80 || !password) {
      return Response.json({ error: 'Введите имя аккаунта и пароль' }, { status: 400 })
    }

    const databaseUrl = process.env.DATABASE_URL
    if (!databaseUrl) throw new Error('DATABASE_URL is not configured')

    const sql = neon(databaseUrl)
    const matches = await sql`
      SELECT DISTINCT u.id::text AS user_id, u.email
      FROM neon_auth."user" u
      LEFT JOIN messenger.profiles p ON p.user_id = u.id::text
      WHERE lower(trim(COALESCE(NULLIF(p.display_name, ''), u.name))) = lower(trim(${name}))
        AND COALESCE(u.banned, false) = false
      LIMIT 2
    `

    if (matches.length !== 1) {
      return Response.json(
        { error: 'Не удалось войти. Проверьте имя и пароль. Если у аккаунтов совпадают имена, обратитесь к администратору.' },
        { status: 401 },
      )
    }

    const { error } = await auth.signIn.email({
      email: String(matches[0].email),
      password,
    })

    if (error) {
      return Response.json({ error: 'Не удалось войти. Проверьте имя и пароль.' }, { status: 401 })
    }

    return Response.json({ success: true })
  } catch (error) {
    console.error('POST /api/auth/name-login failed', error)
    return Response.json({ error: 'Сервис входа временно недоступен. Попробуйте ещё раз.' }, { status: 500 })
  }
}
