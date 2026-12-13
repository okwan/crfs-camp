import type { Payload } from 'payload'

import { hasRole } from '../access/roles'
import type { Star, User } from '../payload-types'

import { DEFAULT_CHOICES } from './options'

/** Largest picture accepted. A 560px star is usually 20 to 60 KB. */
export const MAX_PICTURE_BYTES = 300_000

export type PictureType = 'image/webp' | 'image/png'

/** What the bytes really are, from their first bytes (never the name or header the browser sent). */
export function pictureType(bytes: Uint8Array): PictureType | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to))
  if (bytes.length > 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp'
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (bytes.length > 8 && png.every((b, i) => bytes[i] === b)) return 'image/png'
  return null
}

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))

/** The star's full look, as the browser draws it (defaults filled in). */
export const lookOf = (star: Pick<Star, 'choices'>) => ({ ...DEFAULT_CHOICES, ...((star.choices ?? {}) as object) })

/** JSON with sorted keys, so two looks compare equal whatever order their keys came in. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`
  if (v && typeof v === 'object')
    return `{${Object.keys(v)
      .sort()
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`)
      .join(',')}}`
  return JSON.stringify(v)
}

export const sameLook = (a: unknown, b: unknown) => stable(a) === stable(b)

const isOwner = (user: Pick<User, 'id'> | null | undefined, star: Pick<Star, 'guardian'>) =>
  Boolean(user && idOf(star.guardian) === user.id)

/** Who may see a star's picture: anyone once approved, before that the family and organizers. */
export const canSeePicture = (user: Pick<User, 'id' | 'role'> | null | undefined, star: Pick<Star, 'status' | 'guardian'>) =>
  star.status === 'approved' || isOwner(user, star) || hasRole(user, 'organizer')

/** Who may save one: the star's family, or an organizer (who fills in older stars by viewing the gallery). */
export const canSavePicture = (user: Pick<User, 'id' | 'role'> | null | undefined, star: Pick<Star, 'guardian'>) =>
  isOwner(user, star) || hasRole(user, 'organizer')

export async function getPicture(payload: Payload, starId: number) {
  const found = await payload.find({
    collection: 'star-pictures',
    where: { star: { equals: starId } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const doc = found.docs[0]
  return doc ? { type: doc.type as PictureType, bytes: Buffer.from(doc.data, 'base64') } : null
}

export type SaveResult = 'saved' | 'not-found' | 'forbidden' | 'too-big' | 'not-an-image' | 'old-look'

/**
 * Keeps the picture the browser made of `star`. It must be a real webp or png, small, and of the
 * star's current look (so a picture made before the child changed their star is refused).
 */
export async function savePicture(
  payload: Payload,
  starId: number,
  user: Pick<User, 'id' | 'role'> | null,
  bytes: Uint8Array,
  look: unknown,
): Promise<SaveResult> {
  const star = await payload.findByID({ collection: 'stars', id: starId, depth: 0, overrideAccess: true }).catch(() => null)
  if (!star) return 'not-found'
  if (!canSavePicture(user, star)) return 'forbidden'
  if (bytes.length > MAX_PICTURE_BYTES) return 'too-big'
  const type = pictureType(bytes)
  if (!type) return 'not-an-image'
  if (!sameLook(look, lookOf(star))) return 'old-look'

  await payload.delete({ collection: 'star-pictures', where: { star: { equals: star.id } }, overrideAccess: true })
  await payload.create({
    collection: 'star-pictures',
    data: { star: star.id, type, data: Buffer.from(bytes).toString('base64') },
    overrideAccess: true,
  })
  await payload.update({
    collection: 'stars',
    id: star.id,
    data: { pictureAt: new Date().toISOString() },
    overrideAccess: true,
    context: { pictureSaved: true },
  })
  return 'saved'
}
