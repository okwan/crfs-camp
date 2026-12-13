import crypto from 'node:crypto'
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
  const given = Buffer.from(request.headers.get('authorization') ?? '')
  const expected = Buffer.from(`Bearer ${secret}`)
  // Constant-time compare, so the secret can't be worked out from response times.
  if (!secret || given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    return new Response('Not found', { status: 404 })
  }
  const payload = await getPayload({ config: await config })
  const sent = await sendDueParentNotices(payload)
  return Response.json({ sent })
}
