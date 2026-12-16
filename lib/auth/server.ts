import { createNeonAuth } from '@neon/auth/next/server'
import { cookies } from 'next/headers'
import { neon } from '@neondatabase/serverless'
import { verifyTelegramSessionToken } from './telegram'

const baseUrl = process.env.NEON_AUTH_BASE_URL
const cookieSecret = process.env.NEON_AUTH_COOKIE_SECRET

if (!baseUrl || !cookieSecret) {
  throw new Error('Neon Auth is not configured: set NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET')
}

export const neonAuth = createNeonAuth({ baseUrl, cookies: { secret: cookieSecret } })
type NeonSessionResult = Awaited<ReturnType<typeof neonAuth.getSession>>

async function getTelegramSession(): Promise<NeonSessionResult | null> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN
  const databaseUrl = process.env.DATABASE_URL
  if (!botToken || !databaseUrl) return null
  try {
    const jar = await cookies()
    const token = jar.get('pg_tg_session')?.value
    if (!token) return null
    const payload = await verifyTelegramSessionToken(token, botToken)
    if (!payload) return null
    const sql = neon(databaseUrl)
    const rows = await sql`SELECT u.id::text AS id, u.name, u.email, u.role, u."createdAt" AS created_at, u."updatedAt" AS updated_at FROM messenger.telegram_accounts ta JOIN neon_auth."user" u ON u.id = ta.user_id WHERE ta.telegram_user_id = ${payload.telegramUserId} AND ta.user_id = ${payload.userId}::uuid AND COALESCE(u.banned, false) = false LIMIT 1`
    if (!rows.length) return null
    const row = rows[0]
    const issuedAt = new Date(payload.issuedAt * 1000)
    const result = {
      data: {
        user: { id: String(row.id), name: String(row.name || 'Сотрудник'), email: String(row.email || ''), emailVerified: false, image: null, createdAt: row.created_at ? new Date(String(row.created_at)) : issuedAt, updatedAt: row.updated_at ? new Date(String(row.updated_at)) : issuedAt, role: String(row.role || 'user'), banned: false },
        session: { id: 'telegram-' + payload.telegramUserId, token, userId: String(row.id), expiresAt: new Date(payload.expiresAt * 1000), createdAt: issuedAt, updatedAt: issuedAt, ipAddress: null, userAgent: 'Telegram Mini App' },
      },
      error: null,
    }
    return result as unknown as NeonSessionResult
  } catch (error) {
    console.error('Telegram session validation failed', error)
    return null
  }
}

async function getAppSession(): Promise<NeonSessionResult> {
  const telegramSession = await getTelegramSession()
  if (telegramSession) return telegramSession
  return neonAuth.getSession()
}

export const auth = new Proxy(neonAuth, {
  get(target, property) {
    if (property === 'getSession') return getAppSession
    const value = Reflect.get(target, property, target)
    return typeof value === 'function' ? value.bind(target) : value
  },
}) as typeof neonAuth