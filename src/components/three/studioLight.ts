import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/**
 * The star's photo-studio lighting, shared by the studio and the option tiles so a star looks
 * the same in both. Returns the reflections' texture, to dispose with the scene.
 */
export function studioLight(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
  // Soft reflections and film-style tone mapping.
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1.02
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const reflections = pmrem.fromScene(room, 0.04).texture
  scene.environment = reflections
  scene.environmentIntensity = 0.55
  room.traverse((o) => {
    const m = o as THREE.Mesh
    m.geometry?.dispose()
    ;(m.material as THREE.Material | undefined)?.dispose()
  })
  pmrem.dispose()
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c8f0, 1.3))
  const from = (colour: number, strength: number, x: number, y: number, z: number) => {
    const light = new THREE.DirectionalLight(colour, strength)
    light.position.set(x, y, z)
    scene.add(light)
  }
  from(0xfff3e0, 2, 3, 6, 8)
  // Cool and pink rims from behind, so the star stands out from its card.
  from(0xa9dcff, 1.6, -5, 4, -6)
  from(0xffb8dc, 1.6, 5, 3, -5)
  return reflections
}
