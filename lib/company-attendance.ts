import { neon } from '@neondatabase/serverless'

const salaries:Record<string,{fruits:number;cups:number;percent:number}>={
 'Разнорабочий':{fruits:3,cups:17,percent:4},
 'Строитель':{fruits:2,cups:13,percent:3},
 'Охранник':{fruits:1,cups:8,percent:2},
 'Разведчик':{fruits:1,cups:4,percent:1},
}
function yektDate(date=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Yekaterinburg',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date)
 const get=(type:string)=>parts.find(p=>p.type===type)?.value||'00'
 return get('year')+'-'+get('month')+'-'+get('day')
}
export async function recordAutomaticWorkdays(env:{DATABASE_URL:string}){
 const sql=neon(env.DATABASE_URL),day=yektDate()
 const employees=await sql`SELECT u.id::text user_id,COALESCE(e.profession,ARRAY['Разнорабочий']::text[]) profession,COALESCE(e.fruits,0)::int fruits,COALESCE(e.cups,0)::int cups,COALESCE(e.work_percent,100)::int work_percent,(u.role='owner') AS is_owner FROM neon_auth."user" u LEFT JOIN messenger.company_employees e ON e.user_id=u.id::text WHERE COALESCE(u.banned,false)=false`
 let recorded=0
 for(const employee of employees){
  const leave=await sql`SELECT id FROM messenger.company_requests WHERE requester_id=${employee.user_id} AND request_type='leave_request' AND status='approved' AND payload->>'startDate'<=${day} AND payload->>'endDate'>=${day} LIMIT 1`
  if(leave.length)continue
  const professions=(employee.profession as string[]|undefined)||['Разнорабочий']
  const calculated=professions.reduce((sum,name)=>{const item=salaries[name];return item?{fruits:sum.fruits+item.fruits,cups:sum.cups+item.cups,percent:sum.percent+item.percent}:sum},{fruits:0,cups:0,percent:0})
  const income=employee.is_owner?{...calculated,cups:0,percent:0}:calculated
  const inserted=await sql`INSERT INTO messenger.company_workdays(user_id,work_date,status,fruits_delta,cups_delta,percent_delta) VALUES(${employee.user_id},${day}::date,'auto_worked',${income.fruits},${income.cups},${income.percent}) ON CONFLICT(user_id,work_date) DO NOTHING RETURNING user_id`
  if(!inserted.length)continue
  await sql`INSERT INTO messenger.company_employees(user_id,profession,fruits,cups,work_percent) VALUES(${employee.user_id},${professions},${Number(employee.fruits)+income.fruits},${Number(employee.cups)+income.cups},LEAST(100,${Number(employee.work_percent)+income.percent})) ON CONFLICT(user_id) DO UPDATE SET fruits=EXCLUDED.fruits,cups=EXCLUDED.cups,work_percent=EXCLUDED.work_percent,updated_at=now()`
  await sql`INSERT INTO messenger.company_ledger(user_id,entry_type,fruits_delta,cups_delta,percent_delta,note) VALUES(${employee.user_id},'salary',${income.fruits},${income.cups},${income.percent},'Рабочий день автоматически зафиксирован')`
  recorded++
 }
 return {date:day,recorded}
}
