import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'
export const runtime='edge'
const db=()=>neon(process.env.DATABASE_URL!)
async function me(){const {data}=await auth.getSession();return data?.user??null}
async function isOwner(id:string){const s=db();const r=await s`SELECT role FROM neon_auth."user" WHERE id::text=${id} LIMIT 1`;return r[0]?.role==='owner'||r[0]?.role==='admin'}
export async function GET(){
 const u=await me();if(!u)return Response.json({error:'Необходима авторизация'},{status:401})
 const s=db(),admin=await isOwner(u.id)
 await s`UPDATE messenger.company_task_assignments a SET status='overdue' FROM messenger.company_tasks t WHERE a.task_id=t.id AND a.status IN ('active','rejected') AND t.due_at<now()`
 const [tasks,queue,employees,extraResults,feed]=await Promise.all([
  s`SELECT a.id assignment_id,a.status assignment_status,a.submitted_at,a.submission_description,a.submission_image_url,a.review_note,t.*,
   COALESCE((SELECT json_agg(json_build_object('user_id',aa.user_id,'name',COALESCE(pp.display_name,uu.name,'Сотрудник'))) FROM messenger.company_task_assignments aa LEFT JOIN messenger.profiles pp ON pp.user_id=aa.user_id LEFT JOIN neon_auth."user" uu ON uu.id::text=aa.user_id WHERE aa.task_id=t.id),'[]'::json) participants
   FROM messenger.company_task_assignments a JOIN messenger.company_tasks t ON t.id=a.task_id WHERE a.user_id=${u.id} ORDER BY t.due_at`,
  admin?s`SELECT DISTINCT ON (a.task_id) a.id assignment_id,a.task_id,a.status assignment_status,a.submitted_at,a.submission_description,a.submission_image_url,t.title,t.description,t.extra_rewards,t.tokens_reward,t.due_at,
   COALESCE(p.display_name,u.name,'Сотрудник') employee_name,
   COALESCE((SELECT json_agg(json_build_object('user_id',aa.user_id,'name',COALESCE(pp.display_name,uu.name,'Сотрудник'))) FROM messenger.company_task_assignments aa LEFT JOIN messenger.profiles pp ON pp.user_id=aa.user_id LEFT JOIN neon_auth."user" uu ON uu.id::text=aa.user_id WHERE aa.task_id=t.id),'[]'::json) participants
   FROM messenger.company_task_assignments a JOIN messenger.company_tasks t ON t.id=a.task_id
   LEFT JOIN messenger.profiles p ON p.user_id=a.user_id LEFT JOIN neon_auth."user" u ON u.id::text=a.user_id
   WHERE a.status='submitted' ORDER BY a.task_id,a.submitted_at`:Promise.resolve([]),
  admin?s`SELECT u.id::text user_id,COALESCE(p.display_name,u.name,'Сотрудник') name,COALESCE(e.profession,ARRAY['Разнорабочий']::text[]) profession FROM neon_auth."user" u LEFT JOIN messenger.profiles p ON p.user_id=u.id::text LEFT JOIN messenger.company_employees e ON e.user_id=u.id::text WHERE COALESCE(u.banned,false)=false AND u.role<>'owner' ORDER BY name`:Promise.resolve([]),
  admin?s`SELECT x.*,COALESCE(p.display_name,u.name,'Сотрудник') employee_name FROM messenger.company_task_extra_results x LEFT JOIN messenger.profiles p ON p.user_id=x.user_id LEFT JOIN neon_auth."user" u ON u.id::text=x.user_id WHERE x.status='pending' ORDER BY x.created_at`:s`SELECT * FROM messenger.company_task_extra_results WHERE user_id=${u.id} ORDER BY created_at DESC`,
  s`SELECT * FROM (
   SELECT 'task'::text event_kind,a.id::text event_id,a.status event_status,t.title,COALESCE(a.submission_description,t.description,'') description,a.submission_image_url image_url,COALESCE(p.display_name,u.name,'Сотрудник') employee_name,COALESCE(a.reviewed_at,t.due_at,a.created_at) event_at,a.review_note
   FROM messenger.company_task_assignments a JOIN messenger.company_tasks t ON t.id=a.task_id LEFT JOIN messenger.profiles p ON p.user_id=a.user_id LEFT JOIN neon_auth."user" u ON u.id::text=a.user_id
   WHERE a.status IN ('completed','overdue','rejected')
   UNION ALL
   SELECT 'extra'::text,x.id::text,x.status,x.title,x.description,x.image_url,COALESCE(p.display_name,u.name,'Сотрудник'),x.created_at,x.review_note
   FROM messenger.company_task_extra_results x LEFT JOIN messenger.profiles p ON p.user_id=x.user_id LEFT JOIN neon_auth."user" u ON u.id::text=x.user_id
  ) activity ORDER BY event_at DESC`
 ])
 return Response.json({tasks,queue,employees,extraResults,feed,isOwner:admin,currentUserId:u.id})
}
export async function POST(req:Request){
 const u=await me();if(!u)return Response.json({error:'Необходима авторизация'},{status:401})
 const b=await req.json() as any,s=db()
 if(b.type==='submit'){
  const id=String(b.assignmentId||''),description=String(b.description||'').trim().slice(0,3000),image=typeof b.imageUrl==='string'&&b.imageUrl.startsWith('https://')?b.imageUrl:null
  const own=await s`SELECT a.task_id FROM messenger.company_task_assignments a JOIN messenger.company_tasks t ON t.id=a.task_id WHERE a.id=${id}::uuid AND a.user_id=${u.id} AND a.status IN ('active','rejected') AND t.due_at>now() LIMIT 1`
  if(!own.length)return Response.json({error:'Задача недоступна или уже отправлена на проверку'},{status:404})
  const r=await s`UPDATE messenger.company_task_assignments SET status='submitted',submitted_at=now(),submission_description=${description},submission_image_url=${image},review_note='' WHERE task_id=${own[0].task_id} AND status IN ('active','rejected') RETURNING id`
  return r.length?Response.json({ok:true,participantsSubmitted:r.length}):Response.json({error:'Отчёт уже отправлен'},{status:409})
 }
 if(b.type==='extra_result'){
  const title=String(b.title||'').trim().slice(0,160),description=String(b.description||'').trim().slice(0,3000),image=typeof b.imageUrl==='string'&&b.imageUrl.startsWith('https://')?b.imageUrl:null
  if(!title||(!description&&!image))return Response.json({error:'Добавьте название и описание или фотографию результата'},{status:400})
  await s`INSERT INTO messenger.company_task_extra_results(user_id,title,description,image_url) VALUES(${u.id},${title},${description},${image})`
  return Response.json({ok:true})
 }
 if(!await isOwner(u.id))return Response.json({error:'Только владелец может выполнять это действие'},{status:403})
 if(b.type==='create'){
  const title=String(b.title||'').trim().slice(0,160),description=String(b.description||'').trim().slice(0,4000)
  const professions=Array.isArray(b.professions)?[...new Set(b.professions.map(String))].filter((x:string)=>['Разведчик','Охранник','Строитель','Разнорабочий'].includes(x)):[]
  const due=new Date(Date.now()+24*60*60*1000),tokens=Math.floor(Number(b.tokensReward)||0)
  if(!title||!description||!professions.length||tokens<0||tokens>1000000)return Response.json({error:'Заполните название, описание, профессии и количество Tokens'},{status:400})
  const rewards={cups:Math.max(0,Math.floor(Number(b.rewards?.cups)||0)),percent:Math.max(0,Math.floor(Number(b.rewards?.percent)||0)),emeralds:Math.max(0,Math.floor(Number(b.rewards?.emeralds)||0))}
  const people=await s`SELECT u.id::text user_id,COALESCE(e.profession,ARRAY['Разнорабочий']::text[]) profession FROM neon_auth."user" u LEFT JOIN messenger.company_employees e ON e.user_id=u.id::text WHERE COALESCE(u.banned,false)=false AND u.role<>'owner'`
  const ids=people.filter((person:any)=>{const ps=person.profession as string[];if(ps.includes('Разнорабочий'))return true;return ps.some((p:string)=>professions.includes(p)&&p!=='Разнорабочий')}).map((x:any)=>String(x.user_id))
  if(!ids.length)return Response.json({error:'Среди сотрудников пока нет пользователей с выбранными профессиями'},{status:400})
  const t=await s`INSERT INTO messenger.company_tasks(title,description,profession,is_shared,shared_with,due_at,extra_rewards,tokens_reward,created_by)
   VALUES(${title},${description},${professions},${ids.length>1},${ids},${due.toISOString()},${JSON.stringify(rewards)}::jsonb,${tokens},${u.id}) RETURNING id`
  for(const id of ids)await s`INSERT INTO messenger.company_task_assignments(task_id,user_id) VALUES(${t[0].id},${id}) ON CONFLICT DO NOTHING`
  return Response.json({ok:true,id:t[0].id,assignedCount:ids.length})
 }
 if(b.type==='review'){
  const id=String(b.assignmentId||''),decision=b.decision
  if(!id||!['approve','reject'].includes(decision))return Response.json({error:'Некорректное решение'},{status:400})
  const r=await s`SELECT messenger.review_company_task(${id}::uuid,${decision},${u.id}) AS changed`
  if(decision==='approve'&&!Number(r[0]?.changed))return Response.json({error:'Заявка уже рассмотрена'},{status:404})
  return Response.json({ok:true,awardedParticipants:Number(r[0]?.changed||0)})
 }
 if(b.type==='review_extra'){
  const id=String(b.id||''),decision=b.decision
  if(!id||!['approve','reject'].includes(decision))return Response.json({error:'Некорректное решение'},{status:400})
  const r=await s`UPDATE messenger.company_task_extra_results SET status=${decision==='approve'?'approved':'rejected'},reviewed_at=now(),reviewed_by=${u.id},review_note=${String(b.note||'').trim().slice(0,1000)} WHERE id=${id}::uuid AND status='pending' RETURNING id`
  return r.length?Response.json({ok:true}):Response.json({error:'Результат уже рассмотрен'},{status:404})
 }
 return Response.json({error:'Неизвестное действие'},{status:400})
}
