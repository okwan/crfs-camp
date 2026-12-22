import type { PayloadHandler, PayloadRequest } from 'payload'

import { hasRole } from '../access/roles'
import { toCsv } from '../attendance/csv'
import { ageOn } from '../signup/dates'
import type { Camp, Camper, User } from '../payload-types'

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))
const day = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Vancouver' }) : '')

const STATUS: Record<string, string> = { awaiting_payment: 'Awaiting payment', paid: 'Paid', cancelled: 'Cancelled' }

export const SHEET_HEADER = [
  'Ticket',
  'Status',
  'Child first name',
  'Child last name',
  'Age at camp',
  'Date of birth',
  'Allergies',
  'Medical notes',
  'Support needs',
  'Emergency contact',
  'Emergency phone',
  'Parent name',
  'Parent email',
  'Parent phone',
  'Language',
  'Photos OK',
  'Video OK',
  'Fee',
  'Paid on',
  'Signed up on',
  'Staff notes',
  'Payment reference',
]

/** Everyone signed up for one camp (cancelled sign-ups last), one row per child, for a spreadsheet. */
export async function signupSheet(req: PayloadRequest, camp: Camp) {
  const regs = await req.payload.find({
    collection: 'registrations',
    where: { camp: { equals: camp.id } },
    pagination: false,
    depth: 1,
    overrideAccess: true,
    req,
  })
  const order = (s: string) => (s === 'cancelled' ? 1 : 0)
  const rows = regs.docs
    .map((r) => ({ r, camper: r.camper as Camper, guardian: r.guardian as User }))
    .filter(({ camper, guardian }) => typeof camper === 'object' && typeof guardian === 'object')
    .sort((a, b) => order(a.r.status) - order(b.r.status) || a.camper.lastName.localeCompare(b.camper.lastName) || a.camper.firstName.localeCompare(b.camper.firstName))
    .map(({ r, camper, guardian }) => [
      r.ticketCode,
      STATUS[r.status] ?? r.status,
      camper.firstName,
      camper.lastName,
      ageOn(camper.dateOfBirth, camp.startDate),
      day(camper.dateOfBirth),
      camper.allergies,
      camper.medical,
      camper.supportNeeds,
      [camper.emergencyContact?.name, camper.emergencyContact?.relationship].filter(Boolean).join(', '),
      camper.emergencyContact?.phone,
      guardian.name,
      guardian.email,
      guardian.phone,
      r.language === 'zh' ? '中文' : 'English',
      r.consent?.photos ? 'Yes' : 'No',
      r.consent?.video ? 'Yes' : 'No',
      r.fee,
      day(r.paidAt),
      day(r.createdAt),
      r.organizerNotes,
      r.orderCode || r.ticketCode,
    ])
  return [SHEET_HEADER, ...rows]
}

export const fileSlug = (name: string, id: number) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `camp-${id}`

/**
 * GET /api/registrations/export?camp=<id>: one camp's sign-ups as a CSV file.
 * Organizers, and leaders for the camps they lead (they need allergies and emergency phones).
 */
export const exportSignups: PayloadHandler = async (req) => {
  const { user } = req
  if (!hasRole(user, 'organizer', 'leader')) return Response.json({ error: 'Not allowed.' }, { status: 403 })
  const campId = Number(new URL(req.url ?? '', 'http://x').searchParams.get('camp'))
  const camp = campId
    ? await req.payload.findByID({ collection: 'camps', id: campId, depth: 0, locale: 'en', overrideAccess: true, req }).catch(() => null)
    : null
  if (!camp) return Response.json({ error: 'Camp not found.' }, { status: 404 })
  if (!hasRole(user, 'organizer') && !(camp.leaders ?? []).some((l) => idOf(l) === user!.id)) {
    return Response.json({ error: 'Camp not found.' }, { status: 404 })
  }
  return new Response(toCsv(await signupSheet(req, camp)), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="signups-${fileSlug(camp.name, camp.id)}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
