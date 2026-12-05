import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const database = () => neon(process.env.DATABASE_URL!)

async function authorizedMember(chatId:string,userId:string) {
  const rows=await database()`SELECT 1 FROM messenger.chat_members WHERE chat_id=${chatId}::uuid AND user_id=${userId} LIMIT 1`
  return rows.length>0
}

export async function GET(request:Request,context:{params:Promise<{chatId:string}>}) {
  const {data:session}=await auth.getSession()
  if(!session?.user) return Response.json({error:'Unauthorized'},{status:401})
  const {chatId}=await context.params
  try {
    if(!(await authorizedMember(chatId,session.user.id))) return Response.json({error:'Chat not found'},{status:404})
    const limit=Math.min(100,Math.max(1,Number(new URL(request.url).searchParams.get('limit'))||50))
    const sql=database()
    const rows=await sql`
      SELECT m.id::text AS id,m.author_id AS "authorId",m.body AS text,
        to_char(m.created_at AT TIME ZONE 'UTC','HH24:MI') AS time,
        m.reply_to_id::text AS "replyToId",(m.edited_at IS NOT NULL) AS edited,
        COALESCE(p.display_name,u.name,'Пользователь') AS "authorName"
      FROM messenger.messages m LEFT JOIN neon_auth."user" u ON u.id::text=m.author_id
      LEFT JOIN messenger.profiles p ON p.user_id=m.author_id
      WHERE m.chat_id=${chatId}::uuid AND m.deleted_at IS NULL
      ORDER BY m.created_at DESC LIMIT ${limit}
    `
    await sql`UPDATE messenger.chat_members SET last_read_at=now() WHERE chat_id=${chatId}::uuid AND user_id=${session.user.id}`
    return Response.json({messages:rows.reverse()})
  } catch(error) {
    console.error('GET chat messages failed',error)
    return Response.json({error:'Не удалось загрузить сообщения'},{status:500})
  }
}

export async function POST(request:Request,context:{params:Promise<{chatId:string}>}) {
  const {data:session}=await auth.getSession()
  if(!session?.user) return Response.json({error:'Unauthorized'},{status:401})
  const {chatId}=await context.params
  try {
    if(!(await authorizedMember(chatId,session.user.id))) return Response.json({error:'Chat not found'},{status:404})
    const body=await request.json() as {text?:unknown;replyToId?:unknown}
    const text=typeof body.text==='string'?body.text.trim():''
    const replyToId=typeof body.replyToId==='string'?body.replyToId:null
    if(!text||text.length>4000) return Response.json({error:'Сообщение должно содержать от 1 до 4000 символов'},{status:400})
    const sql=database()
    if(replyToId) {
      const parent=await sql`SELECT 1 FROM messenger.messages WHERE id=${replyToId}::uuid AND chat_id=${chatId}::uuid AND deleted_at IS NULL LIMIT 1`
      if(!parent.length) return Response.json({error:'Сообщение для ответа не найдено'},{status:400})
    }
    const rows=await sql`
      INSERT INTO messenger.messages(chat_id,author_id,body,reply_to_id)
      VALUES(${chatId}::uuid,${session.user.id},${text},${replyToId}::uuid)
      RETURNING id::text AS id,author_id AS "authorId",body AS text,
        to_char(created_at AT TIME ZONE 'UTC','HH24:MI') AS time,reply_to_id::text AS "replyToId"
    `
    await sql`UPDATE messenger.chats SET updated_at=now() WHERE id=${chatId}::uuid`
    await sql`UPDATE messenger.chat_members SET last_read_at=now() WHERE chat_id=${chatId}::uuid AND user_id=${session.user.id}`
    return Response.json({message:{...rows[0],status:'sent'}},{status:201})
  } catch(error) {
    console.error('POST chat message failed',error)
    return Response.json({error:'Не удалось сохранить сообщение'},{status:500})
  }
}

export async function DELETE(request:Request,context:{params:Promise<{chatId:string}>}) {
  const {data:session}=await auth.getSession()
  if(!session?.user) return Response.json({error:'Unauthorized'},{status:401})
  const {chatId}=await context.params
  try {
    if(!(await authorizedMember(chatId,session.user.id))) return Response.json({error:'Chat not found'},{status:404})
    const body=await request.json() as {ids?:unknown}
    const ids=Array.isArray(body.ids)?body.ids.filter((id):id is string=>typeof id==='string'):[]
    if(!ids.length||ids.length>100) return Response.json({error:'Выберите сообщения для удаления'},{status:400})
    await database()`UPDATE messenger.messages SET deleted_at=now() WHERE chat_id=${chatId}::uuid AND id=ANY(${ids}::uuid[]) AND author_id=${session.user.id} AND deleted_at IS NULL`
    return Response.json({ok:true})
  } catch(error) {
    console.error('DELETE chat messages failed',error)
    return Response.json({error:'Не удалось удалить сообщения'},{status:500})
  }
}
