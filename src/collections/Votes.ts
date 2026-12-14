import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, CollectionConfig, PayloadRequest } from 'payload'

import { isOrganizer } from '../access/roles'
import { GROUPS } from '../admin/groups'

const idOf = (v: unknown) => (typeof v === 'object' && v ? (v as { id: number }).id : (v as number))

/** Keeps the star's vote total in step with its vote records. */
async function recount(req: PayloadRequest, starId: number) {
  const { totalDocs } = await req.payload.count({
    collection: 'votes',
    where: { star: { equals: starId } },
    overrideAccess: true,
    req,
  })
  await req.payload.update({
    collection: 'stars',
    id: starId,
    data: { votes: totalDocs },
    overrideAccess: true,
    req,
  })
}

const afterChange: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req }) => {
  await recount(req, idOf(doc.star))
  if (operation === 'update' && previousDoc?.star && idOf(previousDoc.star) !== idOf(doc.star)) {
    await recount(req, idOf(previousDoc.star))
  }
}

const afterDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  if (doc?.star) await recount(req, idOf(doc.star))
}

/**
 * One community vote: a signed-in account backing one approved star. Each account gets a few votes
 * per contest (set on the contest), at most one per star. Families vote on the site, never here.
 */
export const Votes: CollectionConfig = {
  slug: 'votes',
  labels: { singular: 'Vote', plural: 'Votes' },
  admin: {
    defaultColumns: ['star', 'voter', 'createdAt'],
    group: GROUPS.star,
    description: 'Votes from the community. Delete a vote here if it breaks the rules; the star’s total updates by itself.',
  },
  access: { read: isOrganizer, create: isOrganizer, update: isOrganizer, delete: isOrganizer },
  indexes: [{ fields: ['voter', 'star'], unique: true }],
  hooks: { afterChange: [afterChange], afterDelete: [afterDelete] },
  fields: [
    { name: 'contest', type: 'relationship', relationTo: 'contests', required: true, index: true },
    { name: 'star', type: 'relationship', relationTo: 'stars', required: true, index: true },
    { name: 'voter', type: 'relationship', relationTo: 'users', required: true, index: true },
  ],
}
