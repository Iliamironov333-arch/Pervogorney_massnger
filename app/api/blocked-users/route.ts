import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'
export const runtime='edge'
const db=()=>neon(process.env.DATABASE_URL!)
export async function GET(){
 const {data}=await auth.getSession();if(!data?.user)return Response.json({error:'Необходима авторизация'},{status:401})
 try{
  const rows=await db()`SELECT b.blocked_id AS "userId",COALESCE(p.display_name,u.name,'Пользователь') AS name,p.avatar_url AS "avatarUrl",b.created_at AS "blockedAt"
   FROM messenger.user_blocks b LEFT JOIN messenger.profiles p ON p.user_id=b.blocked_id LEFT JOIN neon_auth."user" u ON u.id::text=b.blocked_id
   WHERE b.blocker_id=${data.user.id} ORDER BY b.created_at DESC`
  return Response.json({users:rows})
 }catch(e){console.error('blocked users GET',e);return Response.json({error:'Не удалось загрузить чёрный список'},{status:500})}
}
export async function POST(request:Request){
 const {data}=await auth.getSession();if(!data?.user)return Response.json({error:'Необходима авторизация'},{status:401})
 try{
  const body=await request.json() as {userId?:unknown};const id=typeof body.userId==='string'?body.userId:''
  if(!id||id===data.user.id||id.length>128)return Response.json({error:'Некорректный пользователь'},{status:400})
  const exists=await db()`SELECT 1 FROM neon_auth."user" WHERE id::text=${id} LIMIT 1`
  if(!exists.length)return Response.json({error:'Пользователь не найден'},{status:404})
  await db()`INSERT INTO messenger.user_blocks(blocker_id,blocked_id) VALUES(${data.user.id},${id}) ON CONFLICT DO NOTHING`
  return Response.json({ok:true})
 }catch(e){console.error('blocked users POST',e);return Response.json({error:'Не удалось заблокировать пользователя'},{status:500})}
}
export async function DELETE(request:Request){
 const {data}=await auth.getSession();if(!data?.user)return Response.json({error:'Необходима авторизация'},{status:401})
 try{
  const body=await request.json() as {userId?:unknown};const id=typeof body.userId==='string'?body.userId:''
  if(!id||id.length>128)return Response.json({error:'Некорректный пользователь'},{status:400})
  await db()`DELETE FROM messenger.user_blocks WHERE blocker_id=${data.user.id} AND blocked_id=${id}`
  return Response.json({ok:true})
 }catch(e){console.error('blocked users DELETE',e);return Response.json({error:'Не удалось разблокировать пользователя'},{status:500})}
}
