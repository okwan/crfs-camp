import { getPayload } from 'payload'

import { toCsv } from '@/attendance/csv'
import { attendanceSheet, canTakeAttendance, signInLog } from '@/attendance/server'
import { getCurrentUser } from '@/auth/currentUser'
import config from '@/payload.config'

export const dynamic = 'force-dynamic'

/**
 * The whole camp's attendance as a CSV file, for organizers and the camp's leaders.
 * ?kind=sign-ins gives the paper sign-in records instead: one row per child per day.
 */
export async function GET(req: Request, ctx: { params: Promise<{ locale: string; campId: string }> }) {
  const { campId } = await ctx.params
  const user = await getCurrentUser()
  if (!user) return new Response('Please sign in.', { status: 401 })
  const payload = await getPayload({ config: await config })
  const camp = await payload
    .findByID({ collection: 'camps', id: Number(campId), depth: 0, locale: 'en', overrideAccess: true })
    .catch(() => null)
  if (!camp || !canTakeAttendance(user, camp)) return new Response('Not found.', { status: 404 })

  const slug = camp.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `camp-${camp.id}`
  const signIns = new URL(req.url).searchParams.get('kind') === 'sign-ins'
  const rows = signIns ? await signInLog(payload, camp) : await attendanceSheet(payload, camp)
  return new Response(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${signIns ? 'sign-ins' : 'attendance'}-${slug}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
