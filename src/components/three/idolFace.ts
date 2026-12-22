import { HAIR_COLOURS, SKIN_TONES } from '@/star/options'

import type { Look } from './character'

/** Which eyes are closed: for a blink, or the wink in the finger-heart move. */
export type Lids = 'open' | 'both' | 'left'

const SIZE = 1024
const MID = SIZE / 2
/** Where things sit, matching the head sculpted in scripts/star-models/shapes.ts. */
const EYE = { x: 176, y: 596, w: 90, h: 114 }
/** Boys' eyes are a little smaller and less tall. */
const BOY_EYE = [0.94, 0.82]
const MOUTH = { y: 752, w: 46 }
const CHEEK = { x: 264, y: 728 }

/** Mixes two #rrggbb colours. */
function mix(a: string, b: string, t: number) {
  const part = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16)
  const out = [0, 1, 2].map((i) => Math.round(part(a, i) * (1 - t) + part(b, i) * t))
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

function starPath(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  inner: number,
  points = 5,
) {
  g.beginPath()
  for (let i = 0; i < points * 2; i++) {
    const a = (Math.PI / points) * i - Math.PI / 2
    const at = i % 2 ? inner : r
    g.lineTo(x + Math.cos(a) * at, y + Math.sin(a) * at)
  }
  g.closePath()
}

/** One eye, drawn round (0, 0). `side` is 1 for the star's left (right in the picture). */
function drawEye(
  g: CanvasRenderingContext2D,
  side: number,
  look: Look,
  kind: string,
  ink: string,
  iris: string,
  skin: string,
) {
  const { w, h } = EYE
  const girl = look.body !== 'boy'
  if (kind === 'happy') {
    g.strokeStyle = ink
    g.lineWidth = 15
    g.beginPath()
    g.moveTo(-w * 0.85, h * 0.22)
    g.quadraticCurveTo(0, -h * 0.62, w * 0.85, h * 0.22)
    g.stroke()
    if (girl) {
      g.lineWidth = 9
      g.beginPath()
      g.moveTo(w * 0.8, h * 0.12)
      g.lineTo(w * 1.16, -h * 0.08)
      g.stroke()
    }
    return
  }
  const shape = () => {
    g.beginPath()
    g.ellipse(0, 0, w * 0.84, h * 0.9, 0, 0, Math.PI * 2)
  }
  shape()
  g.fillStyle = '#fffdfd'
  g.fill()
  g.save()
  g.clip()
  const [iw, ih] = [w * 0.72, h * 0.84]
  const deep = '#160a18'
  const ground = g.createLinearGradient(0, -ih, 0, ih)
  ground.addColorStop(0, mix(iris, deep, 0.78))
  ground.addColorStop(0.5, mix(iris, deep, 0.4))
  ground.addColorStop(1, mix(iris, '#ffffff', 0.22))
  g.fillStyle = ground
  g.beginPath()
  g.ellipse(0, h * 0.04, iw, ih, 0, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = mix(iris, deep, 0.7)
  g.lineWidth = 5
  g.stroke()
  if (kind === 'starry') {
    starPath(g, 0, h * 0.06, iw * 0.86, iw * 0.44)
    g.fillStyle = '#ffd35c'
    g.fill()
    g.lineWidth = 6
    g.strokeStyle = '#fff3c4'
    g.stroke()
  } else {
    g.fillStyle = mix(iris, '#0c0610', 0.86)
    g.beginPath()
    g.ellipse(0, -h * 0.02, iw * 0.46, ih * 0.5, 0, 0, Math.PI * 2)
    g.fill()
    g.globalAlpha = 0.6
    g.fillStyle = mix(iris, '#ffffff', 0.55)
    g.beginPath()
    g.ellipse(0, h * 0.6, iw * 0.55, ih * 0.2, 0, 0, Math.PI * 2)
    g.fill()
    g.globalAlpha = 1
  }
  const lidShadow = g.createLinearGradient(0, -h, 0, -h * 0.35)
  lidShadow.addColorStop(0, 'rgba(40,15,50,.55)')
  lidShadow.addColorStop(1, 'rgba(40,15,50,0)')
  g.fillStyle = lidShadow
  g.fillRect(-w, -h, 2 * w, h)
  // Both eyes catch the light on the same side.
  g.fillStyle = '#ffffff'
  g.beginPath()
  g.ellipse(side * iw * 0.36, -h * 0.36, iw * 0.36, ih * 0.28, 0, 0, Math.PI * 2)
  g.fill()
  g.beginPath()
  g.arc(-side * iw * 0.42, h * 0.3, iw * 0.17, 0, Math.PI * 2)
  g.fill()
  if (kind === 'sparkle') {
    starPath(g, -side * iw * 0.38, -h * 0.2, 25, 7, 4)
    g.fill()
    starPath(g, side * iw * 0.3, h * 0.42, 15, 4, 4)
    g.fill()
  }
  const drop = kind === 'sleepy' ? h * 0.72 : 0
  if (drop) {
    g.fillStyle = mix(skin, '#8a3a3a', 0.12)
    g.fillRect(-w, -h, 2 * w, h * 0.1 + drop)
  }
  g.restore()

  g.fillStyle = ink
  if (drop) {
    g.strokeStyle = ink
    g.lineWidth = 15
    g.beginPath()
    g.moveTo(-w * 0.84, -h * 0.18)
    g.quadraticCurveTo(0, -h * 0.13, w * 0.9, -h * 0.18)
    if (girl) g.lineTo(w * 1.14, -h * 0.3)
    g.stroke()
  } else {
    // The upper lash: thickest at the outside, with a flick.
    g.beginPath()
    g.moveTo(-w * 0.86, -h * 0.2)
    g.bezierCurveTo(-w * 0.6, -h * 1.12, w * 0.6, -h * 1.14, w * 0.92, -h * 0.18)
    if (girl) g.lineTo(w * 1.2, -h * 0.42)
    g.lineTo(w * 0.98, h * 0.04)
    g.bezierCurveTo(w * 0.6, -h * 0.86, -w * 0.55, -h * 0.84, -w * 0.86, -h * 0.2)
    g.fill()
    if (girl) {
      g.strokeStyle = ink
      g.lineWidth = 8
      g.beginPath()
      for (const [x0, y0, x1, y1] of [
        [0.86, -0.42, 1.2, -0.68],
        [0.66, -0.68, 0.92, -0.98],
      ]) {
        g.moveTo(w * x0, h * y0)
        g.lineTo(w * x1, h * y1)
      }
      g.stroke()
    }
  }
  g.strokeStyle = mix(skin, '#8a3a3a', 0.45)
  g.lineWidth = 5
  g.beginPath()
  g.moveTo(-w * 0.35, h * 0.97)
  g.quadraticCurveTo(w * 0.1, h * 1.04, w * 0.5, h * 0.84)
  g.stroke()
}

function drawMouth(g: CanvasRenderingContext2D, kind: string, lip: string) {
  const { y, w } = MOUTH
  const dark = '#7a1f35'
  const pink = '#ff7f95'
  g.strokeStyle = lip
  g.lineWidth = 10
  switch (kind) {
    case 'grin': {
      g.fillStyle = dark
      g.beginPath()
      g.moveTo(MID - w * 1.15, y - 18)
      g.quadraticCurveTo(MID, y - 4, MID + w * 1.15, y - 18)
      g.bezierCurveTo(MID + w * 0.9, y + 52, MID - w * 0.9, y + 52, MID - w * 1.15, y - 18)
      g.fill()
      g.save()
      g.clip()
      g.fillStyle = '#ffffff'
      g.fillRect(MID - w * 1.2, y - 24, 2.4 * w, 22)
      g.fillStyle = pink
      g.beginPath()
      g.ellipse(MID, y + 36, w * 0.62, 18, 0, 0, Math.PI * 2)
      g.fill()
      g.restore()
      break
    }
    case 'sing':
      g.fillStyle = dark
      g.beginPath()
      g.ellipse(MID, y + 4, w * 0.56, w * 0.72, 0, 0, Math.PI * 2)
      g.fill()
      g.save()
      g.clip()
      g.fillStyle = pink
      g.beginPath()
      g.ellipse(MID, y + 34, w * 0.5, 17, 0, 0, Math.PI * 2)
      g.fill()
      g.restore()
      break
    case 'tongue':
      g.fillStyle = pink
      g.beginPath()
      g.ellipse(MID + 12, y + 20, 19, 24, 0, 0, Math.PI * 2)
      g.fill()
      g.lineWidth = 4
      g.strokeStyle = '#e25574'
      g.beginPath()
      g.moveTo(MID + 12, y + 10)
      g.lineTo(MID + 12, y + 28)
      g.stroke()
      g.strokeStyle = lip
      g.lineWidth = 10
      g.beginPath()
      g.moveTo(MID - w, y - 10)
      g.quadraticCurveTo(MID, y + 22, MID + w, y - 10)
      g.stroke()
      break
    case 'smirk':
      g.beginPath()
      g.moveTo(MID - w * 0.6, y + 2)
      g.quadraticCurveTo(MID + w * 0.35, y + 14, MID + w * 0.95, y - 18)
      g.stroke()
      break
    default:
      g.beginPath()
      g.moveTo(MID - w * 0.8, y - 9)
      g.quadraticCurveTo(MID, y + 20, MID + w * 0.8, y - 9)
      g.stroke()
  }
}

/** The face as a flat picture on skin, wrapped over the front of the head. */
export function drawIdolFace(look: Required<Look>, lids: Lids = 'open') {
  const c = document.createElement('canvas')
  c.width = c.height = SIZE
  const g = c.getContext('2d')!
  const skin = SKIN_TONES[look.skin] ?? SKIN_TONES[0]
  const hair = HAIR_COLOURS[look.hairColour] ?? HAIR_COLOURS[0]
  g.fillStyle = skin
  g.fillRect(0, 0, SIZE, SIZE)
  g.lineCap = g.lineJoin = 'round'
  const ink = mix('#2a1420', hair, 0.12)
  // Bright hair colours carry into the eyes; everyone else has brown ones.
  const iris =
    look.hairColour >= 4
      ? hair
      : ['#a0622f', '#a0622f', '#8a5230', '#8a5230', '#7a4526', '#7a4526'][look.skin]

  const boyish = look.body === 'boy'
  const blush = (look.blush ?? 2) / (boyish ? 7 : 4)
  if (blush > 0)
    for (const s of [-1, 1]) {
      g.save()
      g.globalAlpha = 0.35 + blush * 0.65
      g.translate(MID + s * CHEEK.x, CHEEK.y)
      const glow = g.createRadialGradient(0, 0, 4, 0, 0, 74)
      glow.addColorStop(0, 'rgba(255,92,120,.75)')
      glow.addColorStop(1, 'rgba(255,92,120,0)')
      g.scale(1, 0.62)
      g.fillStyle = glow
      g.fillRect(-80, -80, 160, 160)
      g.scale(1, 1 / 0.62)
      g.strokeStyle = 'rgba(235,70,105,.55)'
      g.lineWidth = 5
      for (const q of [-14, 2, 18]) {
        g.beginPath()
        g.moveTo(q + 5, -9)
        g.lineTo(q - 4, 9)
        g.stroke()
      }
      g.restore()
    }

  const size = 0.8 + ((look.eyeSize ?? 2) / 4) * 0.4
  for (const s of [-1, 1]) {
    const shut =
      lids === 'both' || (lids === 'left' && s === 1) || (look.eyes === 'wink' && s === -1)
    g.save()
    g.translate(MID + s * EYE.x, EYE.y)
    const [wide, tall] = look.body === 'boy' ? BOY_EYE : [1, 1]
    g.scale(s * size * wide, size * tall)
    drawEye(g, s, look, shut ? 'happy' : look.eyes, ink, iris, skin)
    g.restore()
    g.strokeStyle = mix(mix(hair, '#20101a', 0.35), skin, look.skin >= 4 ? 0 : 0.1)
    const boy = look.body === 'boy'
    g.lineWidth = boy ? 23 : 11
    const y = EYE.y - EYE.h * size * (boy ? BOY_EYE[1] : 1) - (boy ? 30 : 34)
    g.beginPath()
    g.moveTo(MID + s * (EYE.x - 44), y + 6)
    if (boy) g.quadraticCurveTo(MID + s * (EYE.x + 14), y - 14, MID + s * (EYE.x + 62), y + 2)
    else g.quadraticCurveTo(MID + s * EYE.x, y - 18, MID + s * (EYE.x + 50), y + 8)
    g.stroke()
  }
  drawMouth(g, look.mouth, boyish ? mix(skin, '#6b2a2a', 0.7) : mix(skin, '#c2274f', 0.78))
  return c
}
