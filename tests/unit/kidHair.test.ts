import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { variantFor } from '@/components/three/kidBody'
import { growHair } from '@/components/three/kidHair'
import { BODIES, HAIR_STYLES } from '@/star/options'

// Several hair names once shared one model, so children couldn't tell them apart.
describe('hair styles', () => {
  it.each(BODIES.map((b) => b.id as 'girl' | 'boy'))('every style is its own shape for a %s', (body) => {
    const seen = HAIR_STYLES.map(({ id }) => {
      const mat = new THREE.MeshBasicMaterial()
      const { meshes } = growHair(new THREE.Object3D(), new THREE.Vector3(), body, id, mat, mat)
      const shape = meshes.map((m) => {
        m.geometry.computeBoundingBox()
        const { min, max } = m.geometry.boundingBox!
        return [m.geometry.attributes.position.count, ...min.toArray(), ...max.toArray()].join()
      })
      return `${variantFor({ body, hairStyle: id })} ${shape.join('|')}`
    })
    expect(new Set(seen).size).toBe(HAIR_STYLES.length)
  })
})
