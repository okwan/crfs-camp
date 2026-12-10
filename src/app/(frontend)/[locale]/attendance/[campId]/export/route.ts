import { getPayload } from 'payload'

import { toCsv } from '@/attendance/csv'
import { attendanceSheet, canTakeAttendance } from '@/attendance/server'
import { getCurrentUser } from '@/auth/currentUser'
import config from '@/payload.config'

export const dynamic = 'force-dynamic'

/** The whole camp's attendance as a CSV file, for organizers and the camp's leaders. */
export async function GET(_req: Request, ctx: { params: Promise<{ locale: string; campId: string }> }) {
  const { campId } = await ctx.params
  const user = await getCurrentUser()
  if (!user) return new Response('Please sign in.', { status: 401 })
  const payload = await getPayload({ config: await config })
  const camp = await payload
    .findByID({ collection: 'camps', id: Number(campId), depth: 0, locale: 'en', overrideAccess: true })
    .catch(() => null)
  if (!camp || !canTakeAttendance(user, camp)) return new Response('Not found.', { status: 404 })

  const slug = camp.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `camp-${camp.id}`
  return new Response(toCsv(await attendanceSheet(payload, camp)), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="attendance-${slug}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
