import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'
import { getLeagueProgress } from '@/lib/company/leagues'
import { getCompanyWeeklyRanking } from '@/lib/company-weekly-ranking'

export const runtime = 'edge'

export async function GET() {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })

  try {
    const sql = neon(process.env.DATABASE_URL!)
    const [weeklyStats, directoryRows] = await Promise.all([
      getCompanyWeeklyRanking(sql),
      sql`
        SELECT
          u.id::text AS user_id,
          COALESCE(NULLIF(p.display_name,''),u.name,'Сотрудник') AS name,
          p.avatar_url,
          COALESCE(e.profession,ARRAY['Разнорабочий']::text[]) AS profession,
          COALESCE(e.cups,0)::int AS cups,
          COALESCE(e.work_percent,100)::int AS work_percent,
          COALESCE(e.emeralds,0)::int AS emeralds,
          COALESCE(e.fruits,0)::int AS fruits,
          e.employee_rank,
          (u.role='owner') AS is_owner
        FROM neon_auth."user" u
        LEFT JOIN messenger.profiles p ON p.user_id=u.id::text
        LEFT JOIN messenger.company_employees e ON e.user_id=u.id::text
        WHERE COALESCE(u.banned,false)=false AND u.role<>'owner'
        ORDER BY COALESCE(e.cups,0) DESC, name ASC
      `,
    ])

    const employees = directoryRows.map((row: any) => {
      const progress = getLeagueProgress(Number(row.cups || 0), false)
      const weeklyEmployee = weeklyStats.employees.find((item: any) => item.userId === String(row.user_id))
      return {
        userId: String(row.user_id),
        name: String(row.name || 'Сотрудник'),
        avatarUrl: row.avatar_url || null,
        profession: Array.isArray(row.profession) ? row.profession : ['Разнорабочий'],
        cups: Number(row.cups || 0),
        workPercent: Number(row.work_percent ?? 100),
        emeralds: Number(row.emeralds || 0),
        fruits: Number(row.fruits || 0),
        rank: row.employee_rank || null,
        league: progress.leagueName,
        leagueLevel: progress.levelName,
        completedTasksTotal: weeklyEmployee?.completedTasksTotal || 0,
        weeklyWorkdays: weeklyEmployee?.weeklyWorkdays || 0,
        activityLabel: weeklyEmployee?.activityLabel || 'Нет данных',
        completedTasksWeek: weeklyEmployee?.completedTasksWeek || 0,
        finesWeek: weeklyEmployee?.finesWeek || 0,
      }
    })

    return Response.json({
      weekStart: weeklyStats.weekStart,
      weekEnd: weeklyStats.weekEnd,
      stats: weeklyStats.stats,
      podium: weeklyStats.leaderboard.slice(0, 3),
      employees,
    })
  } catch (error) {
    console.error('GET /api/company-employees failed', error)
    return Response.json({ error: 'Не удалось загрузить рейтинг сотрудников' }, { status: 500 })
  }
}
