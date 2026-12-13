import { getPayload } from 'payload'

import { getCurrentUser } from '@/auth/currentUser'
import config from '@/payload.config'
import { canSeePicture, getPicture, MAX_PICTURE_BYTES, savePicture } from '@/star/pictures'

export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ locale: string; id: string }> }

/** A star's saved picture. Public stars' pictures are cached for good (the address changes with each new one). */
export async function GET(_req: Request, ctx: Ctx) {
  const id = Number((await ctx.params).id)
  const payload = await getPayload({ config: await config })
  const star = Number.isInteger(id)
    ? await payload.findByID({ collection: 'stars', id, depth: 0, overrideAccess: true }).catch(() => null)
    : null
  const user = star && star.status !== 'approved' ? await getCurrentUser() : null
  const picture = star && canSeePicture(user, star) ? await getPicture(payload, star.id) : null
  if (!star || !picture) return new Response('Not found.', { status: 404 })
  return new Response(new Uint8Array(picture.bytes), {
    headers: {
      'Content-Type': picture.type,
      'Cache-Control': star.status === 'approved' ? 'public, max-age=31536000, immutable' : 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

const STATUS = { saved: 201, 'not-found': 404, forbidden: 403, 'too-big': 413, 'not-an-image': 415, 'old-look': 409 } as const

/** Saves the picture the family's (or an organizer's) browser made: form fields `picture` and `look`. */
export async function POST(req: Request, ctx: Ctx) {
  const id = Number((await ctx.params).id)
  // Only from this site's own pages.
  const origin = req.headers.get('origin')
  if (origin && new URL(origin).host !== req.headers.get('host')) return new Response('Forbidden.', { status: 403 })
  if (Number(req.headers.get('content-length') ?? 0) > MAX_PICTURE_BYTES + 20_000)
    return new Response('Too big.', { status: 413 })
  const user = await getCurrentUser()
  if (!user) return new Response('Please sign in.', { status: 401 })
  const form = await req.formData().catch(() => null)
  const file = form?.get('picture')
  const lookText = form?.get('look')
  if (!Number.isInteger(id) || !(file instanceof Blob) || typeof lookText !== 'string')
    return new Response('Bad request.', { status: 400 })
  let look: unknown
  try {
    look = JSON.parse(lookText)
  } catch {
    return new Response('Bad request.', { status: 400 })
  }
  const payload = await getPayload({ config: await config })
  const result = await savePicture(payload, id, user, new Uint8Array(await file.arrayBuffer()), look)
  return new Response(result, { status: STATUS[result] })
}
