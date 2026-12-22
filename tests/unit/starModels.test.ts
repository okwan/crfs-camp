import { readdirSync, readFileSync } from 'node:fs'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { beforeAll, describe, expect, it } from 'vitest'

import { filesFor, unpackModel, type StarModel } from '@/components/three/idolBody'
import { ACCESSORIES, BODIES, HAIR_STYLES, OUTFIT_STYLES } from '@/star/options'

const DIR = 'public/models/stars/'
const open = (name: string): StarModel => {
  const f = readFileSync(`${DIR}${name}.bin`)
  return unpackModel(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer)
}
const cuts = (kind: string, list: readonly { id: string }[]) =>
  list.flatMap((o) => BODIES.map((b) => `${kind}-${o.id}-${b.id}`))
const hair = cuts('hair', HAIR_STYLES)
const outfits = cuts('outfit', OUTFIT_STYLES)
const extras = ACCESSORIES.filter((o) => o.id !== 'none').map((o) => `extra-${o.id}`)

// The models are baked by `pnpm bake:stars`; a new option without one would show the plain fallback star.
describe('star models', () => {
  beforeAll(() => MeshoptDecoder.ready)

  it('every option has a model, and no model is left over', () => {
    expect(readdirSync(DIR).sort()).toEqual(
      [...hair, ...outfits, ...extras].map((n) => `${n}.bin`).sort(),
    )
  })

  it.each([...hair, ...outfits, ...extras])('%s is whole', (name) => {
    const { pieces } = open(name)
    expect(pieces.length).toBeGreaterThan(0)
    for (const p of pieces) {
      expect(p.idx.length).toBeGreaterThan(0)
      expect(p.idx.reduce((a, b) => Math.max(a, b), 0)).toBeLessThan(p.shade.length)
      expect(p.pos.every((v) => Math.abs(v) < 2)).toBe(true)
    }
  })

  // Several hair names once shared one model, so children couldn't tell them apart.
  it('every hair style is its own shape for girls and boys, with places for hats and bows', () => {
    const seen = hair.map((name) => {
      const { pieces, spots } = open(name)
      expect(Object.keys(spots)).toEqual(expect.arrayContaining(['top', 'bow', 'flower', 'wide']))
      return pieces
        .filter((p) => p.role === 'hair')
        .map((p) => p.shade.length)
        .join()
    })
    expect(new Set(seen).size).toBe(hair.length)
  })

  // Picking girl or boy once barely changed the star.
  it('girls and boys wear a different cut of every outfit', () => {
    const size = (name: string) =>
      open(name)
        .pieces.map((p) => p.shade.length)
        .join()
    for (const { id } of OUTFIT_STYLES)
      expect(size(`outfit-${id}-boy`)).not.toBe(size(`outfit-${id}-girl`))
  })

  it('arms and legs come in pairs', () => {
    const joints = open('outfit-tee-girl').pieces.map((p) => p.joint)
    for (const limb of ['arm', 'leg'])
      expect(joints.filter((j) => j === `l-${limb}`)).toHaveLength(
        joints.filter((j) => j === `r-${limb}`).length,
      )
  })

  it('a look asks only for what it wears', () => {
    expect(filesFor({ body: 'boy', hairStyle: 'bob', outfitStyle: 'tux' })).toEqual([
      'hair-bob-boy',
      'outfit-tux-boy',
    ])
    expect(filesFor({ hairStyle: 'bob', outfitStyle: 'tux', accessory: 'none' })).toEqual([
      'hair-bob-girl',
      'outfit-tux-girl',
    ])
    expect(filesFor({ hairStyle: 'bob', outfitStyle: 'tux', accessory: 'cap' })).toContain(
      'extra-cap',
    )
  })
})
