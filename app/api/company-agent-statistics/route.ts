import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)

export async function GET() {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })

  try {
    const sql = db()
    const rows = await sql`
      SELECT
        u.id::text AS user_id,
        u.role,
        COALESCE(NULLIF(p.display_name, ''), u.name, 'Сотрудник') AS name,
        p.avatar_url,
        COUNT(a.id) FILTER (WHERE a.created_at >= now() - interval '30 days')::int AS assigned,
        COUNT(a.id) FILTER (WHERE a.created_at >= now() - interval '30 days' AND a.status = 'completed')::int AS completed,
        COUNT(a.id) FILTER (WHERE a.created_at >= now() - interval '30 days' AND a.status = 'submitted')::int AS submitted,
        (SELECT COUNT(*)::int FROM messenger.company_ledger l
          WHERE l.user_id = u.id::text AND (l.entry_type = 'fine' OR l.note ILIKE '%штраф%')
          AND l.created_at >= now() - interval '30 days') AS fines,
        (SELECT COALESCE(SUM(l.percent_delta), 0)::int FROM messenger.company_ledger l
          WHERE l.user_id = u.id::text
          AND l.created_at >= (date_trunc('week', now() AT TIME ZONE 'Asia/Yekaterinburg')) AT TIME ZONE 'Asia/Yekaterinburg') AS salary_this_week,
        (SELECT COALESCE(SUM(l.percent_delta), 0)::int FROM messenger.company_ledger l
          WHERE l.user_id = u.id::text
          AND l.created_at >= (date_trunc('week', now() AT TIME ZONE 'Asia/Yekaterinburg') - interval '1 week') AT TIME ZONE 'Asia/Yekaterinburg'
          AND l.created_at < (date_trunc('week', now() AT TIME ZONE 'Asia/Yekaterinburg')) AT TIME ZONE 'Asia/Yekaterinburg') AS salary_previous_week,
        (SELECT COUNT(*)::int FROM messenger.company_workdays w
          WHERE w.user_id = u.id::text
          AND w.work_date >= (now() AT TIME ZONE 'Asia/Yekaterinburg')::date - 29
          AND w.status <> 'leave') AS workdays,
        (SELECT COUNT(*)::int FROM messenger.company_workdays w
          WHERE w.user_id = u.id::text
          AND w.work_date >= (now() AT TIME ZONE 'Asia/Yekaterinburg')::date - 29
          AND w.status = 'missed') AS missed_days,
        (SELECT COUNT(*)::int FROM messenger.company_task_assignments x
          WHERE x.user_id = u.id::text AND x.created_at >= now() - interval '7 days') AS tasks_this_week,
        (SELECT COUNT(*)::int FROM messenger.company_task_assignments x
          WHERE x.user_id = u.id::text AND x.created_at >= now() - interval '7 days' AND x.status = 'completed') AS completed_this_week,
        (SELECT COUNT(*)::int FROM messenger.company_task_assignments x
          WHERE x.user_id = u.id::text AND x.created_at >= now() - interval '14 days'
          AND x.created_at < now() - interval '7 days') AS tasks_previous_week,
        (SELECT COUNT(*)::int FROM messenger.company_task_assignments x
          WHERE x.user_id = u.id::text AND x.created_at >= now() - interval '14 days'
          AND x.created_at < now() - interval '7 days' AND x.status = 'completed') AS completed_previous_week,
        (SELECT COUNT(*)::int FROM messenger.company_ledger l
          WHERE l.user_id = u.id::text AND (l.entry_type = 'fine' OR l.note ILIKE '%штраф%')
          AND l.created_at >= now() - interval '7 days') AS fines_this_week,
        (SELECT COUNT(*)::int FROM messenger.company_ledger l
          WHERE l.user_id = u.id::text AND (l.entry_type = 'fine' OR l.note ILIKE '%штраф%')
          AND l.created_at >= now() - interval '14 days' AND l.created_at < now() - interval '7 days') AS fines_previous_week,
        (SELECT COUNT(*)::int FROM messenger.company_workdays w
          WHERE w.user_id = u.id::text
          AND w.work_date >= (now() AT TIME ZONE 'Asia/Yekaterinburg')::date - 6
          AND w.status <> 'leave') AS workdays_this_week
      FROM neon_auth."user" u
      LEFT JOIN messenger.profiles p ON p.user_id = u.id::text
      LEFT JOIN messenger.company_task_assignments a ON a.user_id = u.id::text
      WHERE COALESCE(u.banned, false) = false
      GROUP BY u.id, p.display_name, p.avatar_url, u.name, u.role
      ORDER BY name
    `

    const people = rows.map((row: any) => ({
      userId: String(row.user_id),
      name: row.name,
      avatarUrl: row.avatar_url || null,
      isOwner: row.role === 'owner' || row.role === 'admin',
      assigned: Number(row.assigned || 0),
      completed: Number(row.completed || 0),
      submitted: Number(row.submitted || 0),
      fines: Number(row.fines || 0),
      workdays: Number(row.workdays || 0),
      missedDays: Number(row.missed_days || 0),
      salaryThisWeek: Number(row.salary_this_week || 0),
      salaryPreviousWeek: Number(row.salary_previous_week || 0),
      tasksThisWeek: Number(row.tasks_this_week || 0),
      completedThisWeek: Number(row.completed_this_week || 0),
      tasksPreviousWeek: Number(row.tasks_previous_week || 0),
      completedPreviousWeek: Number(row.completed_previous_week || 0),
      finesThisWeek: Number(row.fines_this_week || 0),
      finesPreviousWeek: Number(row.fines_previous_week || 0),
      workdaysThisWeek: Number(row.workdays_this_week || 0),
    }))

    const mine = people.find((person: any) => person.userId === data.user.id)
    if (!mine) return Response.json({ error: 'Профиль сотрудника не найден' }, { status: 404 })

    const isOwner = mine.isOwner
    const employees = people.filter((person: any) => !person.isOwner)
    const scope = isOwner ? employees : [mine]
    const sum = (key: string) => scope.reduce((total: number, person: any) => total + Number(person[key] || 0), 0)
    const summary = {
      employees: employees.length,
      assigned: sum('assigned'),
      completed: sum('completed'),
      submitted: sum('submitted'),
      fines: sum('fines'),
      workdays: sum('workdays'),
      missedDays: sum('missedDays'),
      tasksThisWeek: sum('tasksThisWeek'),
      completedThisWeek: sum('completedThisWeek'),
      tasksPreviousWeek: sum('tasksPreviousWeek'),
      completedPreviousWeek: sum('completedPreviousWeek'),
      finesThisWeek: sum('finesThisWeek'),
      finesPreviousWeek: sum('finesPreviousWeek'),
      activeEmployeesThisWeek: employees.filter((person: any) => person.workdaysThisWeek > 0).length,
      salaryThisWeek: sum('salaryThisWeek'),
      salaryPreviousWeek: sum('salaryPreviousWeek'),
    }

    return Response.json({
      mine,
      employees: employees.map((person: any) => ({
        ...person,
        overall: undefined,
        criteria: undefined,
      })),
      summary,
      scope: isOwner ? 'company' : 'personal',
      updatedAt: new Date().toISOString(),
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Agent activity analytics failed', error)
    return Response.json({ error: 'Не удалось загрузить динамику Agent' }, { status: 500 })
  }
}
