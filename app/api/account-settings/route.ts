import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime='edge'
const db=()=>neon(process.env.DATABASE_URL!)

async function planLimits(sql: ReturnType<typeof db>, userId: string) {
 const rows=await sql`SELECT 1 FROM messenger.user_subscriptions
  WHERE user_id=${userId} AND plan='plus' AND status IN ('active','grace')
  AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
 const hasPlus=rows.length>0
 return {hasPlus,maxFolders:hasPlus?30:10,maxChatsPerFolder:hasPlus?200:100}
}

export async function GET(){
 const {data}=await auth.getSession()
 if(!data?.user)return Response.json({error:'Необходима авторизация'},{status:401})
 try{
  const sql=db()
  const limits=await planLimits(sql,data.user.id)
  const rows=await sql`INSERT INTO messenger.account_settings(user_id) VALUES(${data.user.id})
   ON CONFLICT(user_id) DO UPDATE SET user_id=EXCLUDED.user_id
   RETURNING notifications,storage,language,chat_folders`
  const storedFolders=Array.isArray(rows[0]?.chat_folders)?rows[0].chat_folders as Array<Record<string,unknown>>:[]
  const visibleFolders=storedFolders.slice(0,limits.maxFolders).map(folder=>({...folder,chatIds:Array.isArray(folder.chatIds)?folder.chatIds.slice(0,limits.maxChatsPerFolder):[]}))
  return Response.json({settings:{...rows[0],chat_folders:visibleFolders},subscription:{plan:limits.hasPlus?'plus':'free'},limits:{folders:limits.maxFolders,chatsPerFolder:limits.maxChatsPerFolder}})
 }catch(e){console.error('account settings GET',e);return Response.json({error:'Не удалось загрузить настройки'},{status:500})}
}

export async function PATCH(request:Request){
 const {data}=await auth.getSession()
 if(!data?.user)return Response.json({error:'Необходима авторизация'},{status:401})
 try{
  const sql=db()
  const limits=await planLimits(sql,data.user.id)
  const body=await request.json() as {notifications?:unknown;storage?:unknown;language?:unknown;chatFolders?:unknown}
  const clean=(value:unknown,keys:string[])=>value&&typeof value==='object'&&!Array.isArray(value)?Object.fromEntries(Object.entries(value as Record<string,unknown>).filter(([k,v])=>keys.includes(k)&&typeof v==='boolean')):{}
  const notifications=clean(body.notifications,['Личные сообщения','Группы','Каналы','Упоминания','Ответы','Реакции','Истории','Звонки','Задачи','Мероприятия','Объявления компании','Административные уведомления','Звук','Вибрация','Предпросмотр','dnd'])
  const storage=clean(body.storage,['photo','video','docs'])
  const language=body.language==='en'?'en':body.language==='ru'?'ru':undefined
  const hasChatFolders=Object.prototype.hasOwnProperty.call(body,'chatFolders')
  const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  if(hasChatFolders&&!Array.isArray(body.chatFolders))return Response.json({error:'Некорректный список папок'},{status:400})
  if(hasChatFolders&&(body.chatFolders as unknown[]).length>limits.maxFolders)
   return Response.json({error:`На вашем тарифе доступно не более ${limits.maxFolders} папок. PLUS открывает до 30.`},{status:403})
  if(hasChatFolders&&(body.chatFolders as unknown[]).some((folder:any)=>Array.isArray(folder?.chatIds)&&folder.chatIds.length>limits.maxChatsPerFolder))
   return Response.json({error:`В одной папке можно разместить не более ${limits.maxChatsPerFolder} чатов на вашем тарифе.`},{status:403})
  const chatFolders=hasChatFolders?(body.chatFolders as unknown[]).map((item:any)=>({
    id:typeof item?.id==='string'&&uuidPattern.test(item.id)?item.id:'',
    title:typeof item?.title==='string'?item.title.trim().slice(0,24):'',
    chatIds:Array.isArray(item?.chatIds)?Array.from(new Set(item.chatIds.filter((id:any)=>typeof id==='string'&&uuidPattern.test(id)))).slice(0,limits.maxChatsPerFolder):[]
  })):undefined
  if(hasChatFolders&&chatFolders!.some((folder:any)=>!folder.id||folder.title.length<2))
   return Response.json({error:'У каждой папки должно быть название от 2 символов'},{status:400})
  const rows=await sql`INSERT INTO messenger.account_settings(user_id,notifications,storage,language,chat_folders)
   VALUES(${data.user.id},${JSON.stringify(notifications)}::jsonb,${JSON.stringify(storage)}::jsonb,COALESCE(${language??null},'ru'),${JSON.stringify(chatFolders??[])}::jsonb)
   ON CONFLICT(user_id) DO UPDATE SET
    notifications=CASE WHEN ${Object.keys(notifications).length>0} THEN messenger.account_settings.notifications || EXCLUDED.notifications ELSE messenger.account_settings.notifications END,
    storage=CASE WHEN ${Object.keys(storage).length>0} THEN messenger.account_settings.storage || EXCLUDED.storage ELSE messenger.account_settings.storage END,
    language=COALESCE(${language??null},messenger.account_settings.language),
    chat_folders=CASE WHEN ${hasChatFolders} THEN EXCLUDED.chat_folders ELSE messenger.account_settings.chat_folders END,updated_at=now()
   RETURNING notifications,storage,language,chat_folders`
  const storedFolders=Array.isArray(rows[0]?.chat_folders)?rows[0].chat_folders as Array<Record<string,unknown>>:[]
  const visibleFolders=storedFolders.slice(0,limits.maxFolders).map(folder=>({...folder,chatIds:Array.isArray(folder.chatIds)?folder.chatIds.slice(0,limits.maxChatsPerFolder):[]}))
  return Response.json({settings:{...rows[0],chat_folders:visibleFolders},limits:{folders:limits.maxFolders,chatsPerFolder:limits.maxChatsPerFolder}})
 }catch(e){console.error('account settings PATCH',e);return Response.json({error:'Не удалось сохранить настройки'},{status:500})}
}
