import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime='edge'
const database=()=>neon(process.env.DATABASE_URL!)
const allowed=new Set(['offer','answer','candidate','reject','hangup'])

export async function GET(request:Request,context:{params:Promise<{callId:string}>}) {
  const {data:session}=await auth.getSession()
  if(!session?.user) return Response.json({error:'Unauthorized'},{status:401})
  const {callId}=await context.params
  try {
    const sql=database()
    const call=await sql`SELECT caller_id,callee_id,status FROM messenger.calls WHERE id=${callId}::uuid LIMIT 1`
    if(!call.length||![call[0].caller_id,call[0].callee_id].includes(session.user.id)) return Response.json({error:'Call not found'},{status:404})
    const after=Math.max(0,Number(new URL(request.url).searchParams.get('after'))||0)
    const events=await sql`SELECT id,sender_id AS "senderId",event_type AS type,payload FROM messenger.call_events WHERE call_id=${callId}::uuid AND recipient_id=${session.user.id} AND id>${after} ORDER BY id ASC LIMIT 100`
    return Response.json({events,status:call[0].status})
  } catch(error) {
    console.error('GET call events failed',error)
    return Response.json({error:'Не удалось получить события звонка'},{status:500})
  }
}

export async function POST(request:Request,context:{params:Promise<{callId:string}>}) {
  const {data:session}=await auth.getSession()
  if(!session?.user) return Response.json({error:'Unauthorized'},{status:401})
  const {callId}=await context.params
  try {
    const body=await request.json() as {type?:unknown;payload?:unknown}
    if(typeof body.type!=='string'||!allowed.has(body.type)) return Response.json({error:'Недопустимое событие'},{status:400})
    const sql=database()
    const calls=await sql`SELECT caller_id,callee_id,status FROM messenger.calls WHERE id=${callId}::uuid LIMIT 1`
    if(!calls.length||![calls[0].caller_id,calls[0].callee_id].includes(session.user.id)) return Response.json({error:'Call not found'},{status:404})
    if(['ended','rejected','missed'].includes(String(calls[0].status))) return Response.json({error:'Звонок уже завершён'},{status:409})
    const recipientId=calls[0].caller_id===session.user.id?calls[0].callee_id:calls[0].caller_id
    const payload=body.payload===undefined?null:JSON.stringify(body.payload)
    if(payload&&payload.length>12000) return Response.json({error:'Слишком большой сигнал'},{status:413})
    const event=await sql`INSERT INTO messenger.call_events(call_id,sender_id,recipient_id,event_type,payload) VALUES(${callId}::uuid,${session.user.id},${recipientId},${body.type},${payload}::jsonb) RETURNING id`
    if(body.type==='answer') await sql`UPDATE messenger.calls SET status='active' WHERE id=${callId}::uuid AND status='ringing'`
    if(body.type==='reject') await sql`UPDATE messenger.calls SET status='rejected',ended_at=now() WHERE id=${callId}::uuid`
    if(body.type==='hangup') await sql`UPDATE messenger.calls SET status='ended',ended_at=now() WHERE id=${callId}::uuid`
    return Response.json({id:event[0].id})
  } catch(error) {
    console.error('POST call event failed',error)
    return Response.json({error:'Не удалось передать сигнал звонка'},{status:500})
  }
}
