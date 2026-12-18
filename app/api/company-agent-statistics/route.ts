import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)
const clamp = (n:number) => Math.max(0, Math.min(100, Math.round(n)))

function evaluate(row:any) {
  const assigned = Number(row.assigned || 0), completed = Number(row.completed || 0)
  const fines = Number(row.fines || 0), currentSalary = Number(row.current_salary || 0), previousSalary = Number(row.previous_salary || 0)
  const taskScore = assigned ? clamp(completed / assigned * 100) : null
  const fineScore = clamp(100 - fines * 20)
  const salaryScore = previousSalary > 0 ? clamp(50 + ((currentSalary - previousSalary) / Math.abs(previousSalary)) * 50) : currentSalary > 0 ? 100 : null
  const criteria = [
    { id:'group_activity', title:'Активность в группе', score:null, status:'Ожидает определения правил', detail:'Критерий будет включён после согласования правил активности.' },
    { id:'tasks', title:'Выполнение заданий', score:taskScore, status:taskScore===null?'Недостаточно данных':'Рассчитано по заданиям за 30 дней', detail:assigned ? `${completed} из ${assigned} заданий завершено` : 'За период не было назначенных заданий.' },
    { id:'fines', title:'Отсутствие штрафов', score:fineScore, status:'Рассчитано за 30 дней', detail:fines ? `Новых штрафов за период: ${fines}` : 'За последние 30 дней штрафов нет.' },
    { id:'salary', title:'Динамика зарплаты', score:salaryScore, status:salaryScore===null?'Недостаточно данных':'Сравнение с предыдущей неделей', detail:`Эта неделя: ${currentSalary} п.п.; прошлая: ${previousSalary} п.п.` },
  ]
  const weighted = [{score:taskScore,weight:0.4},{score:fineScore,weight:0.3},{score:salaryScore,weight:0.3}].filter(x=>x.score!==null)
  const totalWeight = weighted.reduce((sum,x)=>sum+x.weight,0)
  // Пока нет достаточных данных по двум критериям, показываем нейтральную середину шкалы.
  const overall = weighted.length >= 2 && totalWeight ? clamp(weighted.reduce((sum,x)=>sum+(x.score as number)*x.weight,0)/totalWeight) : 50
  return { overall, criteria, assigned, completed, fines, currentSalary, previousSalary }
}

export async function GET() {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error:'Необходима авторизация' }, { status:401 })
  try {
    const sql = db()
    const rows = await sql`
      SELECT u.id::text AS user_id, u.role,
        COALESCE(NULLIF(p.display_name,''),u.name,'Сотрудник') AS name, p.avatar_url,
        COUNT(a.id) FILTER (WHERE a.created_at >= now()-interval '30 days')::int AS assigned,
        COUNT(a.id) FILTER (WHERE a.created_at >= now()-interval '30 days' AND a.status='completed')::int AS completed,
        (SELECT COUNT(*)::int FROM messenger.company_ledger l WHERE l.user_id=u.id::text AND (l.entry_type='fine' OR l.note ILIKE '%штраф%') AND l.created_at >= now()-interval '30 days') AS fines,
        (SELECT COALESCE(SUM(l.percent_delta),0)::int FROM messenger.company_ledger l WHERE l.user_id=u.id::text AND l.created_at >= (date_trunc('week',now() AT TIME ZONE 'Asia/Yekaterinburg')) AT TIME ZONE 'Asia/Yekaterinburg') AS current_salary,
        (SELECT COALESCE(SUM(l.percent_delta),0)::int FROM messenger.company_ledger l WHERE l.user_id=u.id::text AND l.created_at >= (date_trunc('week',now() AT TIME ZONE 'Asia/Yekaterinburg')-interval '1 week') AT TIME ZONE 'Asia/Yekaterinburg' AND l.created_at < (date_trunc('week',now() AT TIME ZONE 'Asia/Yekaterinburg')) AT TIME ZONE 'Asia/Yekaterinburg') AS previous_salary
      FROM neon_auth."user" u
      LEFT JOIN messenger.profiles p ON p.user_id=u.id::text
      LEFT JOIN messenger.company_task_assignments a ON a.user_id=u.id::text
      WHERE COALESCE(u.banned,false)=false
      GROUP BY u.id,p.display_name,p.avatar_url,u.name,u.role ORDER BY name
    `
    const people = rows.map((row:any) => ({ userId:String(row.user_id), name:row.name, avatarUrl:row.avatar_url||null, isOwner:row.role==='owner', ...evaluate(row) }))
    const mine = people.find((person:any)=>person.userId===data.user.id)
    if (!mine) return Response.json({error:'Профиль сотрудника не найден'},{status:404})
    const isOwner = mine.isOwner
    const employees = people.filter((person:any)=>!person.isOwner)
    await Promise.all(people.filter((p:any)=>!p.isOwner && p.overall!==null).map((p:any)=>sql`
      INSERT INTO messenger.company_agent_score_daily(user_id,score_date,score,criteria)
      VALUES(${p.userId},(now() AT TIME ZONE 'Asia/Yekaterinburg')::date,${p.overall},${JSON.stringify(p.criteria)}::jsonb)
      ON CONFLICT(user_id,score_date) DO UPDATE SET score=EXCLUDED.score,criteria=EXCLUDED.criteria,updated_at=now()
    `))
    const [companyHistory, ownHistory, totalTasksRows, totalFinesRows] = await Promise.all([
      sql`SELECT score_date::text,AVG(score)::int AS score FROM messenger.company_agent_score_daily WHERE user_id <> 'company-average' AND score_date >= (now() AT TIME ZONE 'Asia/Yekaterinburg')::date-29 GROUP BY score_date ORDER BY score_date`,
      sql`SELECT score_date::text,score FROM messenger.company_agent_score_daily WHERE user_id=${data.user.id} AND score_date >= (now() AT TIME ZONE 'Asia/Yekaterinburg')::date-29 ORDER BY score_date`,
      sql`SELECT COUNT(*)::int AS n FROM messenger.company_task_assignments WHERE user_id=${data.user.id}`,
      sql`SELECT COUNT(*)::int AS n FROM messenger.company_ledger WHERE user_id=${data.user.id} AND (entry_type='fine' OR note ILIKE '%штраф%')`
    ])
    return Response.json({
      mine:{...mine,overall:isOwner?'∞':mine.overall}, criteria:mine.criteria,
      chart:isOwner?companyHistory:ownHistory,
      employees:employees.map((p:any)=>({...p,overall:p.overall===null?'—':p.overall})),
      totals:{tasks:Number(totalTasksRows[0]?.n||0),fines:Number(totalFinesRows[0]?.n||0),messages:0},
      chartScope:isOwner?'company':'personal'
    },{headers:{'Cache-Control':'no-store'}})
  } catch(error) {
    console.error('Agent statistics failed',error)
    return Response.json({error:'Не удалось рассчитать статистику Agent'},{status:500})
  }
}
