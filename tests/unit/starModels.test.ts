import { readdirSync, readFileSync } from 'node:fs'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { beforeAll, describe, expect, it } from 'vitest'

import { filesFor, unpackModel, type StarModel } from '@/components/three/idolBody'
import { ACCESSORIES, HAIR_STYLES, OUTFIT_STYLES } from '@/star/options'

const DIR = 'public/models/stars/'
const open = (name: string): StarModel => {
  const f = readFileSync(`${DIR}${name}.bin`)
  return unpackModel(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer)
}
const named = (kind: string, list: readonly { id: string }[]) =>
  list.filter((o) => o.id !== 'none').map((o) => `${kind}-${o.id}`)
const hair = named('hair', HAIR_STYLES)
const outfits = named('outfit', OUTFIT_STYLES)
const extras = named('extra', ACCESSORIES)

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
  it('every hair style is its own shape, with places for hats and bows', () => {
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

  it('arms and legs come in pairs', () => {
    const joints = open('outfit-tee').pieces.map((p) => p.joint)
    for (const limb of ['arm', 'leg'])
      expect(joints.filter((j) => j === `l-${limb}`)).toHaveLength(
        joints.filter((j) => j === `r-${limb}`).length,
      )
  })

  it('a look asks only for what it wears', () => {
    expect(filesFor({ hairStyle: 'bob', outfitStyle: 'tux', accessory: 'none' })).toEqual([
      'hair-bob',
      'outfit-tux',
    ])
    expect(filesFor({ hairStyle: 'bob', outfitStyle: 'tux', accessory: 'cap' })).toContain(
      'extra-cap',
    )
  })
})
