import { neon } from '@neondatabase/serverless'

export async function resetCompanyTokenDay(env:{DATABASE_URL:string}){
 const sql=neon(env.DATABASE_URL)
 const result=await sql`SELECT messenger.reset_company_token_day() AS reset_count`
 return Number(result[0]?.reset_count||0)
}
