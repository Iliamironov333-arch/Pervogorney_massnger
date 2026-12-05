import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime='edge'
const database=()=>neon(process.env.DATABASE_URL!)

export async function POST(request:Request) {
  const {data:session}=await auth.getSession()
  if(!session?.user) return Response.json({error:'Unauthorized'},{status:401})
  try {
    const body=await request.json() as {chatId?:unknown;mode?:unknown}
    if(typeof body.chatId!=='string'||!['audio','video'].includes(String(body.mode))) return Response.json({error:'Некорректный вызов'},{status:400})
    const sql=database()
    const members=await sql`SELECT cm.user_id FROM messenger.chat_members cm JOIN messenger.chats c ON c.id=cm.chat_id WHERE cm.chat_id=${body.chatId}::uuid AND c.kind='personal'`
    if(members.length!==2||!members.some(m=>m.user_id===session.user.id)) return Response.json({error:'Звонки доступны в личных переписках'},{status:403})
    const peerId=members.find(m=>m.user_id!==session.user.id)?.user_id as string
    const created=await sql`INSERT INTO messenger.calls(chat_id,caller_id,callee_id,mode) VALUES(${body.chatId}::uuid,${session.user.id},${peerId},${body.mode}) RETURNING id::text AS id,mode,status`
    return Response.json({call:created[0]},{status:201})
  } catch(error) {
    console.error('POST /api/calls failed',error)
    return Response.json({error:'Не удалось начать звонок'},{status:500})
  }
}

export async function GET(request:Request) {
  const {data:session}=await auth.getSession()
  if(!session?.user) return Response.json({error:'Unauthorized'},{status:401})
  const chatId=new URL(request.url).searchParams.get('chatId')
  if(!chatId) return Response.json({error:'chatId is required'},{status:400})
  try {
    const rows=await database()`
      SELECT c.id::text AS id,c.mode,c.status,c.caller_id AS "callerId",
        COALESCE(p.display_name,u.name,'Пользователь') AS "callerName"
      FROM messenger.calls c JOIN messenger.chat_members cm ON cm.chat_id=c.chat_id AND cm.user_id=${session.user.id}
      LEFT JOIN neon_auth."user" u ON u.id=c.caller_id LEFT JOIN messenger.profiles p ON p.user_id=c.caller_id
      WHERE c.chat_id=${chatId}::uuid AND c.callee_id=${session.user.id} AND c.status='ringing' AND c.expires_at>now()
      ORDER BY c.created_at DESC LIMIT 1
    `
    return Response.json({call:rows[0]||null})
  } catch(error) {
    console.error('GET /api/calls failed',error)
    return Response.json({error:'Не удалось проверить входящие звонки'},{status:500})
  }
}
