import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime='edge'
const db=()=>neon(process.env.DATABASE_URL!)
const caseRewards:any={
 bronze:{fruits:1,percent:2,emeralds:2,cups:18},
 silver:{fruits:2,percent:3,emeralds:4,cups:28},
 gold:{fruits:3,percent:4,emeralds:7,cups:35},
 diamond:{fruits:5,percent:8,emeralds:18,cups:50},
}
const odds:any={
 'Разведчик':{bronze:85,silver:15,gold:0,diamond:0},
 'Охранник':{bronze:75,silver:20,gold:5,diamond:0},
 'Строитель':{bronze:55,silver:25,gold:15,diamond:5},
 'Разнорабочий':{bronze:40,silver:30,gold:20,diamond:10},
}
async function currentUser(){const {data}=await auth.getSession();return data?.user??null}
async function owner(id:string){const s=db();const r=await s`SELECT role FROM neon_auth."user" WHERE id::text=${id} LIMIT 1`;return r[0]?.role==='owner'||r[0]?.role==='admin'}
function chooseCase(professions:string[]){
 const selected=professions.includes('Разнорабочий')?['Разнорабочий']:(professions.length?professions:['Разнорабочий'])
 const weights:any={bronze:Math.min(...selected.map(p=>(odds[p]||odds['Разнорабочий']).bronze)),silver:Math.max(...selected.map(p=>(odds[p]||odds['Разнорабочий']).silver)),gold:Math.max(...selected.map(p=>(odds[p]||odds['Разнорабочий']).gold)),diamond:Math.max(...selected.map(p=>(odds[p]||odds['Разнорабочий']).diamond))}
 const sum=Object.values(weights).reduce((a:any,b:any)=>a+b,0) as number
 const normalized=Object.fromEntries(Object.entries(weights).map(([k,v]:any)=>[k,v/sum*100]))
 const bytes=new Uint32Array(1);crypto.getRandomValues(bytes)
 const roll=(bytes[0]/4294967296)*100
 let cursor=0
 for(const kind of ['bronze','silver','gold','diamond']){cursor+=normalized[kind];if(roll<cursor)return {kind,weights:normalized}}
 return {kind:'diamond',weights:normalized}
}
export async function GET(){
 const u=await currentUser();if(!u)return Response.json({error:'Необходима авторизация'},{status:401})
 const s=db()
 await s`SELECT messenger.rollover_company_token_wallet(${u.id})`
 await s`INSERT INTO messenger.company_token_wallets(user_id) VALUES(${u.id}) ON CONFLICT(user_id) DO NOTHING`
 const [walletRows,cases,employee]=await Promise.all([
  s`SELECT * FROM messenger.company_token_wallets WHERE user_id=${u.id} LIMIT 1`,
  s`SELECT case_number,case_type,multiplier,reward,opened_at FROM messenger.company_token_cases WHERE user_id=${u.id} AND week_start=(now() AT TIME ZONE 'Asia/Yekaterinburg')::date - (EXTRACT(ISODOW FROM (now() AT TIME ZONE 'Asia/Yekaterinburg'))::int-1) ORDER BY case_number`,
  s`SELECT COALESCE(profession,ARRAY['Разнорабочий']::text[]) profession FROM messenger.company_employees WHERE user_id=${u.id} LIMIT 1`
 ])
 const w=walletRows[0],progress=Number(w?.progress_tokens||0),weekNumber=Number(w?.week_number||1)
 return Response.json({wallet:{progressTokens:progress,weekNumber,multiplier:weekNumber.toFixed(1),weekStart:w?.week_start,activeDays:Number(w?.active_days||0)},cases,professions:employee[0]?.profession||['Разнорабочий'],caseSlots:Array.from({length:5},(_,i)=>({number:i+1,unlocked:progress>=(i+1)*100,opened:cases.some((c:any)=>Number(c.case_number)===i+1)}))})
}
export async function POST(req:Request){
 const u=await currentUser();if(!u)return Response.json({error:'Необходима авторизация'},{status:401})
 const b=await req.json() as any,s=db()
 if(b.type==='grant'){
  if(!await owner(u.id))return Response.json({error:'Только владелец может выдавать Tokens'},{status:403})
  const amount=Math.floor(Number(b.amount))
  if(!Number.isSafeInteger(amount)||amount<1||amount>100000)return Response.json({error:'Укажите количество Tokens от 1 до 100 000'},{status:400})
  let ids:string[]=[]
  if(b.all===true){const rows=await s`SELECT u.id::text user_id FROM neon_auth."user" u WHERE COALESCE(u.banned,false)=false AND u.role<>'owner'`;ids=rows.map((x:any)=>String(x.user_id))}
  else if(Array.isArray(b.userIds)){ids=[...new Set(b.userIds.map(String))].slice(0,200)}
  if(ids.length&&!b.all){const allowed=await s`SELECT id::text user_id FROM neon_auth."user" WHERE id::text=ANY(${ids}::text[]) AND COALESCE(banned,false)=false AND role<>'owner'`;ids=allowed.map((x:any)=>String(x.user_id))}
  if(!ids.length)return Response.json({error:'Выберите хотя бы одного действующего сотрудника'},{status:400})
  const sourceId=crypto.randomUUID();let granted=0
  for(const id of ids){const r=await s`SELECT messenger.award_company_tokens(${id},${amount},'owner_grant',${sourceId},${u.id}) AS ok`;if(r[0]?.ok)granted++}
  return Response.json({ok:true,granted,amountEach:amount,total:granted*amount})
 }
 if(b.type==='open'){
  const caseNumber=Math.floor(Number(b.caseNumber))
  if(!Number.isInteger(caseNumber)||caseNumber<1||caseNumber>5)return Response.json({error:'Некорректный номер кейса'},{status:400})
  await s`SELECT messenger.rollover_company_token_wallet(${u.id})`
  const [wallet,employee]=await Promise.all([
   s`SELECT * FROM messenger.company_token_wallets WHERE user_id=${u.id} LIMIT 1`,
   s`SELECT COALESCE(profession,ARRAY['Разнорабочий']::text[]) profession FROM messenger.company_employees WHERE user_id=${u.id} LIMIT 1`
  ])
  const w=wallet[0],weekStart=String(w.week_start).slice(0,10)
  if(Number(w.progress_tokens)<caseNumber*100)return Response.json({error:'Пока недостаточно Tokens для этого кейса'},{status:409})
  const selected=chooseCase(employee[0]?.profession||['Разнорабочий'])
  const multiplier=Number(w.week_number||1)
  const base=caseRewards[selected.kind],reward=Object.fromEntries(Object.entries(base).map(([k,v]:any)=>[k,Math.round(v*multiplier)]))
  const result=await s`SELECT messenger.open_company_token_case(${u.id},${weekStart}::date,${caseNumber},${selected.kind},${multiplier},${JSON.stringify(reward)}::jsonb,${u.id}) AS ok`
  if(!result[0]?.ok)return Response.json({error:'Этот кейс уже открыт'},{status:409})
  return Response.json({ok:true,case:{number:caseNumber,type:selected.kind,multiplier,reward,probabilities:selected.weights}})
 }
 return Response.json({error:'Неизвестное действие'},{status:400})
}
