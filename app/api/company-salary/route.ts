import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'
import { getLeagueProgress } from '@/lib/company/leagues'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)

export async function GET() {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  const userId = data.user.id
  const sql = db()
  const [employee, history, month, account, weeklyFruitRows] = await Promise.all([
    sql`SELECT COALESCE(e.work_percent,100)::int AS work_percent,COALESCE(e.cups,0)::int AS cups,
      COALESCE(e.emeralds,0)::int AS emeralds,COALESCE(e.pro_points,0)::int AS pro_points,COALESCE(e.fruits,0)::int AS fruits,
      COALESCE(e.profession,ARRAY['Разнорабочий']::text[]) AS profession,e.employee_rank
      FROM messenger.company_employees e WHERE e.user_id=${userId}`,
    sql`SELECT id,entry_type,fruits_delta,cups_delta,percent_delta,emeralds_delta,note,created_at
      FROM messenger.company_ledger WHERE user_id=${userId} ORDER BY created_at DESC`,
    sql`SELECT COUNT(*) FILTER(WHERE status IN ('worked','auto_worked'))::int AS working_days,
      COUNT(*) FILTER(WHERE status='leave')::int AS leave_days
      FROM messenger.company_workdays WHERE user_id=${userId}
      AND work_date>=date_trunc('month',now() AT TIME ZONE 'Asia/Yekaterinburg')::date
      AND work_date<(date_trunc('month',now() AT TIME ZONE 'Asia/Yekaterinburg')+interval '1 month')::date`,
    sql`SELECT role FROM neon_auth."user" WHERE id::text=${userId} LIMIT 1`,
    sql`SELECT COALESCE(fruits,0)::int AS fruits FROM messenger.company_weekly_fruits WHERE user_id=${userId} AND week_start=date_trunc('week',now() AT TIME ZONE 'Asia/Yekaterinburg')::date LIMIT 1`
  ])
  const requests = await sql`SELECT id::text,status,payload,created_at FROM messenger.company_requests WHERE requester_id=${userId} AND request_type='leave_request' ORDER BY created_at DESC LIMIT 20`
  const raw = employee[0] || { work_percent:100,cups:0,emeralds:0,pro_points:0,fruits:0,profession:['Разнорабочий'],employee_rank:null }
  const isOwner = account[0]?.role === 'owner'
  const progress = getLeagueProgress(Number(raw.cups || 0), isOwner)
  const currentEmployee = {
    ...raw,
    work_percent: isOwner ? '∞' : Number(raw.work_percent),
    cups: isOwner ? '∞' : Number(raw.cups),
    emeralds: isOwner ? '∞' : Number(raw.emeralds),
    rank: raw.employee_rank || null,
    leagueId: progress.leagueId,
    league: progress.leagueName,
    leagueLevel: progress.levelName,
    nextLeagueLevel: progress.nextLevel,
    nextLeagueCups: progress.nextCups,
    isOwner,
  }
  return Response.json({
    employee: currentEmployee,
    weeklyFruits: Number(weeklyFruitRows[0]?.fruits || 0),
    history,
    month: month[0] || { working_days:0,leave_days:0 },
    leaveRequests: requests,
  })
}

export async function POST(request: Request) {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  try {
    const body = await request.json() as { startDate?: string; endDate?: string; reason?: string }
    const start = String(body.startDate || ''), end = String(body.endDate || ''), reason = String(body.reason || '').trim().slice(0,1000)
    const valid = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value+'T00:00:00Z'))
    if (!valid(start) || !valid(end) || end < start || !reason) return Response.json({ error: 'Укажите корректные даты и причину отпуска' }, { status:400 })
    const days = Math.round((Date.parse(end+'T00:00:00Z')-Date.parse(start+'T00:00:00Z'))/86400000)+1
    if (days > 31) return Response.json({ error: 'Одна заявка может быть максимум на 31 день' }, { status:400 })
    const today = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Yekaterinburg',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
    if (start < today) return Response.json({ error: 'Дата начала отпуска не может быть в прошлом' }, { status:400 })
    const sql = db()
    const overlap = await sql`SELECT id FROM messenger.company_requests WHERE requester_id=${data.user.id} AND request_type='leave_request' AND status IN ('pending','approved') AND payload->>'startDate'<=${end} AND payload->>'endDate'>=${start} LIMIT 1`
    if (overlap.length) return Response.json({ error: 'На эти даты уже есть заявка или одобренный отпуск' }, { status:409 })
    const payload = JSON.stringify({ startDate:start,endDate:end,days,reason })
    const rows = await sql`INSERT INTO messenger.company_requests(requester_id,request_type,payload) VALUES(${data.user.id},'leave_request',${payload}::jsonb) RETURNING id::text`
    return Response.json({ ok:true,id:rows[0].id,days }, { status:201 })
  } catch (error) {
    console.error('Leave request failed',error)
    return Response.json({ error:'Не удалось отправить заявку' }, { status:500 })
  }
}
