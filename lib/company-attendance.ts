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
 const employees=await sql`SELECT user_id,profession,fruits,cups,work_percent FROM messenger.company_employees`
 let recorded=0
 for(const employee of employees){
  const leave=await sql`SELECT id FROM messenger.company_requests WHERE requester_id=${employee.user_id} AND request_type='leave_request' AND status='approved' AND payload->>'startDate'<=${day} AND payload->>'endDate'>=${day} LIMIT 1`
  if(leave.length)continue
  const professions=(employee.profession as string[]|undefined)||['Разнорабочий']
  const income=professions.reduce((sum,name)=>{const item=salaries[name];return item?{fruits:sum.fruits+item.fruits,cups:sum.cups+item.cups,percent:sum.percent+item.percent}:sum},{fruits:0,cups:0,percent:0})
  const inserted=await sql`INSERT INTO messenger.company_workdays(user_id,work_date,status,fruits_delta,cups_delta,percent_delta) VALUES(${employee.user_id},${day}::date,'auto_worked',${income.fruits},${income.cups},${income.percent}) ON CONFLICT(user_id,work_date) DO NOTHING RETURNING user_id`
  if(!inserted.length)continue
  await sql`UPDATE messenger.company_employees SET fruits=fruits+${income.fruits},cups=cups+${income.cups},work_percent=LEAST(100,work_percent+${income.percent}),updated_at=now() WHERE user_id=${employee.user_id}`
  await sql`INSERT INTO messenger.company_ledger(user_id,entry_type,fruits_delta,cups_delta,percent_delta,note) VALUES(${employee.user_id},'salary',${income.fruits},${income.cups},${income.percent},'Рабочий день автоматически зафиксирован')`
  recorded++
 }
 return {date:day,recorded}
}
