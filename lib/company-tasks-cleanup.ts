import { neon } from '@neondatabase/serverless'

export async function expireOverdueCompanyTasks(env:{DATABASE_URL:string}){
 const sql=neon(env.DATABASE_URL)
 const rows=await sql`UPDATE messenger.company_task_assignments a
  SET status='overdue',review_note='Срок отчёта — 24 часа — истёк без отправленного результата'
  FROM messenger.company_tasks t
  WHERE a.task_id=t.id AND a.status IN ('active','rejected') AND t.due_at<=now()
  RETURNING a.id`
 return rows.length
}
