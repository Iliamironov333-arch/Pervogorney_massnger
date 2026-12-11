import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'
export const runtime='edge'
const db=()=>neon(process.env.DATABASE_URL!)
export async function GET(){
 const {data}=await auth.getSession();if(!data?.user)return Response.json({error:'Необходима авторизация'},{status:401})
 try{
  const rows=await db()`INSERT INTO messenger.account_settings(user_id) VALUES(${data.user.id}) ON CONFLICT(user_id) DO UPDATE SET user_id=EXCLUDED.user_id
   RETURNING notifications,storage,language`
  return Response.json({settings:rows[0]})
 }catch(e){console.error('account settings GET',e);return Response.json({error:'Не удалось загрузить настройки'},{status:500})}
}
export async function PATCH(request:Request){
 const {data}=await auth.getSession();if(!data?.user)return Response.json({error:'Необходима авторизация'},{status:401})
 try{
  const body=await request.json() as {notifications?:unknown;storage?:unknown;language?:unknown}
  const clean=(value:unknown,keys:string[])=>value&&typeof value==='object'&&!Array.isArray(value)?Object.fromEntries(Object.entries(value as Record<string,unknown>).filter(([k,v])=>keys.includes(k)&&typeof v==='boolean')):{}
  const notifications=clean(body.notifications,['Личные сообщения','Группы','Каналы','Упоминания','Ответы','Реакции','Истории','Звонки','Задачи','Мероприятия','Объявления компании','Административные уведомления','Звук','Вибрация','Предпросмотр','dnd'])
  const storage=clean(body.storage,['photo','video','docs'])
  const language=body.language==='en'?'en':body.language==='ru'?'ru':undefined
  const rows=await db()`INSERT INTO messenger.account_settings(user_id,notifications,storage,language)
   VALUES(${data.user.id},${JSON.stringify(notifications)}::jsonb,${JSON.stringify(storage)}::jsonb,COALESCE(${language??null},'ru'))
   ON CONFLICT(user_id) DO UPDATE SET
    notifications=CASE WHEN ${Object.keys(notifications).length>0} THEN messenger.account_settings.notifications || EXCLUDED.notifications ELSE messenger.account_settings.notifications END,
    storage=CASE WHEN ${Object.keys(storage).length>0} THEN messenger.account_settings.storage || EXCLUDED.storage ELSE messenger.account_settings.storage END,
    language=COALESCE(${language??null},messenger.account_settings.language),updated_at=now()
   RETURNING notifications,storage,language`
  return Response.json({settings:rows[0]})
 }catch(e){console.error('account settings PATCH',e);return Response.json({error:'Не удалось сохранить настройки'},{status:500})}
}
