import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'
import { getLeagueProgress } from '@/lib/company/leagues'

export const runtime = 'edge'

export async function GET() {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })

  try {
    const sql = neon(process.env.DATABASE_URL!)
    const rows = await sql`
      SELECT
        u.id::text AS user_id,
        COALESCE(NULLIF(p.display_name,''),u.name,'Сотрудник') AS name,
        p.avatar_url,
        COALESCE(e.cups,0)::int AS cups,
        (u.role='owner') AS is_owner
      FROM neon_auth."user" u
      LEFT JOIN messenger.profiles p ON p.user_id=u.id::text
      LEFT JOIN messenger.company_employees e ON e.user_id=u.id::text
      WHERE COALESCE(u.banned,false)=false AND (u.role='owner' OR e.user_id IS NOT NULL)
      ORDER BY COALESCE(e.cups,0) DESC, name ASC
    `
    const people = rows.map((row: any) => {
      const progress = getLeagueProgress(Number(row.cups || 0), Boolean(row.is_owner))
      return {
        userId: String(row.user_id),
        name: String(row.name || 'Сотрудник'),
        avatarUrl: row.avatar_url || null,
        leagueId: progress.leagueId,
        league: progress.leagueName,
        leagueLevel: progress.levelName,
        isOwner: Boolean(row.is_owner),
      }
    })
    return Response.json({ currentUserId: String(data.user.id), people })
  } catch (error) {
    console.error('GET /api/company-league-directory failed', error)
    return Response.json({ error: 'Не удалось загрузить расположение сотрудников по лигам' }, { status: 500 })
  }
}
