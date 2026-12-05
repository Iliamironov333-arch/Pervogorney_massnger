import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
export const { GET, POST, PUT, DELETE, PATCH } = auth.handler()
