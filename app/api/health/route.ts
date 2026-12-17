import { neon } from '@neondatabase/serverless'
import { env } from 'cloudflare:workers'

export const runtime = 'edge'

export async function GET() {
  const checks = {
    database: false,
    neonAuth: Boolean(process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_COOKIE_SECRET),
    neonAuthUrlMatches: ['https://ep-patient-lab-bcg9afxc.neonauth.c-16.us-east-1.aws.neon.tech/neondb/auth', 'https://ep-patient-lab-bcg9afxc.neonauth.c-16.us-east-1.aws.neon.tech/neondb/auth/'].includes(process.env.NEON_AUTH_BASE_URL || ''),
    telegram: Boolean(process.env.TELEGRAM_BOT_TOKEN),
    ai: Boolean((env as unknown as { AI?: unknown }).AI),
  }

  try {
    const databaseUrl = process.env.DATABASE_URL
    if (databaseUrl) {
      const sql = neon(databaseUrl)
      await sql`SELECT 1`
      checks.database = true
    }
  } catch (error) {
    console.error('Health check database failed', error)
  }

  const ok = checks.database && checks.neonAuth && checks.neonAuthUrlMatches && checks.telegram
  return Response.json({ ok, checks }, {
    status: ok ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  })
}
