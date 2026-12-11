import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { ImageResponse } from 'next/og'

/** The picture shown when a link to the site is shared (chat apps, social posts). */
export const alt = 'CRFS Summer Camps 2027'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

/** A five-pointed star as SVG (the image renderer's font has no ★). */
function Star({ size, colour }: { size: number; colour: string }) {
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 19 : 48
    const a = (Math.PI / 5) * i - Math.PI / 2
    pts.push(`${50 + r * Math.cos(a)},${52 + r * Math.sin(a)}`)
  }
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <polygon points={pts.join(' ')} fill={colour} />
    </svg>
  )
}

export default async function OpenGraphImage() {
  const logo = await readFile(join(process.cwd(), 'public/brand/crfs-logo-white-text.svg'))
  const logoSrc = `data:image/svg+xml;base64,${logo.toString('base64')}`
  const stars = [
    [90, 90, 34],
    [1080, 120, 26],
    [1010, 545, 40],
    [150, 560, 22],
    [600, 70, 18],
  ]
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'radial-gradient(ellipse at 50% 20%, #1d6378, #0b2f3a 60%, #061c23)',
        color: '#fff',
        fontFamily: 'sans-serif',
        position: 'relative',
        flexDirection: 'column',
      }}
    >
      <img src={logoSrc} alt="" height={64} style={{ marginBottom: 34 }} />
      {stars.map(([x, y, s], i) => (
        <div key={i} style={{ position: 'absolute', left: x, top: y, display: 'flex' }}>
          <Star size={s * 1.6} colour={i % 2 ? '#fff6da' : '#fec96b'} />
        </div>
      ))}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '40px 80px',
          borderRadius: 36,
          background: '#fec96b',
          color: '#0b2f3a',
          boxShadow: '0 30px 60px rgba(0,0,0,0.35)',
        }}
      >
        <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: 6 }}>ADMIT ONE · CRFS</div>
        <div style={{ fontSize: 92, fontWeight: 800, marginTop: 8 }}>Summer Camps 2027</div>
        <div style={{ fontSize: 34, marginTop: 10 }}>
          Christian Respite Family Service · Richmond, BC
        </div>
      </div>
    </div>,
    size,
  )
}
