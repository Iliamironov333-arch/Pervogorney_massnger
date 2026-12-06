import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const database = () => neon(process.env.DATABASE_URL!)
const salaries: Record<string,{fruits:number;cups:number;percent:number}> = {
  'Разнорабочий':{fruits:3,cups:17,percent:4},
  'Строитель':{fruits:2,cups:13,percent:3},
  'Охранник':{fruits:1,cups:8,percent:2},
  'Разведчик':{fruits:1,cups:4,percent:1},
}
async function getUser() {
  const { data } = await auth.getSession()
  return data?.user ?? null
}
async function isOwner(userId:string) {
  const sql=database()
  const rows=await sql`SELECT role FROM neon_auth."user" WHERE id::text=${userId} LIMIT 1`
  return rows[0]?.role==='owner' || rows[0]?.role==='admin'
}
export async function GET() {
  const user=await getUser()
  if(!user) return Response.json({error:'Необходима авторизация'},{status:401})
  const sql=database()
  const [proposals,employees,approvedItems]=await Promise.all([
    sql`SELECT r.id::text,r.requester_id,r.request_type,r.payload,r.status,r.created_at,r.cancelled_at,
      COALESCE(p.display_name,u.name,'Сотрудник') AS requester_name,
      count(v.id) FILTER(WHERE v.vote='approve')::int AS approve_votes,
      count(v.id) FILTER(WHERE v.vote='reject')::int AS reject_votes
      FROM messenger.company_requests r
      LEFT JOIN messenger.profiles p ON p.user_id=r.requester_id
      LEFT JOIN neon_auth."user" u ON u.id::text=r.requester_id
      LEFT JOIN messenger.company_proposal_votes v ON v.request_id=r.id
      WHERE r.request_type IN ('project_item','project_room','profession_change')
      GROUP BY r.id,p.display_name,u.name ORDER BY r.created_at DESC`,
    isOwner(user.id)?sql`SELECT u.id::text AS user_id,COALESCE(p.display_name,u.name,'Сотрудник') AS name,u.email,
      COALESCE(e.profession,ARRAY['Разнорабочий']::text[]) AS profession,
      COALESCE(e.fruits,0)::int AS fruits,COALESCE(e.cups,0)::int AS cups,
      COALESCE(e.work_percent,100)::int AS work_percent,COALESCE(e.non_work_days,0)::int AS non_work_days
      FROM neon_auth."user" u LEFT JOIN messenger.profiles p ON p.user_id=u.id::text
      LEFT JOIN messenger.company_employees e ON e.user_id=u.id::text WHERE COALESCE(u.banned,false)=false ORDER BY name`:Promise.resolve([]),
    sql`SELECT id::text,room_name,item_name,description,created_at FROM messenger.company_project_items ORDER BY created_at`
  ])
  return Response.json({proposals,employees,approvedItems,isOwner:await isOwner(user.id)})
}
export async function POST(request:Request) {
  const user=await getUser()
  if(!user) return Response.json({error:'Необходима авторизация'},{status:401})
  try {
    const body=await request.json() as {type?:string;payload?:Record<string,unknown>}
    const sql=database()
    if(body.type==='vote') {
      const id=String(body.payload?.id||'')
      const vote=body.payload?.vote
      if(!id || (vote!=='approve' && vote!=='reject')) return Response.json({error:'Некорректный голос'},{status:400})
      const found=await sql`SELECT id FROM messenger.company_requests WHERE id=${id}::uuid AND request_type IN ('project_room','project_item') AND status='pending'`
      if(!found.length) return Response.json({error:'Предложение уже закрыто'},{status:404})
      await sql`INSERT INTO messenger.company_proposal_votes(request_id,voter_id,vote) VALUES(${id}::uuid,${user.id},${vote}) ON CONFLICT(request_id,voter_id) DO UPDATE SET vote=EXCLUDED.vote,created_at=now()`
      return Response.json({ok:true})
    }
    if(!await isOwner(user.id)) return Response.json({error:'Только владелец может выполнять это действие'},{status:403})
    if(body.type==='review') {
      const id=String(body.payload?.id||'')
      const status=body.payload?.status
      if(!id || !['approved','cancelled'].includes(String(status))) return Response.json({error:'Некорректное решение'},{status:400})
      const requestRows=await sql`SELECT id,request_type,payload,requester_id FROM messenger.company_requests WHERE id=${id}::uuid AND status='pending' LIMIT 1`
      if(!requestRows.length) return Response.json({error:'Заявка уже рассмотрена или не найдена'},{status:404})
      const proposal=requestRows[0]
      if(String(status)==='approved' && proposal.request_type==='project_item') {
        const payload=(proposal.payload||{}) as Record<string,unknown>
        const roomName=String(payload.room||'').trim().slice(0,120),itemName=String(payload.name||payload.item||'').trim().slice(0,120),description=String(payload.description||'').trim().slice(0,2000)
        if(!roomName||!itemName) return Response.json({error:'В заявке не хватает комнаты или названия предмета'},{status:400})
        await sql`INSERT INTO messenger.company_project_items(request_id,room_name,item_name,description,created_by) VALUES(${id}::uuid,${roomName},${itemName},${description},${user.id}) ON CONFLICT(request_id) DO NOTHING`
      }
      await sql`UPDATE messenger.company_requests SET status=${String(status)},cancelled_at=CASE WHEN ${String(status)}='cancelled' THEN now() ELSE NULL END WHERE id=${id}::uuid AND status='pending'`
      return Response.json({ok:true})
    }
    if(body.type==='employee_update') {
      const target=String(body.payload?.userId||'')
      if(!target) return Response.json({error:'Не выбран сотрудник'},{status:400})
      const name=typeof body.payload?.name==='string'?body.payload.name.trim().slice(0,80):''
      const professions=Array.isArray(body.payload?.profession)?body.payload.profession.filter((x):x is string=>typeof x==='string' && ['Разнорабочий','Строитель','Охранник','Разведчик'].includes(x)):['Разнорабочий']
      const fruits=Math.max(0,Math.min(100000,Number(body.payload?.fruits)||0))
      const cups=Math.max(0,Math.min(100000,Number(body.payload?.cups)||0))
      const percent=Math.max(0,Math.min(100,Number(body.payload?.work_percent)||0))
      if(name) await sql`INSERT INTO messenger.profiles(user_id,display_name) VALUES(${target},${name}) ON CONFLICT(user_id) DO UPDATE SET display_name=EXCLUDED.display_name,updated_at=now()`
      await sql`INSERT INTO messenger.company_employees(user_id,profession,fruits,cups,work_percent) VALUES(${target},${professions},${fruits},${cups},${percent}) ON CONFLICT(user_id) DO UPDATE SET profession=EXCLUDED.profession,fruits=EXCLUDED.fruits,cups=EXCLUDED.cups,work_percent=EXCLUDED.work_percent,updated_at=now()`
      return Response.json({ok:true})
    }
    if(body.type==='salary' || body.type==='non_work_day') {
      const target=String(body.payload?.userId||'')
      if(!target) return Response.json({error:'Выберите сотрудника'},{status:400})
      const existing=await sql`SELECT profession,fruits,cups,work_percent,non_work_days FROM messenger.company_employees WHERE user_id=${target}`
      const professions=(existing[0]?.profession as string[]|undefined) ?? ['Разнорабочий']
      const current={fruits:Number(existing[0]?.fruits||0),cups:Number(existing[0]?.cups||0),percent:Number(existing[0]?.work_percent??100),days:Number(existing[0]?.non_work_days||0)}
      if(body.type==='salary') {
        const income=professions.reduce((sum,name)=>{const s=salaries[name];return s?{fruits:sum.fruits+s.fruits,cups:sum.cups+s.cups,percent:sum.percent+s.percent}:sum},{fruits:0,cups:0,percent:0})
        await sql`INSERT INTO messenger.company_employees(user_id,profession,fruits,cups,work_percent,non_work_days) VALUES(${target},${professions},${current.fruits+income.fruits},${current.cups+income.cups},LEAST(100,${current.percent+income.percent}),${current.days}) ON CONFLICT(user_id) DO UPDATE SET fruits=EXCLUDED.fruits,cups=EXCLUDED.cups,work_percent=EXCLUDED.work_percent,updated_at=now()`
        await sql`INSERT INTO messenger.company_ledger(user_id,entry_type,fruits_delta,cups_delta,percent_delta,note,created_by) VALUES(${target},'salary',${income.fruits},${income.cups},${income.percent},'Выдача зарплаты',${user.id})`
        return Response.json({ok:true,income})
      }
      const percentDelta=current.percent>=6?-6:-current.percent
      const cupsDelta=current.percent<6?-98:0
      await sql`INSERT INTO messenger.company_employees(user_id,profession,fruits,cups,work_percent,non_work_days) VALUES(${target},${professions},${current.fruits},${current.cups+cupsDelta},${Math.max(0,current.percent-6)},${current.days+1}) ON CONFLICT(user_id) DO UPDATE SET cups=EXCLUDED.cups,work_percent=EXCLUDED.work_percent,non_work_days=EXCLUDED.non_work_days,updated_at=now()`
      await sql`INSERT INTO messenger.company_ledger(user_id,entry_type,cups_delta,percent_delta,note,created_by) VALUES(${target},'non_work_day',${cupsDelta},${percentDelta},'Нерабочий день',${user.id})`
      return Response.json({ok:true,percentDelta,cupsDelta})
    }
    return Response.json({error:'Неизвестное действие'},{status:400})
  } catch(error) {
    console.error('Company admin action failed',error)
    return Response.json({error:'Не удалось выполнить действие'},{status:500})
  }
}
