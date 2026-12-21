import type { CollectionBeforeDeleteHook, PayloadHandler, Where } from 'payload'

import { hasRole } from '../access/roles'
import { REFUND_DUE } from './overview'

/**
 * Deleting a child deletes their sign-ups first (each takes its attendance marks with it).
 * Same transaction as the delete itself, so it's all or nothing.
 */
export const eraseChild: CollectionBeforeDeleteHook = async ({ id, req }) => {
  await req.payload.delete({ collection: 'registrations', where: { camper: { equals: id } }, overrideAccess: true, req })
}

/** Deleting a person deletes their votes, stars, children and sign-ups first. */
export const eraseFamily: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const own: Where = { guardian: { equals: id } }
  await req.payload.delete({ collection: 'votes', where: { voter: { equals: id } }, overrideAccess: true, req })
  await req.payload.delete({ collection: 'stars', where: own, overrideAccess: true, req })
  await req.payload.delete({ collection: 'registrations', where: own, overrideAccess: true, req })
  await req.payload.delete({ collection: 'campers', where: own, overrideAccess: true, req })
}

/** GET /api/users/:id/erase-preview and /api/campers/:id/erase-preview: what deleting would remove (organizers). */
export const erasePreview =
  (kind: 'users' | 'campers'): PayloadHandler =>
  async (req) => {
    if (!hasRole(req.user, 'organizer')) return Response.json({ error: 'Not allowed.' }, { status: 403 })
    const id = Number(req.routeParams?.id)
    if (!id) return Response.json({ error: 'Not found.' }, { status: 404 })
    const own: Where = kind === 'users' ? { guardian: { equals: id } } : { camper: { equals: id } }
    const count = async (collection: 'campers' | 'registrations' | 'attendance' | 'stars', where: Where) =>
      (await req.payload.count({ collection, where, overrideAccess: true, req })).totalDocs
    const [children, signups, marks, stars, refunds] = await Promise.all([
      kind === 'users' ? count('campers', own) : 0,
      count('registrations', own),
      count('attendance', kind === 'users' ? { 'registration.guardian': { equals: id } } : own),
      kind === 'users' ? count('stars', own) : 0,
      count('registrations', { and: [own, REFUND_DUE] }),
    ])
    return Response.json({ children, signups, marks, stars, refunds })
  }
