import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'
import { companyLeagues } from '@/components/pg/menu/menu-data'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)
const BOSS_USER_ID = '1e2ab9c0-d345-4dac-b671-4286ca3d3d6b'
const defaults = { name:true, avatar:true, description:true, position:true, rank:true, league:true, status:true, balance:true, tasks:true, workdays:true, leaves:true, fines:true, activity:true, history:true }
const audienceDefaults = Object.fromEntries(Object.keys(defaults).map((key) => [key, 'employees']))
const todayInYekaterinburg = () => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone:'Asia/Yekaterinburg', year:'numeric', month:'2-digit', day:'2-digit' }).formatToParts(new Date())
  const get = (type:string) => parts.find((part) => part.type === type)?.value || ''
  return get('year') + '-' + get('month') + '-' + get('day')
}
function leagueFor(cups:number, isBoss:boolean) {
  if (isBoss) return { league:'Босс команды', level:'Босс команды' }
  const levels = companyLeagues.flatMap((league) => league.levels.map((level) => ({...level, league:league.name, leagueRank:league.rank})))
    .filter((level) => typeof level.cups === 'number' && level.cups <= cups)
    .sort((a,b) => (b.cups || 0) - (a.cups || 0) || b.leagueRank - a.leagueRank)
  const current = levels[0]
  return current ? { league:current.league, level:current.name } : { league:companyLeagues[0].name, level:companyLeagues[0].levels[0]?.name || null }
}

export async function GET(request: Request) {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  const viewerId = data.user.id
  const targetId = new URL(request.url).searchParams.get('userId') || viewerId
  const sql = db()
  try {
    const access = targetId === viewerId ? [{ allowed: true }] : await sql`
      SELECT (
        EXISTS (SELECT 1 FROM messenger.company_employees a JOIN messenger.company_employees b ON b.user_id = ${targetId} WHERE a.user_id = ${viewerId})
        OR EXISTS (SELECT 1 FROM messenger.chat_members a JOIN messenger.chat_members b ON b.chat_id = a.chat_id WHERE a.user_id = ${viewerId} AND b.user_id = ${targetId})
      ) AS allowed
    `
    if (!access[0]?.allowed) return Response.json({ error: 'Профиль недоступен' }, { status: 403 })
    const [rows, workdays, ledger, tasks, taskItems, leaveRows] = await Promise.all([
      sql`SELECT u.id::text AS user_id, COALESCE(NULLIF(p.display_name,''),u.name,'Сотрудник') AS display_name,
        p.username,p.avatar_url,p.status_text,p.privacy_settings,p.privacy_audiences,p.employee_rank,
        COALESCE(e.profession,ARRAY['Разнорабочий']::text[]) AS profession,
        COALESCE(e.cups,0)::int AS cups,COALESCE(e.work_percent,100)::int AS work_percent,
        COALESCE(e.emeralds,0)::int AS emeralds,COALESCE(e.fruits,0)::int AS fruits,
        COALESCE(e.non_work_days,0)::int AS non_work_days
        FROM neon_auth."user" u LEFT JOIN messenger.profiles p ON p.user_id=u.id::text
        LEFT JOIN messenger.company_employees e ON e.user_id=u.id::text
        WHERE u.id::text=${targetId} AND COALESCE(u.banned,false)=false LIMIT 1`,
      sql`SELECT COUNT(*) FILTER (WHERE status IN ('worked','auto_worked'))::int AS working_days,
        COUNT(*) FILTER (WHERE status='missed')::int AS non_working_days,
        COUNT(*) FILTER (WHERE status='leave')::int AS leave_days
        FROM messenger.company_workdays WHERE user_id=${targetId}`,
      sql`SELECT id::text,entry_type,fruits_delta,cups_delta,percent_delta,note,created_at
        FROM messenger.company_ledger WHERE user_id=${targetId} ORDER BY created_at DESC LIMIT 50`,
      sql`SELECT COUNT(*) FILTER (WHERE status='completed')::int AS completed,
        COUNT(*) FILTER (WHERE status IN ('active','submitted','overdue','rejected'))::int AS assigned
        FROM messenger.company_task_assignments WHERE user_id=${targetId}`,
      sql`SELECT a.id::text, t.title, a.status, a.reviewed_at, t.due_at
        FROM messenger.company_task_assignments a JOIN messenger.company_tasks t ON t.id=a.task_id
        WHERE a.user_id=${targetId} ORDER BY COALESCE(a.reviewed_at,t.due_at) DESC LIMIT 30`,
      sql`SELECT id::text,status,payload,created_at FROM messenger.company_requests
        WHERE requester_id=${targetId} AND request_type='leave_request'
        ORDER BY created_at DESC LIMIT 30`
    ])
    if (!rows.length) return Response.json({ error: 'Пользователь не найден' }, { status: 404 })
    const p = rows[0], own = targetId === viewerId, isBoss = targetId === BOSS_USER_ID
    const raw = p.privacy_settings && typeof p.privacy_settings === 'object' ? p.privacy_settings : {}
    const privacy = { ...defaults, ...raw }
    const rawAudiences = p.privacy_audiences && typeof p.privacy_audiences === 'object' ? p.privacy_audiences : {}
    const audiences = { ...audienceDefaults, ...rawAudiences }
    const show = (key: keyof typeof defaults) => own || (privacy[key] !== false && (audiences[key] !== 'boss' || viewerId === BOSS_USER_ID))
    const events = ledger.map((x: any) => ({ ...x, is_fine: /fine|penalty|штраф/i.test(String(x.entry_type) + ' ' + String(x.note || '')) }))
    const league = leagueFor(Number(p.cups || 0), isBoss)
    const today = todayInYekaterinburg()
    const leaves = leaveRows.map((row:any) => {
      const payload = row.payload && typeof row.payload === 'object' ? row.payload : {}
      const startDate = String(payload.startDate || '')
      const endDate = String(payload.endDate || '')
      return { id:row.id, startDate, endDate, reason:String(payload.reason || ''), status:row.status,
        active:row.status === 'approved' && Boolean(startDate && endDate && startDate <= today && endDate >= today), created_at:row.created_at }
    })
    return Response.json({ profile: {
      userId: p.user_id,
      displayName: show('name') ? p.display_name : 'Сотрудник',
      username: show('name') ? p.username : null,
      avatarUrl: show('avatar') ? p.avatar_url : null,
      description: show('description') ? p.status_text : null,
      profession: p.profession,
      status: show('status') ? (isBoss ? 'Руководитель компании' : 'Сотрудник') : null,
      position: show('position') ? (isBoss ? 'Босс команды' : p.profession?.join(', ')) : null,
      rank: show('rank') ? p.employee_rank : null,
      league: show('league') ? league.league : null,
      leagueLevel: show('league') ? league.level : null,
      isBoss,
      balance: show('balance') ? { percent: p.work_percent, cups: p.cups, emeralds: p.emeralds, unlimited:isBoss } : null,
      workdays: show('workdays') ? { working: workdays[0]?.working_days || 0, nonWorking: workdays[0]?.non_working_days || 0, leave: workdays[0]?.leave_days || 0 } : null,
      leaves: show('leaves') ? leaves : null,
      tasks: show('tasks') ? { completed: tasks[0]?.completed || 0, assigned: tasks[0]?.assigned || 0, items: taskItems } : null,
      fines: show('fines') ? events.filter((x: any) => x.is_fine) : null,
      activity: show('activity') ? events.slice(0, 10) : null,
      history: show('history') ? events : null,
      privacy, privacyAudiences: audiences
    } })
  } catch (error) {
    console.error('GET /api/public-profile failed', error)
    return Response.json({ error: 'Не удалось загрузить профиль' }, { status: 500 })
  }
}
