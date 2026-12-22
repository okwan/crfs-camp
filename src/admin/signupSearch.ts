import type { CollectionAfterChangeHook, Payload, PayloadRequest, Where } from 'payload'

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))

/** The words a sign-up can be found by in the CMS: ticket code, payment reference, child's name, parent's name, email and phone. */
export async function searchTextFor(
  payload: Payload,
  data: { ticketCode?: string | null; orderCode?: string | null; camper?: unknown; guardian?: unknown },
  req?: PayloadRequest,
) {
  const [camper, guardian] = await Promise.all([
    data.camper ? payload.findByID({ collection: 'campers', id: idOf(data.camper), depth: 0, overrideAccess: true, req }).catch(() => null) : null,
    data.guardian ? payload.findByID({ collection: 'users', id: idOf(data.guardian), depth: 0, overrideAccess: true, req }).catch(() => null) : null,
  ])
  return [data.ticketCode, data.orderCode, camper?.firstName, camper?.lastName, guardian?.name, guardian?.email, guardian?.phone]
    .filter(Boolean)
    .join(' ')
}

/** Brings the search words of these sign-ups up to date (after a child or parent changes their details). */
export async function refreshSignupSearch(payload: Payload, where: Where, req?: PayloadRequest) {
  const regs = await payload.find({ collection: 'registrations', where, depth: 0, pagination: false, overrideAccess: true, req })
  for (const r of regs.docs) {
    const searchText = await searchTextFor(payload, r, req)
    if (searchText !== r.searchText) {
      await payload.update({ collection: 'registrations', id: r.id, data: { searchText }, overrideAccess: true, req })
    }
  }
}

/** For Campers and Users: when names, emails or phones change, keep their sign-ups findable. */
export const refreshSearchAfter =
  (key: 'camper' | 'guardian', watched: string[]): CollectionAfterChangeHook =>
  async ({ doc, previousDoc, operation, req }) => {
    if (operation !== 'update' || watched.every((f) => doc[f] === previousDoc?.[f])) return doc
    await refreshSignupSearch(req.payload, { [key]: { equals: doc.id } }, req)
    return doc
  }
