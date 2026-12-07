import { neon } from '@neondatabase/serverless'

const activityPoints: Record<string, number> = { bad: 0, average: 1, active: 2, turbo: 3 }
const activityNames: Record<string, string> = {
  bad: 'Плохая',
  average: 'Средняя',
  active: 'Активная',
  turbo: 'Турбоактивная',
}
const professionWeights: Record<string, number> = {
  'Разнорабочий': 4,
  'Строитель': 3,
  'Охранник': 2,
  'Разведчик': 1,
}

function addDays(date: string, days: number) {
  const value = new Date(date + 'T00:00:00.000Z')
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

function professionWeight(professions: string[]) {
  return professions.reduce((sum, name) => sum + (professionWeights[name] || 0), 0) || 1
}

function activityName(average: number, days: number) {
  if (!days) return 'Нет данных'
  if (average < 0.5) return activityNames.bad
  if (average < 1.5) return activityNames.average
  if (average < 2.5) return activityNames.active
  return activityNames.turbo
}

export async function getCompanyWeeklyRanking(sql: any, requestedWeekStart?: string) {
  const bounds = requestedWeekStart
    ? [{ week_start: requestedWeekStart }]
    : await sql`SELECT date_trunc('week', now() AT TIME ZONE 'Asia/Yekaterinburg')::date::text AS week_start`
  const weekStart = String(bounds[0]?.week_start)
  const weekEnd = addDays(weekStart, 7)

  const rows = await sql`
    WITH bounds AS (
      SELECT ${weekStart}::date AS week_start, ${weekEnd}::date AS week_end
    )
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
      u.role AS user_role,
      COALESCE(w.weekly_workdays,0)::int AS weekly_workdays,
      COALESCE(w.activity_points,0)::int AS activity_points,
      COALESCE(w.weekly_fruits,0)::int AS weekly_fruits,
      COALESCE(w.weekly_cups,0)::int AS weekly_cups,
      COALESCE(w.weekly_percent,0)::int AS weekly_percent,
      COALESCE(t.completed_total,0)::int AS completed_tasks_total,
      COALESCE(t.completed_week,0)::int AS completed_tasks_week,
      COALESCE(f.fines_week,0)::int AS fines_week
    FROM neon_auth."user" u
    LEFT JOIN messenger.profiles p ON p.user_id=u.id::text
    LEFT JOIN messenger.company_employees e ON e.user_id=u.id::text
    CROSS JOIN bounds b
    LEFT JOIN LATERAL (
      SELECT
        COUNT(*) FILTER (WHERE wd.status IN ('worked','auto_worked'))::int AS weekly_workdays,
        COALESCE(SUM(CASE WHEN wd.status IN ('worked','auto_worked') THEN
          CASE wd.activity_level WHEN 'bad' THEN 0 WHEN 'active' THEN 2 WHEN 'turbo' THEN 3 ELSE 1 END
          ELSE 0 END),0)::int AS activity_points,
        COALESCE(SUM(wd.fruits_delta),0)::int AS weekly_fruits,
        COALESCE(SUM(wd.cups_delta),0)::int AS weekly_cups,
        COALESCE(SUM(wd.percent_delta),0)::int AS weekly_percent
      FROM messenger.company_workdays wd
      WHERE wd.user_id=u.id::text AND wd.work_date>=b.week_start AND wd.work_date<b.week_end
    ) w ON TRUE
    LEFT JOIN LATERAL (
      SELECT
        COUNT(*) FILTER (WHERE a.status='completed')::int AS completed_total,
        COUNT(*) FILTER (
          WHERE a.status='completed'
            AND a.reviewed_at >= (b.week_start::timestamp AT TIME ZONE 'Asia/Yekaterinburg')
            AND a.reviewed_at < (b.week_end::timestamp AT TIME ZONE 'Asia/Yekaterinburg')
        )::int AS completed_week
      FROM messenger.company_task_assignments a
      WHERE a.user_id=u.id::text
    ) t ON TRUE
    LEFT JOIN LATERAL (
      SELECT COUNT(*)::int AS fines_week
      FROM messenger.company_ledger l
      WHERE l.user_id=u.id::text
        AND l.created_at >= (b.week_start::timestamp AT TIME ZONE 'Asia/Yekaterinburg')
        AND l.created_at < (b.week_end::timestamp AT TIME ZONE 'Asia/Yekaterinburg')
        AND (
          l.entry_type ILIKE '%fine%'
          OR l.entry_type ILIKE '%penalty%'
          OR COALESCE(l.note,'') ILIKE '%штраф%'
        )
    ) f ON TRUE
    WHERE COALESCE(u.banned,false)=false AND u.role<>'owner'
    ORDER BY COALESCE(e.cups,0) DESC, name ASC
  `

  const employees = rows.map((row: any) => {
    const profession = Array.isArray(row.profession) ? row.profession : ['Разнорабочий']
    const workdays = Number(row.weekly_workdays || 0)
    const activityTotal = Number(row.activity_points || 0)
    const activityAverage = workdays ? activityTotal / workdays : 0
    const tasksWeek = Number(row.completed_tasks_week || 0)
    const finesWeek = Number(row.fines_week || 0)
    const salaryScore =
      Number(row.weekly_fruits || 0) * 4 +
      Number(row.weekly_cups || 0) +
      Number(row.weekly_percent || 0) * 2
    const score =
      workdays * professionWeight(profession) +
      activityTotal * 3 +
      salaryScore +
      tasksWeek * 5 -
      finesWeek * 5

    return {
      userId: String(row.user_id),
      name: String(row.name || 'Сотрудник'),
      avatarUrl: row.avatar_url || null,
      profession,
      cups: Number(row.cups || 0),
      workPercent: Number(row.work_percent ?? 100),
      emeralds: Number(row.emeralds || 0),
      fruits: Number(row.fruits || 0),
      rank: row.employee_rank || null,
      weeklyWorkdays: workdays,
      activityPoints: activityTotal,
      activityAverage,
      activityLabel: activityName(activityAverage, workdays),
      weeklyFruits: Number(row.weekly_fruits || 0),
      weeklyCups: Number(row.weekly_cups || 0),
      weeklyPercent: Number(row.weekly_percent || 0),
      completedTasksTotal: Number(row.completed_tasks_total || 0),
      completedTasksWeek: tasksWeek,
      finesWeek,
      score,
    }
  })

  const leaderboard = employees.filter((employee) => employee.weeklyWorkdays > 0 || employee.completedTasksWeek > 0).sort((a, b) =>
    b.score - a.score ||
    b.weeklyWorkdays - a.weeklyWorkdays ||
    b.completedTasksWeek - a.completedTasksWeek ||
    a.finesWeek - b.finesWeek ||
    b.cups - a.cups ||
    a.name.localeCompare(b.name, 'ru'),
  )

  const totalWorkdays = employees.reduce((sum, item) => sum + item.weeklyWorkdays, 0)
  const totalActivity = employees.reduce((sum, item) => sum + item.activityPoints, 0)
  const averageActivity = totalWorkdays ? totalActivity / totalWorkdays : 0
  const weeklyTasksCompleted = employees.reduce((sum, item) => sum + item.completedTasksWeek, 0)

  return {
    weekStart,
    weekEnd: addDays(weekEnd, -1),
    employees,
    leaderboard,
    stats: {
      employeeCount: employees.length,
      totalWorkdays,
      weeklyTasksCompleted,
      averageActivity,
      averageActivityLabel: activityName(averageActivity, totalWorkdays),
    },
  }
}

export async function finalizePreviousCompanyWeek(env: { DATABASE_URL?: string }) {
  if (!env.DATABASE_URL) return { paid: 0, reason: 'DATABASE_URL is missing' }
  const sql = neon(env.DATABASE_URL)
  const current = await sql`SELECT date_trunc('week', now() AT TIME ZONE 'Asia/Yekaterinburg')::date::text AS week_start`
  const currentWeekStart = String(current[0].week_start)
  const previousWeekStart = addDays(currentWeekStart, -7)
  const result = await getCompanyWeeklyRanking(sql, previousWeekStart)
  const prizes = [
    { fruits: 3, percent: 0, emeralds: 20 },
    { fruits: 2, percent: 10, emeralds: 0 },
    { fruits: 1, percent: 0, emeralds: 0 },
  ]
  const winners = result.leaderboard.slice(0, 3).map((employee, index) => ({
    user_id: employee.userId,
    place: index + 1,
    score: employee.score,
    award_fruits: prizes[index].fruits,
    award_percent: prizes[index].percent,
    award_emeralds: prizes[index].emeralds,
    employee_name: employee.name,
  }))
  if (!winners.length) return { paid: 0, weekStart: previousWeekStart }

  const payload = JSON.stringify(winners)
  const paid = await sql`
    WITH incoming AS (
      SELECT * FROM jsonb_to_recordset(${payload}::jsonb) AS x(
        user_id text, place smallint, score integer,
        award_fruits integer, award_percent integer, award_emeralds integer,
        employee_name text
      )
    ),
    inserted AS (
      INSERT INTO messenger.company_weekly_awards(
        week_start,place,user_id,score,award_fruits,award_percent,award_emeralds
      )
      SELECT ${previousWeekStart}::date,place,user_id,score,award_fruits,award_percent,award_emeralds
      FROM incoming
      ON CONFLICT DO NOTHING
      RETURNING *
    ),
    balances AS (
      INSERT INTO messenger.company_employees(user_id,profession,fruits,cups,work_percent,emeralds)
      SELECT user_id,ARRAY['Разнорабочий']::text[],award_fruits,0,100+award_percent,award_emeralds
      FROM inserted
      ON CONFLICT(user_id) DO UPDATE SET
        fruits=messenger.company_employees.fruits+EXCLUDED.fruits,
        work_percent=COALESCE(messenger.company_employees.work_percent,100)+EXCLUDED.work_percent,
        emeralds=messenger.company_employees.emeralds+EXCLUDED.emeralds,
        updated_at=now()
      RETURNING user_id
    ),
    ledger AS (
      INSERT INTO messenger.company_ledger(
        user_id,entry_type,fruits_delta,cups_delta,percent_delta,emeralds_delta,note
      )
      SELECT
        user_id,'weekly_award',award_fruits,0,award_percent,award_emeralds,
        'Еженедельная награда · ' || place || ' место · неделя с ' || ${previousWeekStart}
      FROM inserted
      RETURNING id
    )
    SELECT COUNT(*)::int AS paid FROM inserted
  `
  return { paid: Number(paid[0]?.paid || 0), weekStart: previousWeekStart }
}
