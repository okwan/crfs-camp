import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { GET, POST } from '@/app/(frontend)/[locale]/star/[id]/picture/route'
import type { Star, User } from '@/payload-types'
import { DEFAULT_CHOICES } from '@/star/options'
import { pictureUrl } from '@/star/pictureUrl'
import { canSavePicture, canSeePicture, lookOf, MAX_PICTURE_BYTES, pictureType, sameLook, savePicture } from '@/star/pictures'
import { getCurrentContest } from '@/star/server'

import { cleanUp, makeUser, signInAs, testPayload } from './helpers'

// The smallest real files of each kind: just their signatures and a little padding.
const WEBP = new Uint8Array([...Buffer.from('RIFF'), 30, 0, 0, 0, ...Buffer.from('WEBPVP8 '), ...new Array(18).fill(0)])
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(20).fill(1)])
const GIF = new Uint8Array([...Buffer.from('GIF89a'), ...new Array(20).fill(0)])

const ctx = (id: number | string) => ({ params: Promise.resolve({ locale: 'en', id: String(id) }) })
const post = (id: number, picture: Uint8Array | null, look: unknown, headers: Record<string, string> = {}) => {
  const body = new FormData()
  if (picture) body.set('picture', new Blob([new Uint8Array(picture)], { type: 'image/webp' }))
  if (look !== undefined) body.set('look', typeof look === 'string' ? look : JSON.stringify(look))
  return POST(new Request(`http://localhost:3000/en/star/${id}/picture`, { method: 'POST', body, headers }), ctx(id))
}

describe('saved star pictures', () => {
  let parent: User
  let other: User
  let organizer: User
  let star: Star
  const choices = { ...DEFAULT_CHOICES, creatorName: 'Hana' }

  beforeAll(async () => {
    const payload = await testPayload()
    parent = await makeUser('parent')
    other = await makeUser('parent')
    organizer = await makeUser('organizer')
    const contest = (await getCurrentContest(payload, 'en'))!
    star = await payload.create({
      collection: 'stars',
      overrideAccess: true,
      data: { contest: contest.id, guardian: parent.id, starName: 'Pixel Pop', creatorName: 'Hana', choices, status: 'draft' },
    })
  })
  afterAll(async () => {
    await signInAs(null)
    await cleanUp()
  })

  it('knows a picture by its first bytes', () => {
    expect(pictureType(WEBP)).toBe('image/webp')
    expect(pictureType(PNG)).toBe('image/png')
    expect(pictureType(GIF)).toBeNull()
    expect(pictureType(new Uint8Array(4))).toBeNull()
  })

  it('compares looks whatever order their keys are in', () => {
    expect(sameLook({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2 }], a: 1 })).toBe(true)
    expect(sameLook({ a: 1, b: undefined }, { a: 1 })).toBe(true)
    expect(sameLook({ a: 1 }, { a: 2 })).toBe(false)
    expect(lookOf({ choices: null })).toEqual(DEFAULT_CHOICES)
  })

  it('lets the family and organizers save, and everyone see an approved star', () => {
    expect(canSavePicture(parent, star)).toBe(true)
    expect(canSavePicture(organizer, star)).toBe(true)
    expect(canSavePicture(other, star)).toBe(false)
    expect(canSavePicture(null, star)).toBe(false)
    expect(canSeePicture(null, star)).toBe(false)
    expect(canSeePicture(null, { ...star, status: 'approved' })).toBe(true)
    expect(pictureUrl('en', { id: 3, pictureAt: null })).toBeUndefined()
    // A picture from before the star's looks changed is not shown.
    expect(pictureUrl('en', { id: 3, pictureAt: '2026-12-01T00:00:00.000Z' })).toBeUndefined()
    expect(pictureUrl('zh', { id: 3, pictureAt: '2027-01-01T00:00:00.000Z' })).toBe(`/zh/star/3/picture?v=${Date.parse('2027-01-01T00:00:00.000Z')}`)
  })

  it('refuses what is not a fresh, small picture of this star from its family', async () => {
    const payload = await testPayload()
    const look = lookOf(star)
    expect(await savePicture(payload, 999999, parent, WEBP, look)).toBe('not-found')
    expect(await savePicture(payload, star.id, other, WEBP, look)).toBe('forbidden')
    expect(await savePicture(payload, star.id, parent, new Uint8Array(MAX_PICTURE_BYTES + 1), look)).toBe('too-big')
    expect(await savePicture(payload, star.id, parent, GIF, look)).toBe('not-an-image')
    expect(await savePicture(payload, star.id, parent, WEBP, { ...look, skin: 99 })).toBe('old-look')
  })

  it('saves through the page address and serves it back only to who may see it', async () => {
    await signInAs(null)
    expect((await post(star.id, WEBP, lookOf(star))).status).toBe(401)

    await signInAs(parent.email)
    expect((await post(star.id, WEBP, lookOf(star), { origin: 'https://elsewhere.example' })).status).toBe(403)
    expect((await post(star.id, null, lookOf(star))).status).toBe(400)
    expect((await post(star.id, WEBP, '{not json')).status).toBe(400)
    expect((await post(star.id, WEBP, lookOf(star))).status).toBe(201)

    const payload = await testPayload()
    const saved = await payload.findByID({ collection: 'stars', id: star.id, depth: 0, overrideAccess: true })
    expect(saved.pictureAt).toBeTruthy()

    // The family sees its draft star's picture; a stranger doesn't.
    const mine = await GET(new Request('http://localhost/'), ctx(star.id))
    expect(mine.status).toBe(200)
    expect(mine.headers.get('content-type')).toBe('image/webp')
    expect(mine.headers.get('cache-control')).toContain('no-store')
    expect(new Uint8Array(await mine.arrayBuffer())).toEqual(WEBP)
    await signInAs(other.email)
    expect((await GET(new Request('http://localhost/'), ctx(star.id))).status).toBe(404)

    // Approved: anyone, cached for good.
    await payload.update({ collection: 'stars', id: star.id, data: { status: 'approved' }, overrideAccess: true })
    await signInAs(null)
    const open = await GET(new Request('http://localhost/'), ctx(star.id))
    expect(open.status).toBe(200)
    expect(open.headers.get('cache-control')).toContain('immutable')
    expect((await GET(new Request('http://localhost/'), ctx('nope'))).status).toBe(404)

    // An organizer can replace it (one picture per star).
    expect(await savePicture(payload, star.id, organizer, PNG, lookOf(star))).toBe('saved')
    const pics = await payload.find({ collection: 'star-pictures', where: { star: { equals: star.id } }, overrideAccess: true })
    expect(pics.totalDocs).toBe(1)
    expect(pics.docs[0].type).toBe('image/png')

    // A big picture, just under the limit, still fits.
    const big = new Uint8Array(MAX_PICTURE_BYTES)
    big.set(WEBP)
    expect(await savePicture(payload, star.id, parent, big, lookOf(star))).toBe('saved')
  })

  it('forgets the picture when the look changes, and deletes it with the star', async () => {
    const payload = await testPayload()
    // Same look again: the picture stays.
    let s = await payload.update({ collection: 'stars', id: star.id, data: { choices: { ...choices } }, overrideAccess: true })
    expect(s.pictureAt).toBeTruthy()
    s = await payload.update({ collection: 'stars', id: star.id, data: { choices: { ...choices, skin: 3 } }, overrideAccess: true })
    expect(s.pictureAt).toBeFalsy()

    await payload.delete({ collection: 'stars', id: star.id, overrideAccess: true })
    const pics = await payload.find({ collection: 'star-pictures', where: { star: { equals: star.id } }, overrideAccess: true })
    expect(pics.totalDocs).toBe(0)
  })
})
