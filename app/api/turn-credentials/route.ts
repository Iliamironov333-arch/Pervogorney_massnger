import { auth } from '@/lib/auth/server'

export const runtime='edge'

export async function GET() {
  const {data:session}=await auth.getSession()
  if(!session?.user) return Response.json({error:'Unauthorized'},{status:401})
  const keyId=process.env.TURN_KEY_ID
  const keySecret=process.env.TURN_KEY_API_TOKEN
  if(!keyId||!keySecret) return Response.json({error:'TURN service is not configured yet'},{status:503})
  try {
    const response=await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${keyId}/credentials/generate-ice-servers`,{
      method:'POST',headers:{Authorization:`Bearer ${keySecret}`,'Content-Type':'application/json'},
      body:JSON.stringify({ttl:3600})
    })
    if(!response.ok) {
      console.error('TURN credentials request failed',response.status)
      return Response.json({error:'Не удалось получить настройки сетевого соединения'},{status:502})
    }
    const data=await response.json() as {iceServers?:unknown}
    return Response.json({iceServers:data.iceServers})
  } catch(error) {
    console.error('TURN credentials failed',error)
    return Response.json({error:'Сервис сетевого соединения временно недоступен'},{status:502})
  }
}
