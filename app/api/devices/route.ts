import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'
export const runtime='edge'
const db=()=>neon(process.env.DATABASE_URL!)
export async function GET(){
 const {data}=await auth.getSession();if(!data?.user)return Response.json({error:'Необходима авторизация'},{status:401})
 try{
  const currentId=(data.session as any)?.id
  const rows=await db()`SELECT id::text AS id,"createdAt" AS "createdAt","updatedAt" AS "updatedAt","expiresAt" AS "expiresAt","userAgent" AS "userAgent"
   FROM neon_auth.session WHERE "userId"=${data.user.id}::uuid AND "expiresAt">now() ORDER BY "createdAt" DESC`
  return Response.json({devices:rows.map((row:any)=>({...row,current:row.id===currentId}))})
 }catch(e){console.error('devices GET',e);return Response.json({error:'Не удалось загрузить сеансы'},{status:500})}
}
export async function DELETE(request:Request){
 const {data}=await auth.getSession();if(!data?.user)return Response.json({error:'Необходима авторизация'},{status:401})
 try{
  const body=await request.json() as {sessionId?:unknown};const id=typeof body.sessionId==='string'?body.sessionId:''
  if(!id)return Response.json({error:'Не выбран сеанс'},{status:400})
  const currentId=(data.session as any)?.id
  if(!currentId)return Response.json({error:'Не удалось безопасно определить текущий сеанс. Обновите страницу и попробуйте снова.'},{status:409})
  if(id===currentId)return Response.json({error:'Текущий сеанс нельзя завершить отсюда. Используйте кнопку выхода.'},{status:400})
  const rows=await db()`DELETE FROM neon_auth.session WHERE id=${id}::uuid AND "userId"=${data.user.id}::uuid RETURNING id`
  return Response.json({ok:true,revoked:rows.length>0})
 }catch(e){console.error('devices DELETE',e);return Response.json({error:'Не удалось завершить сеанс'},{status:500})}
}
