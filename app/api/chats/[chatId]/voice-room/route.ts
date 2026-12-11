import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'
export const runtime='edge'
const db=()=>neon(process.env.DATABASE_URL!)
const validId=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v)
async function user(){const {data}=await auth.getSession();return data?.user??null}

export async function GET(request:Request,context:{params:Promise<{chatId:string}>}){
 const me=await user();if(!me)return Response.json({error:'Необходима авторизация'},{status:401})
 const {chatId}=await context.params;const url=new URL(request.url);const roomId=url.searchParams.get('roomId')||'';const after=Math.max(0,Number(url.searchParams.get('after'))||0)
 if(!validId(roomId))return Response.json({error:'Некорректная комната'},{status:400})
 try{
  const sql=db()
  const member=await sql`SELECT 1 FROM messenger.voice_room_members WHERE room_id=${roomId}::uuid AND user_id=${me.id} LIMIT 1`
  if(!member.length)return Response.json({error:'Вы не состоите в этой голосовой комнате'},{status:403})
  await sql`UPDATE messenger.voice_room_members SET last_seen_at=now() WHERE room_id=${roomId}::uuid AND user_id=${me.id}`
  const [room,participants,events]=await Promise.all([
   sql`SELECT active FROM messenger.voice_rooms WHERE id=${roomId}::uuid AND chat_id=${chatId}::uuid LIMIT 1`,
   sql`SELECT m.user_id AS "userId",m.joined_at AS "joinedAt",COALESCE(p.display_name,u.name,'Участник') AS name,p.avatar_url AS "avatarUrl"
    FROM messenger.voice_room_members m LEFT JOIN messenger.profiles p ON p.user_id=m.user_id LEFT JOIN neon_auth."user" u ON u.id::text=m.user_id
    WHERE m.room_id=${roomId}::uuid AND m.last_seen_at>now()-interval '45 seconds' ORDER BY m.joined_at`,
   sql`SELECT id::text AS id,from_user_id AS "fromUserId",event_type AS type,payload FROM messenger.voice_room_events
    WHERE room_id=${roomId}::uuid AND to_user_id=${me.id} AND id>${after} ORDER BY id ASC LIMIT 100`
  ])
  return Response.json({active:room[0]?.active===true,participants,events})
 }catch(e){console.error('voice room GET',e);return Response.json({error:'Не удалось обновить голосовую комнату'},{status:500})}
}

export async function POST(request:Request,context:{params:Promise<{chatId:string}>}){
 const me=await user();if(!me)return Response.json({error:'Необходима авторизация'},{status:401})
 const {chatId}=await context.params
 try{
  const body=await request.json() as Record<string,unknown>;const sql=db()
  const access=await sql`SELECT c.kind,cm.role FROM messenger.chats c JOIN messenger.chat_members cm ON cm.chat_id=c.id AND cm.user_id=${me.id} WHERE c.id=${chatId}::uuid LIMIT 1`
  if(!access.length||access[0].kind!=='group')return Response.json({error:'Голосовые комнаты доступны в группах'},{status:403})
  if(body.action==='join'){
   let rooms=await sql`SELECT id::text AS id FROM messenger.voice_rooms WHERE chat_id=${chatId}::uuid AND active=true ORDER BY created_at DESC LIMIT 1`
   if(!rooms.length){
    try{rooms=await sql`INSERT INTO messenger.voice_rooms(chat_id,created_by) VALUES(${chatId}::uuid,${me.id}) RETURNING id::text AS id`}
    catch{rooms=await sql`SELECT id::text AS id FROM messenger.voice_rooms WHERE chat_id=${chatId}::uuid AND active=true ORDER BY created_at DESC LIMIT 1`}
   }
   if(!rooms.length)return Response.json({error:'Не удалось создать голосовую комнату'},{status:500})
   await sql`INSERT INTO messenger.voice_room_members(room_id,user_id) VALUES(${rooms[0].id}::uuid,${me.id}) ON CONFLICT(room_id,user_id) DO UPDATE SET last_seen_at=now()`
   const participants=await sql`SELECT m.user_id AS "userId",m.joined_at AS "joinedAt",COALESCE(p.display_name,u.name,'Участник') AS name,p.avatar_url AS "avatarUrl"
    FROM messenger.voice_room_members m LEFT JOIN messenger.profiles p ON p.user_id=m.user_id LEFT JOIN neon_auth."user" u ON u.id::text=m.user_id
    WHERE m.room_id=${rooms[0].id}::uuid AND m.last_seen_at>now()-interval '45 seconds' ORDER BY m.joined_at`
   return Response.json({roomId:rooms[0].id,userId:me.id,participants},{status:201})
  }
  if(body.action==='leave'){
   if(!validId(body.roomId))return Response.json({error:'Некорректная комната'},{status:400})
   await sql`DELETE FROM messenger.voice_room_members WHERE room_id=${body.roomId}::uuid AND user_id=${me.id}`
   const left=await sql`SELECT count(*)::int AS count FROM messenger.voice_room_members WHERE room_id=${body.roomId}::uuid AND last_seen_at>now()-interval '45 seconds'`
   if(Number(left[0]?.count||0)===0)await sql`UPDATE messenger.voice_rooms SET active=false,closed_at=now() WHERE id=${body.roomId}::uuid`
   return Response.json({ok:true})
  }
  if(body.action==='signal'){
   if(!validId(body.roomId)||typeof body.toUserId!=='string'||!['offer','answer','candidate','hangup'].includes(String(body.type)))return Response.json({error:'Некорректный сигнал'},{status:400})
   const sender=await sql`SELECT 1 FROM messenger.voice_room_members WHERE room_id=${body.roomId}::uuid AND user_id=${me.id} LIMIT 1`
   if(!sender.length)return Response.json({error:'Сначала войдите в голосовую комнату'},{status:403})
   const target=await sql`SELECT 1 FROM messenger.voice_room_members WHERE room_id=${body.roomId}::uuid AND user_id=${body.toUserId} LIMIT 1`
   if(!target.length)return Response.json({error:'Участник уже вышел из комнаты'},{status:404})
   const payload=body.payload===undefined?null:JSON.stringify(body.payload)
   if(payload&&payload.length>50000)return Response.json({error:'Сигнал слишком большой'},{status:413})
   await sql`INSERT INTO messenger.voice_room_events(room_id,from_user_id,to_user_id,event_type,payload)
    VALUES(${body.roomId}::uuid,${me.id},${body.toUserId},${String(body.type)},${payload}::jsonb)`
   return Response.json({ok:true})
  }
  return Response.json({error:'Неизвестное действие'},{status:400})
 }catch(e){console.error('voice room POST',e);return Response.json({error:'Не удалось выполнить действие голосовой комнаты'},{status:500})}
}
