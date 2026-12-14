import {neon} from '@neondatabase/serverless'
import {auth} from '@/lib/auth/server'
export const runtime='edge'
const db=()=>neon(process.env.DATABASE_URL!)
const validId=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v)
export async function GET(request:Request){
 const {data}=await auth.getSession();if(!data?.user)return Response.json({error:'Необходима авторизация'},{status:401})
 const userId=new URL(request.url).searchParams.get('userId')||data.user.id
 try{
  const plan=await db()`SELECT 1 FROM messenger.user_subscriptions WHERE user_id=${data.user.id} AND plan='plus' AND status IN ('active','grace') AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
  const ownLimit=userId===data.user.id?(plan.length?20:5):20
  if(userId!==data.user.id){const p=await db()`SELECT public_profile FROM messenger.profiles WHERE user_id=${userId} LIMIT 1`;if(!p[0]?.public_profile)return Response.json({error:'Подборки закрыты'},{status:403})}
  const rows=await db()`SELECT h.id::text AS id,h.title,h.cover_url AS "coverUrl",h.created_at AS "createdAt",
    COALESCE((SELECT jsonb_agg(jsonb_build_object('id',s.id::text,'userId',s.author_id,'text',s.body,'caption',s.caption,'createdAt',s.created_at,'media',s.media) ORDER BY hi.added_at DESC)
      FROM messenger.story_highlight_items hi JOIN messenger.stories s ON s.id=hi.story_id WHERE hi.highlight_id=h.id
      AND (s.author_id=${data.user.id} OR s.visibility='everyone' OR (
        s.visibility='contacts' AND EXISTS (
          SELECT 1 FROM messenger.chats c
          JOIN messenger.chat_members mine ON mine.chat_id=c.id AND mine.user_id=${data.user.id}
          JOIN messenger.chat_members author ON author.chat_id=c.id AND author.user_id=s.author_id
          WHERE c.kind='personal'
        )
      ))
      AND NOT EXISTS (SELECT 1 FROM messenger.user_blocks b WHERE
        (b.blocker_id=${data.user.id} AND b.blocked_id=s.author_id) OR
        (b.blocker_id=s.author_id AND b.blocked_id=${data.user.id}))), '[]'::jsonb) AS stories
    FROM messenger.story_highlights h WHERE h.user_id=${userId} ORDER BY h.created_at DESC LIMIT ${ownLimit}`
  return Response.json({highlights:rows})
 }catch(e){console.error('story highlights GET',e);return Response.json({error:'Не удалось загрузить подборки'},{status:500})}
}
export async function POST(request:Request){
 const {data}=await auth.getSession();if(!data?.user)return Response.json({error:'Необходима авторизация'},{status:401})
 try{
  const body=await request.json() as {action?:unknown;title?:unknown;storyIds?:unknown;highlightId?:unknown;storyId?:unknown}
  const sql=db()
  const plan=await sql`SELECT 1 FROM messenger.user_subscriptions WHERE user_id=${data.user.id} AND plan='plus' AND status IN ('active','grace') AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
  const maxHighlights=plan.length?20:5
  const maxItems=plan.length?100:25
  if(body.action==='add'){
   if(!validId(body.highlightId)||!validId(body.storyId))return Response.json({error:'Выберите подборку и историю'},{status:400})
   const own=await sql`SELECT 1 FROM messenger.story_highlights WHERE id=${body.highlightId}::uuid AND user_id=${data.user.id} LIMIT 1`
   const story=await sql`SELECT 1 FROM messenger.stories WHERE id=${body.storyId}::uuid AND author_id=${data.user.id} LIMIT 1`
   if(!own.length||!story.length)return Response.json({error:'История или подборка недоступна'},{status:404})
   const count=await sql`SELECT count(*)::int AS count FROM messenger.story_highlight_items WHERE highlight_id=${body.highlightId}::uuid`
   if(Number(count[0]?.count||0)>=maxItems)return Response.json({error:`На вашем тарифе в подборке может быть не более ${maxItems} историй.`},{status:403})
   await sql`INSERT INTO messenger.story_highlight_items(highlight_id,story_id) VALUES(${body.highlightId}::uuid,${body.storyId}::uuid) ON CONFLICT DO NOTHING`
   return Response.json({ok:true})
  }
  const title=typeof body.title==='string'?body.title.trim().slice(0,40):''
  const rawIds=Array.isArray(body.storyIds)?Array.from(new Set(body.storyIds.filter(validId))) as string[]:[]
  if(rawIds.length>maxItems)return Response.json({error:`На вашем тарифе в подборке может быть не более ${maxItems} историй.`},{status:403})
  const ids=rawIds
  if(title.length<2)return Response.json({error:'Название подборки должно содержать минимум 2 символа'},{status:400})
  if(!ids.length)return Response.json({error:'Добавьте хотя бы одну свою историю'},{status:400})
  const count=await sql`SELECT count(*)::int AS count FROM messenger.story_highlights WHERE user_id=${data.user.id}`
  if(Number(count[0]?.count||0)>=maxHighlights)return Response.json({error:`На вашем тарифе доступно не более ${maxHighlights} подборок.`},{status:403})
  const owned=await sql`SELECT id FROM messenger.stories WHERE author_id=${data.user.id} AND id=ANY(${ids}::uuid[])`
  if(owned.length!==ids.length)return Response.json({error:'В подборку можно добавлять только собственные истории'},{status:403})
  const rows=await sql`INSERT INTO messenger.story_highlights(user_id,title) VALUES(${data.user.id},${title}) RETURNING id::text AS id,title,created_at AS "createdAt"`
  for(const id of ids)await sql`INSERT INTO messenger.story_highlight_items(highlight_id,story_id) VALUES(${rows[0].id}::uuid,${id}::uuid) ON CONFLICT DO NOTHING`
  return Response.json({highlight:{...rows[0],stories:owned.length}},{status:201})
 }catch(e){console.error('story highlights POST',e);return Response.json({error:'Не удалось сохранить подборку'},{status:500})}
}
export async function DELETE(request:Request){
 const {data}=await auth.getSession();if(!data?.user)return Response.json({error:'Необходима авторизация'},{status:401})
 try{const body=await request.json() as {id?:unknown};if(!validId(body.id))return Response.json({error:'Некорректная подборка'},{status:400})
 await db()`DELETE FROM messenger.story_highlights WHERE id=${body.id}::uuid AND user_id=${data.user.id}`;return Response.json({ok:true})
 }catch(e){console.error('story highlights DELETE',e);return Response.json({error:'Не удалось удалить подборку'},{status:500})}
}
