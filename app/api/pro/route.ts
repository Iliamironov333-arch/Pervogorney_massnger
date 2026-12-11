import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'
import { PRO_FEATURES, PRO_PREVIEW_MODE, hasProAccess } from '@/lib/pro'

export const runtime = 'edge'

export async function GET() {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  try {
    const sql = neon(process.env.DATABASE_URL!)
    const rows = await sql`SELECT plan,status,source,started_at AS "startedAt",expires_at AS "expiresAt"
      FROM messenger.user_subscriptions WHERE user_id=${data.user.id} LIMIT 1`
    const access = await hasProAccess(data.user.id, sql as any)
    const subscription = rows[0] ?? { plan: 'free', status: 'inactive', source: null, startedAt: null, expiresAt: null }
    return Response.json({
      access: access ? 'preview' : 'free',
      hasProAccess: access,
      previewMode: PRO_PREVIEW_MODE,
      restrictionsEnabled: !PRO_PREVIEW_MODE,
      subscription,
      features: PRO_FEATURES,
    })
  } catch (error) {
    console.error('GET /api/pro failed', error)
    return Response.json({ error: 'Не удалось загрузить статус PRO' }, { status: 500 })
  }
}
