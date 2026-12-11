import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'
export const runtime='edge'
const db=()=>neon(process.env.DATABASE_URL!)
export async function GET(request:Request){
 const {data}=await auth.getSession();if(!data?.user)return Response.json({error:'Необходима авторизация'},{status:401})
 const userId=new URL(request.url).searchParams.get('userId')||data.user.id
 try{
  if(userId!==data.user.id){
   const allowed=await db()`SELECT public_profile FROM messenger.profiles WHERE user_id=${userId} LIMIT 1`
   if(!allowed[0]?.public_profile)return Response.json({error:'Галерея закрыта'},{status:403})
  }
  const rows=await db()`SELECT id::text AS id,media_url AS "mediaUrl",media_type AS "mediaType",caption,created_at AS "createdAt"
   FROM messenger.profile_gallery WHERE user_id=${userId} ORDER BY created_at DESC LIMIT 30`
  return Response.json({items:rows})
 }catch(e){console.error('gallery GET',e);return Response.json({error:'Не удалось загрузить галерею'},{status:500})}
}
export async function POST(request:Request){
 const {data}=await auth.getSession();if(!data?.user)return Response.json({error:'Необходима авторизация'},{status:401})
 try{
  const body=await request.json() as {mediaUrl?:unknown;mediaType?:unknown;caption?:unknown}
  const url=typeof body.mediaUrl==='string'?body.mediaUrl:'';const type=body.mediaType==='video'?'video':'image';const caption=typeof body.caption==='string'?body.caption.trim().slice(0,120):''
  let parsed:URL;try{parsed=new URL(url)}catch{return Response.json({error:'Некорректная ссылка на медиа'},{status:400})}
  if(parsed.protocol!=='https:'||parsed.hostname!=='res.cloudinary.com'||!parsed.pathname.includes(`pervogorny-messenger/${data.user.id}/`))return Response.json({error:'Медиа должно быть загружено в ваш профиль через Cloudinary'},{status:400})
  const count=await db()`SELECT count(*)::int AS count FROM messenger.profile_gallery WHERE user_id=${data.user.id}`
  if(Number(count[0]?.count||0)>=30)return Response.json({error:'В галерее может быть не более 30 материалов'},{status:400})
  const rows=await db()`INSERT INTO messenger.profile_gallery(user_id,media_url,media_type,caption) VALUES(${data.user.id},${url},${type},${caption}) RETURNING id::text AS id,media_url AS "mediaUrl",media_type AS "mediaType",caption,created_at AS "createdAt"`
  return Response.json({item:rows[0]},{status:201})
 }catch(e){console.error('gallery POST',e);return Response.json({error:'Не удалось добавить материал'},{status:500})}
}
export async function DELETE(request:Request){
 const {data}=await auth.getSession();if(!data?.user)return Response.json({error:'Необходима авторизация'},{status:401})
 try{const body=await request.json() as {id?:unknown};if(typeof body.id!=='string')return Response.json({error:'Не выбран материал'},{status:400})
 await db()`DELETE FROM messenger.profile_gallery WHERE id=${body.id}::uuid AND user_id=${data.user.id}`;return Response.json({ok:true})
 }catch(e){console.error('gallery DELETE',e);return Response.json({error:'Не удалось удалить материал'},{status:500})}
}
