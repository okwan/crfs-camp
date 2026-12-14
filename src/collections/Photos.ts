import type { Access, CollectionConfig, Payload, Where } from 'payload'
import { APIError } from 'payload'

import { hasRole } from '../access/roles'
import { requireStorage } from '../storage/requireStorage'
import { GROUPS } from '../admin/groups'

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))

/** Camps where this user has a sign-up that isn't cancelled. */
export async function familyCampIds(
  payload: Payload,
  userId: number | string,
): Promise<number[]> {
  const regs = await payload.find({
    collection: 'registrations',
    where: { and: [{ guardian: { equals: userId } }, { status: { not_equals: 'cancelled' } }] },
    depth: 0,
    pagination: false,
    overrideAccess: true,
    select: { camp: true },
  })
  return [...new Set(regs.docs.map((r) => idOf(r.camp)))]
}

/** True once a camp's album has closed to families (staff can still see and delete its photos). */
export const albumClosed = (camp: { albumClosesOn?: string | null }, now = Date.now()) =>
  Boolean(camp.albumClosesOn && new Date(camp.albumClosesOn).getTime() <= now)

/** Of these camps, the ones whose album is still open to families. */
async function openAlbums(payload: Payload, campIds: number[]): Promise<number[]> {
  if (!campIds.length) return []
  const camps = await payload.find({
    collection: 'camps',
    where: { id: { in: campIds } },
    depth: 0,
    pagination: false,
    overrideAccess: true,
    select: { albumClosesOn: true },
  })
  return camps.docs.filter((c) => !albumClosed(c)).map((c) => c.id)
}

/**
 * Organizers see every photo. Leaders see photos of camps they lead.
 * Families see the visible photos of camps their child is signed up for. Nobody else sees anything,
 * and this also guards the image files themselves. Once a camp's album closes, families lose access.
 */
const canRead: Access = async ({ req }) => {
  const { user } = req
  if (!user) return false
  if (hasRole(user, 'organizer')) return true
  const familyCamps = await openAlbums(req.payload, await familyCampIds(req.payload, user.id))
  const family: Where = { and: [{ camp: { in: familyCamps.length ? familyCamps : [0] } }, { hidden: { not_equals: true } }] }
  if (hasRole(user, 'leader')) return { or: [{ 'camp.leaders': { contains: user.id } }, family] } as Where
  return family
}

const isStaff: Access = ({ req: { user } }) => hasRole(user, 'organizer', 'leader')

/** Leaders may change only photos of camps they lead. */
const staffForCamp: Access = ({ req: { user } }) => {
  if (hasRole(user, 'organizer')) return true
  if (hasRole(user, 'leader')) return { 'camp.leaders': { contains: user!.id } } as Where
  return false
}

export const Photos: CollectionConfig = {
  slug: 'photos',
  labels: { singular: 'Photo', plural: 'Photos' },
  admin: {
    useAsTitle: 'filename',
    defaultColumns: ['filename', 'camp', 'caption', 'hidden', 'createdAt'],
    group: GROUPS.camps,
    description:
      'Private camp albums. Only families with a child in that camp, and staff, can see them.',
    components: { beforeListTable: ['/components/admin/photos/PhotoUpload'] },
  },
  access: {
    read: canRead,
    create: isStaff,
    update: staffForCamp,
    delete: staffForCamp,
  },
  defaultSort: '-createdAt',
  upload: {
    // On a hosted site, keep files in the S3 bucket (S3_BUCKET) or point PHOTOS_DIR at a persistent disk.
    staticDir: process.env.PHOTOS_DIR || 'photos',
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    // Our "Add photos" box above the list does many at once (shrunk in the browser, under the host's
    // upload size limit), so Payload's own Bulk Upload button would only be a second, worse way.
    bulkUpload: false,
    // Re-encoding the original drops EXIF data, including GPS location.
    resizeOptions: { width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true },
    formatOptions: { format: 'jpeg', options: { quality: 85 } },
    imageSizes: [
      { name: 'thumb', width: 600, height: 600, fit: 'cover', formatOptions: { format: 'jpeg', options: { quality: 78 } } },
    ],
    adminThumbnail: 'thumb',
    // Private: only the signed-in browser may keep a copy (for an hour), never a shared cache.
    modifyResponseHeaders: ({ headers }) => {
      headers.set('Cache-Control', 'private, max-age=3600')
      headers.set('Vary', 'Cookie')
      return headers
    },
  },
  fields: [
    { name: 'camp', type: 'relationship', relationTo: 'camps', required: true, index: true },
    { name: 'caption', type: 'text', maxLength: 200 },
    {
      name: 'consentConfirmed',
      type: 'checkbox',
      label: 'Everyone in this photo has photo consent',
      required: true,
      validate: (v: unknown) => v === true || 'Confirm that everyone in the photo has photo consent.',
    },
    {
      name: 'hidden',
      type: 'checkbox',
      label: 'Hide from families',
      admin: {
        description: 'For a photo that shouldn’t be shared after all.',
        components: { Cell: '/components/admin/photos/HiddenCell' },
      },
    },
    { name: 'uploadedBy', type: 'relationship', relationTo: 'users', admin: { readOnly: true } },
  ],
  hooks: {
    beforeOperation: [requireStorage],
    beforeChange: [
      async ({ data, req, operation }) => {
        const { user } = req
        if (operation === 'create' && user) data.uploadedBy = user.id
        // Leaders can add photos only to camps they lead.
        if (user && hasRole(user, 'leader') && !hasRole(user, 'organizer') && data.camp) {
          const camp = await req.payload.findByID({
            collection: 'camps',
            id: idOf(data.camp),
            depth: 0,
            overrideAccess: true,
            req,
          })
          if (!(camp.leaders ?? []).some((l) => idOf(l) === user.id)) {
            throw new APIError('You can add photos only to camps you lead.', 403)
          }
        }
        return data
      },
    ],
  },
}
