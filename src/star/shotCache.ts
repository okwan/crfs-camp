/**
 * Saved pictures of the 3D star, kept apart from the 3D code so a tile can show a picture
 * made on an earlier visit straight away, before three.js has even loaded.
 */
import type { StarChoices } from './options'

type Look = Partial<StarChoices>

/** Which part of the star a picture shows. Matches the option tiles' crops. */
export type ShotCrop = 'full' | 'head' | 'face' | 'body' | 'extra'

const cache = new Map<string, string>()

/** Bump when the star's look changes, so saved pictures from older code are not reused. */
const VERSION = 'idol-2'
const STORE = 'star-pictures'

/** Only the picks a picture can show, so changing (say) the eyes leaves outfit pictures alone. */
const SHOWS: Record<ShotCrop, (keyof Look)[]> = {
  full: [
    'body',
    'skin',
    'hairStyle',
    'hairColour',
    'eyes',
    'mouth',
    'eyeSize',
    'blush',
    'outfit',
    'accent',
    'outfitStyle',
    'pattern',
    'accessory',
    'performerType',
    'stage',
    'effect',
    'glow',
  ],
  head: [
    'body',
    'skin',
    'hairStyle',
    'hairColour',
    'eyes',
    'mouth',
    'eyeSize',
    'blush',
    'accessory',
    'performerType',
    'stage',
  ],
  extra: [
    'body',
    'skin',
    'hairStyle',
    'hairColour',
    'eyes',
    'mouth',
    'eyeSize',
    'blush',
    'accessory',
    'performerType',
    'stage',
  ],
  face: [
    'body',
    'skin',
    'hairStyle',
    'hairColour',
    'eyes',
    'mouth',
    'eyeSize',
    'blush',
    'accessory',
    'performerType',
    'stage',
  ],
  body: [
    'body',
    'skin',
    'hairStyle',
    'hairColour',
    'outfit',
    'accent',
    'outfitStyle',
    'pattern',
    'accessory',
    'performerType',
    'stage',
  ],
}

/** The look as one picture sees it, with everything else left at the defaults. */
export function shotLook(look: Look, crop: ShotCrop): Look {
  const out: Record<string, unknown> = {}
  for (const k of SHOWS[crop]) if (look[k] !== undefined) out[k] = look[k]
  return out as Look
}

export function shotKey(look: Look, crop: ShotCrop, px: number) {
  return `${VERSION}/${crop}/${px}/${JSON.stringify(shotLook(look, crop))}`
}

/** A picture made earlier, in this visit or a past one (kept in the browser's cache storage). */
export async function saved(key: string): Promise<string | null> {
  const mem = cache.get(key)
  if (mem) return mem
  try {
    if (typeof caches === 'undefined') return null
    const hit = await (await caches.open(STORE)).match(`/__star/${encodeURIComponent(key)}`)
    if (!hit) return null
    const url = URL.createObjectURL(await hit.blob())
    remember(key, url)
    return url
  } catch {
    return null
  }
}

export function remember(key: string, url: string) {
  cache.set(key, url)
  if (cache.size > 600) {
    const first = cache.keys().next().value!
    URL.revokeObjectURL(cache.get(first)!)
    cache.delete(first)
  }
}

/** A saved picture, without making one. Instant on a return visit. */
export function savedSnapshot(look: Look, crop: ShotCrop, px = 200) {
  return saved(shotKey(look, crop, px))
}

/** Keeps a new picture for later visits. */
export function keep(key: string, blob: Blob) {
  if (typeof caches === 'undefined') return
  caches
    .open(STORE)
    .then((c) => c.put(`/__star/${encodeURIComponent(key)}`, new Response(blob)))
    .catch(() => {})
}
