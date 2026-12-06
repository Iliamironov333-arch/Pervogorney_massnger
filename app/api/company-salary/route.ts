import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime='edge'
const db=()=>neon(process.env.DATABASE_URL!)
export async function GET(){
 const {data}=await auth.getSession()
 if(!data?.user)return Response.json({error:'Необходима авторизация'},{status:401})
 const userId=data.user.id,s=db()
 const [employee,history,month]=await Promise.all([
  s`SELECT COALESCE(e.work_percent,100)::int work_percent,COALESCE(e.cups,0)::int cups,COALESCE(e.emeralds,0)::int emeralds,COALESCE(e.fruits,0)::int fruits,COALESCE(e.profession,ARRAY['Разнорабочий']::text[]) profession FROM messenger.company_employees e WHERE e.user_id=${userId}`,
  s`SELECT id,entry_type,fruits_delta,cups_delta,percent_delta,note,created_at FROM messenger.company_ledger WHERE user_id=${userId} ORDER BY created_at DESC`,
  s`SELECT COUNT(*) FILTER(WHERE status IN ('worked','auto_worked'))::int working_days,COUNT(*) FILTER(WHERE status='leave')::int leave_days FROM messenger.company_workdays WHERE user_id=${userId} AND work_date>=date_trunc('month',now() AT TIME ZONE 'Asia/Yekaterinburg')::date AND work_date<(date_trunc('month',now() AT TIME ZONE 'Asia/Yekaterinburg')+interval '1 month')::date`
 ])
 const requests=await s`SELECT id::text,status,payload,created_at FROM messenger.company_requests WHERE requester_id=${userId} AND request_type='leave_request' ORDER BY created_at DESC LIMIT 20`
 return Response.json({employee:employee[0]||{work_percent:100,cups:0,emeralds:0,fruits:0,profession:['Разнорабочий']},history,month:month[0]||{working_days:0,leave_days:0},leaveRequests:requests})
}
export async function POST(request:Request){
 const {data}=await auth.getSession()
 if(!data?.user)return Response.json({error:'Необходима авторизация'},{status:401})
 try{
  const b=await request.json() as {startDate?:string;endDate?:string;reason?:string}
  const start=String(b.startDate||''),end=String(b.endDate||''),reason=String(b.reason||'').trim().slice(0,1000)
  const valid=(v:string)=>/^\\d{4}-\\d{2}-\\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+'T00:00:00Z'))
  if(!valid(start)||!valid(end)||end<start||!reason)return Response.json({error:'Укажите корректные даты и причину отпуска'},{status:400})
  const days=Math.round((Date.parse(end+'T00:00:00Z')-Date.parse(start+'T00:00:00Z'))/86400000)+1
  if(days>31)return Response.json({error:'Одна заявка может быть максимум на 31 день'},{status:400})
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Yekaterinburg',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
  if(start<today)return Response.json({error:'Дата начала отпуска не может быть в прошлом'},{status:400})
  const s=db()
  const overlap=await s`SELECT id FROM messenger.company_requests WHERE requester_id=${data.user.id} AND request_type='leave_request' AND status IN ('pending','approved') AND payload->>'startDate'<=${end} AND payload->>'endDate'>=${start} LIMIT 1`
  if(overlap.length)return Response.json({error:'На эти даты уже есть заявка или одобренный отпуск'},{status:409})
  const payload=JSON.stringify({startDate:start,endDate:end,days,reason})
  const rows=await s`INSERT INTO messenger.company_requests(requester_id,request_type,payload) VALUES(${data.user.id},'leave_request',${payload}::jsonb) RETURNING id::text`
  return Response.json({ok:true,id:rows[0].id,days},{status:201})
 }catch(error){console.error('Leave request failed',error);return Response.json({error:'Не удалось отправить заявку'},{status:500})}
}
