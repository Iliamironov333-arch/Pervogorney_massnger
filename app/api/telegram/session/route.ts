import { neon } from '@neondatabase/serverless'
import { cookies } from 'next/headers'
import { auth } from '@/lib/auth/server'
import { createTelegramSessionToken, verifyTelegramInitData } from '@/lib/auth/telegram'
export const runtime = 'edge'
const COOKIE_NAME = 'pg_tg_session'
const COOKIE_MAX_AGE = 30 * 24 * 60 * 60
export async function GET() {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ authenticated: false }, { status: 401 })
  return Response.json({ authenticated: true, user: { id: data.user.id, name: data.user.name, role: (data.user as { role?: string }).role || 'user' } }, { headers: { 'Cache-Control': 'no-store' } })
}
export async function POST(request: Request) {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN; const databaseUrl = process.env.DATABASE_URL
    if (!botToken || !databaseUrl) return Response.json({ error: 'Telegram-вход пока не настроен на сервере' }, { status: 503 })
    const body = await request.json() as { initData?: unknown }; const initData = typeof body.initData === 'string' ? body.initData : ''
    const telegramUser = await verifyTelegramInitData(initData, botToken)
    if (!telegramUser) return Response.json({ error: 'Не удалось подтвердить данные запуска Telegram. Откройте приложение заново из бота.' }, { status: 401 })
    const sql = neon(databaseUrl)
    const rows = await sql`SELECT u.id::text AS user_id, u.name, u.email, u.role FROM messenger.telegram_accounts ta JOIN neon_auth."user" u ON u.id = ta.user_id WHERE ta.telegram_user_id = ${telegramUser.id} AND COALESCE(u.banned, false) = false LIMIT 1`
    if (!rows.length) return Response.json({ error: 'Telegram ещё не привязан к аккаунту сотрудника', code: 'TELEGRAM_NOT_LINKED' }, { status: 404 })
    const row = rows[0]; const sessionToken = await createTelegramSessionToken(String(row.user_id), telegramUser.id, botToken)
    await sql`UPDATE messenger.telegram_accounts SET last_authenticated_at = now() WHERE telegram_user_id = ${telegramUser.id}`
    return Response.json({ authenticated: true }, { headers: { 'Cache-Control': 'no-store', 'Set-Cookie': COOKIE_NAME + '=' + sessionToken + '; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=' + COOKIE_MAX_AGE } })
  } catch (error) { console.error('POST /api/telegram/session failed', error); return Response.json({ error: 'Не удалось выполнить вход через Telegram' }, { status: 500 }) }
}
export async function DELETE() {
  const jar = await cookies(); jar.set(COOKIE_NAME, '', { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 0 })
  return Response.json({ success: true }, { headers: { 'Cache-Control': 'no-store' } })
}