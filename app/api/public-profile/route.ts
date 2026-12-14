import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'
import { getLeagueProgress } from '@/lib/company/leagues'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)
const defaults = { name:true, avatar:true, description:true, position:true, rank:true, league:true, status:true, balance:true, tasks:true, workdays:true, fines:true, history:true, phone:true }


export async function GET(request: Request) {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  const params = new URL(request.url).searchParams
  const username = params.get('username')?.replace(/^@/,'').toLowerCase()
  const sql = db()
  try {
    const usernameRow = username ? await sql`SELECT user_id FROM messenger.profiles WHERE username=${username} LIMIT 1` : []
    const targetId = params.get('userId') || usernameRow[0]?.user_id || data.user.id
    if (username && !usernameRow.length) return Response.json({ error: 'Публичный профиль не найден' }, { status: 404 })
    const access = targetId === data.user.id ? [{ allowed: true }] : await sql`
      SELECT (
        EXISTS (SELECT 1 FROM messenger.company_employees a JOIN messenger.company_employees b ON b.user_id = ${targetId} WHERE a.user_id = ${data.user.id})
        OR EXISTS (SELECT 1 FROM messenger.chat_members a JOIN messenger.chat_members b ON b.chat_id = a.chat_id WHERE a.user_id = ${data.user.id} AND b.user_id = ${targetId})
        OR EXISTS (SELECT 1 FROM neon_auth."user" viewer WHERE viewer.id::text = ${data.user.id} AND viewer.role IN ('owner','admin'))
        OR EXISTS (SELECT 1 FROM messenger.profiles public_profile WHERE public_profile.user_id = ${targetId} AND public_profile.public_profile = true)
      ) AS allowed
    `
    if (!access[0]?.allowed) return Response.json({ error: 'Профиль недоступен' }, { status: 403 })
    const [rows, workdays, ledger, tasks, taskItems, subscriptionRows, businessSubscriptionRows] = await Promise.all([
      sql`SELECT u.id::text AS user_id, COALESCE(NULLIF(p.display_name,''),u.name,'Сотрудник') AS display_name,
        p.username,p.avatar_url,p.status_text,p.phone,p.privacy_settings,p.profile_video_url,p.public_profile,p.contact_website,p.contact_location,p.business_enabled,p.business_hours,
        COALESCE(e.profession,ARRAY['Разнорабочий']::text[]) AS profession,
        COALESCE(e.cups,0)::int AS cups,COALESCE(e.work_percent,100)::int AS work_percent,
        COALESCE(e.emeralds,0)::int AS emeralds,COALESCE(e.pro_points,0)::int AS pro_points,COALESCE(e.fruits,0)::int AS fruits,
        COALESCE(e.non_work_days,0)::int AS non_work_days, e.employee_rank, u.role AS user_role
        FROM neon_auth."user" u LEFT JOIN messenger.profiles p ON p.user_id=u.id::text
        LEFT JOIN messenger.company_employees e ON e.user_id=u.id::text
        WHERE u.id::text=${targetId} AND COALESCE(u.banned,false)=false LIMIT 1`,
      sql`SELECT COUNT(*) FILTER (WHERE status IN ('worked','auto_worked'))::int AS working_days,
        COUNT(*) FILTER (WHERE status='missed')::int AS non_working_days,
        COUNT(*) FILTER (WHERE status='leave')::int AS leave_days
        FROM messenger.company_workdays WHERE user_id=${targetId}`,
      sql`SELECT id::text,entry_type,fruits_delta,cups_delta,percent_delta,emeralds_delta,note,created_at
        FROM messenger.company_ledger WHERE user_id=${targetId} ORDER BY created_at DESC LIMIT 50`,
      sql`SELECT COUNT(*) FILTER (WHERE status='completed')::int AS completed,
        COUNT(*) FILTER (WHERE status IN ('active','submitted','overdue','rejected'))::int AS assigned
        FROM messenger.company_task_assignments WHERE user_id=${targetId}`,
      sql`SELECT a.id::text, t.title, a.status, a.reviewed_at, t.due_at
        FROM messenger.company_task_assignments a JOIN messenger.company_tasks t ON t.id=a.task_id
        WHERE a.user_id=${targetId} ORDER BY COALESCE(a.reviewed_at,t.due_at) DESC LIMIT 30`,
      sql`SELECT request_type,payload,created_at FROM messenger.company_requests WHERE requester_id=${targetId} AND status='approved' AND request_type IN ('subscription_activation','subscription_topup') ORDER BY created_at DESC LIMIT 20`,
      sql`SELECT 1 FROM messenger.user_subscriptions WHERE user_id=${targetId} AND plan='plus' AND status IN ('active','grace') AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
    ])
    if (!rows.length) return Response.json({ error: 'Пользователь не найден' }, { status: 404 })
    const p = rows[0], own = targetId === data.user.id
    if (!own && p.public_profile === false) return Response.json({ error: 'Пользователь закрыл публичный профиль' }, { status: 403 })
    const raw = p.privacy_settings && typeof p.privacy_settings === 'object' ? p.privacy_settings : {}
    const privacy = { ...defaults, ...raw }
    const show = (key: keyof typeof defaults) => {
      if (own) return true
      const audiences = privacy.audiences && typeof privacy.audiences === 'object' ? privacy.audiences as Record<string, unknown> : {}
      return Object.prototype.hasOwnProperty.call(audiences, key) ? audienceAllows(key) : privacy[key] !== false
    }
    const audienceAllows = (key: string) => {
      if (own) return true
      const audiences = privacy.audiences && typeof privacy.audiences === 'object' ? privacy.audiences as Record<string, unknown> : {}
      const audienceUsers = privacy.audienceUsers && typeof privacy.audienceUsers === 'object' ? privacy.audienceUsers as Record<string, unknown> : {}
      const mode = audiences[key]
      if (mode === 'none') return false
      if (mode === 'selected') {
        const ids = Array.isArray(audienceUsers[key]) ? audienceUsers[key] as unknown[] : []
        return ids.includes(data.user.id)
      }
      return true
    }
    const events = ledger.map((x: any) => ({ ...x, is_fine: /fine|penalty|штраф/i.test(String(x.entry_type) + ' ' + String(x.note || '')) }))
    return Response.json({ profile: {
      userId: p.user_id,
      displayName: show('name') ? p.display_name : 'Сотрудник',
      username: show('name') ? p.username : null,
      avatarUrl: show('avatar') ? p.avatar_url : null,
      description: show('description') ? p.status_text : null,
      phone: show('phone') ? p.phone : null,
      profileVideoUrl: p.profile_video_url,
      contactWebsite: p.contact_website,
      contactLocation: p.contact_location,
      businessEnabled: p.business_enabled === true && businessSubscriptionRows.length > 0,
      businessHours: p.business_enabled === true && businessSubscriptionRows.length > 0 ? p.business_hours : null,
      publicProfile: own ? p.public_profile : undefined,
      profession: p.profession,
      status: show('status') ? 'Сотрудник' : null,
      position: show('position') ? p.profession?.join(', ') : null,
      rank: show('rank') ? p.employee_rank : null,
      league: show('league') ? getLeagueProgress(Number(p.cups || 0), p.user_role === 'owner').leagueName : null,
      leagueLevel: show('league') ? getLeagueProgress(Number(p.cups || 0), p.user_role === 'owner').levelName : null,
      balance: show('balance') ? { percent: p.user_role === 'owner' ? '∞' : p.work_percent, cups: p.user_role === 'owner' ? '∞' : p.cups, emeralds: p.user_role === 'owner' ? '∞' : p.emeralds } : null,
      workdays: show('workdays') ? { working: workdays[0]?.working_days || 0, nonWorking: workdays[0]?.non_working_days || 0, leave: workdays[0]?.leave_days || 0 } : null,
      tasks: show('tasks') ? { completed: tasks[0]?.completed || 0, assigned: tasks[0]?.assigned || 0, items: taskItems } : null,
      fines: show('fines') ? events.filter((x: any) => x.is_fine) : null,
      history: show('history') ? events : null,
      subscriptions: {
        pro: Number(p.pro_points || 0) > 0 || subscriptionRows.some((x:any)=>x.request_type==='subscription_topup'),
        gold: subscriptionRows.some((x:any)=>x.request_type==='subscription_activation' && x.payload?.subscription==='gold' && x.payload?.expiresAt && new Date(x.payload.expiresAt).getTime()>Date.now()),
        gamePass: subscriptionRows.some((x:any)=>x.request_type==='subscription_activation' && x.payload?.subscription==='game-pass' && x.payload?.expiresAt && new Date(x.payload.expiresAt).getTime()>Date.now())
      },
      privacy
    } })
  } catch (error) {
    console.error('GET /api/public-profile failed', error)
    return Response.json({ error: 'Не удалось загрузить профиль' }, { status: 500 })
  }
}
