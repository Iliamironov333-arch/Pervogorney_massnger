import {neon} from '@neondatabase/serverless'
import {auth} from '@/lib/auth/server'
export const runtime='edge'
const db=()=>neon(process.env.DATABASE_URL!)
async function currentUser(){const {data}=await auth.getSession();return data?.user??null}
async function canManage(id:string){const sql=db();const r=await sql`SELECT role FROM neon_auth."user" WHERE id::text=${id} LIMIT 1`;return r[0]?.role==='owner'||r[0]?.role==='admin'}
export async function GET(){
 const user=await currentUser();if(!user)return Response.json({error:'Необходима авторизация'},{status:401})
 try{const sql=db();const [events,birthdays,leaves]=await Promise.all([
  sql`SELECT id::text,title,description,image_url,starts_at,ends_at,all_day,recurrence FROM messenger.company_events ORDER BY starts_at LIMIT 500`,
  sql`SELECT id::text,name,birth_date::text,description,image_url FROM messenger.company_birthdays ORDER BY EXTRACT(MONTH FROM birth_date),EXTRACT(DAY FROM birth_date)`,
  sql`SELECT r.id::text,COALESCE(p.display_name,u.name,'Сотрудник') name,r.payload->>'startDate' start_date,r.payload->>'endDate' end_date,COALESCE(r.payload->>'reason','') reason FROM messenger.company_requests r LEFT JOIN messenger.profiles p ON p.user_id=r.requester_id LEFT JOIN neon_auth."user" u ON u.id::text=r.requester_id WHERE r.request_type='leave_request' AND r.status='approved' AND r.payload->>'startDate' IS NOT NULL AND r.payload->>'endDate' IS NOT NULL`
 ]);return Response.json({events,birthdays,leaves,canManage:await canManage(user.id)},{headers:{'Cache-Control':'no-store'}})
 }catch(e){console.error(e);return Response.json({error:'Не удалось загрузить календарь'},{status:500})}
}
export async function POST(request:Request){
 const user=await currentUser();if(!user)return Response.json({error:'Необходима авторизация'},{status:401});if(!await canManage(user.id))return Response.json({error:'Только владелец может добавлять записи'},{status:403})
 try{const b=await request.json() as {type?:string;title?:unknown;name?:unknown;description?:unknown;imageUrl?:unknown;startsAt?:unknown;allDay?:unknown;birthDate?:unknown;recurrence?:unknown};const sql=db(),desc=String(b.description||'').trim().slice(0,3000),img=typeof b.imageUrl==='string'&&b.imageUrl.startsWith('https://')?b.imageUrl.slice(0,2048):null
 if(b.type==='birthday'){const name=String(b.name||'').trim().slice(0,120),date=String(b.birthDate||'');if(!name||!/^\d{4}-\d{2}-\d{2}$/.test(date))return Response.json({error:'Укажите имя и дату рождения'},{status:400});const rows=await sql`INSERT INTO messenger.company_birthdays(name,birth_date,description,image_url,created_by) VALUES(${name},${date}::date,${desc},${img},${user.id}) RETURNING id::text,name,birth_date::text,description,image_url`;return Response.json({ok:true,birthday:rows[0]},{status:201})}
 const title=String(b.title||'').trim().slice(0,160),start=new Date(String(b.startsAt||'')),recurrence=['none','weekly','monthly','yearly'].includes(String(b.recurrence))?String(b.recurrence):'none';if(!title||Number.isNaN(start.getTime()))return Response.json({error:'Укажите название и дату мероприятия'},{status:400});const rows=await sql`INSERT INTO messenger.company_events(title,description,image_url,starts_at,all_day,recurrence,created_by) VALUES(${title},${desc},${img},${start.toISOString()},${b.allDay===true},${recurrence},${user.id}) RETURNING id::text,title,description,image_url,starts_at,ends_at,all_day,recurrence`;return Response.json({ok:true,event:rows[0]},{status:201})
 }catch(e){console.error(e);return Response.json({error:'Не удалось сохранить запись'},{status:500})}
}
export async function DELETE(request:Request){
 const user=await currentUser();if(!user)return Response.json({error:'Необходима авторизация'},{status:401});if(!await canManage(user.id))return Response.json({error:'Только владелец может удалять записи'},{status:403});const u=new URL(request.url),id=u.searchParams.get('id')||'',type=u.searchParams.get('type')||'event';if(!/^[0-9a-f-]{36}$/i.test(id))return Response.json({error:'Некорректный идентификатор'},{status:400});const sql=db(),r=type==='birthday'?await sql`DELETE FROM messenger.company_birthdays WHERE id=${id}::uuid RETURNING id`:await sql`DELETE FROM messenger.company_events WHERE id=${id}::uuid RETURNING id`;if(!r.length)return Response.json({error:'Запись не найдена'},{status:404});return Response.json({ok:true})
}
