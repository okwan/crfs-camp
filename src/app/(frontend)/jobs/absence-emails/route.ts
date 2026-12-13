import { getPayload } from 'payload'

import { sendDueParentNotices } from '@/attendance/notifyParent'
import config from '@/payload.config'

export const dynamic = 'force-dynamic'

/**
 * Sends absence emails that are due. Called on a schedule (Vercel cron, Supabase pg_cron)
 * with the header "Authorization: Bearer <CRON_SECRET>".
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Not found', { status: 404 })
  }
  const payload = await getPayload({ config: await config })
  const sent = await sendDueParentNotices(payload)
  return Response.json({ sent })
}
