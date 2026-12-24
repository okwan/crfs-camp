/**
 * A small software synthesizer: every sound in the camp's music is worked out here from sine
 * waves, saw waves and noise. No recordings or samples are used, so nothing needs a licence.
 */
export const SR = 44100

/** Repeatable noise, so baking twice gives the same file. */
export function seeded(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 2147483648 - 1
  }
}

const NOTES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
/** "F#4" → its MIDI number (A4 = 69). */
export function midi(name: string) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name)
  if (!m) throw new Error(`Not a note: ${name}`)
  return NOTES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (Number(m[3]) + 1)
}
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12)

export class Bus {
  l: Float32Array
  r: Float32Array
  constructor(public n: number) {
    this.l = new Float32Array(n)
    this.r = new Float32Array(n)
  }
  add(i: number, v: number, pan = 0) {
    if (i < 0 || i >= this.n) return
    this.l[i] += v * Math.min(1, 1 - pan)
    this.r[i] += v * Math.min(1, 1 + pan)
  }
  mix(from: Bus, gain: number) {
    for (let i = 0; i < this.n; i++) {
      this.l[i] += from.l[i] * gain
      this.r[i] += from.r[i] * gain
    }
  }
}

/** A saw wave from phase p (0 to 1) with its corner rounded off, so high notes don't buzz. */
function saw(p: number, d: number) {
  let v = 2 * p - 1
  if (p < d) {
    const t = p / d
    v -= t + t - t * t - 1
  } else if (p > 1 - d) {
    const t = (p - 1) / d
    v -= t * t + t + t + 1
  }
  return v
}

/** A two-pole filter that can be swept while it runs. */
class Filter {
  a = 0
  b = 0
  g = 0
  k = 0
  h = 0
  set(freq: number, q: number) {
    this.g = Math.tan((Math.PI * Math.min(freq, SR * 0.45)) / SR)
    this.k = 1 / q
    this.h = 1 / (1 + this.g * (this.g + this.k))
  }
  run(x: number) {
    const v3 = x - this.b
    const v1 = this.h * (this.a + this.g * v3)
    const v2 = this.b + this.g * v1
    this.a = 2 * v1 - this.a
    this.b = 2 * v2 - this.b
    return { low: v2, band: v1, high: x - this.k * v1 - v2 }
  }
}

/** Fade in, hold, fade out: 0 to 1. */
const env = (t: number, len: number, attack: number, release: number) =>
  Math.min(1, t / attack) * (t < len ? 1 : Math.max(0, 1 - (t - len) / release) ** 2)

export type SawVoice = {
  voices: number
  detune: number
  attack: number
  release: number
  /** Filter: where it opens to, where it settles, and how fast. */
  bright: number
  dark: number
  fall: number
  q?: number
  /** How fast the note itself dies away (0 = holds). */
  decay?: number
  vibrato?: number
  /** Adds a square wave an octave below. */
  sub?: number
  width?: number
}

/** The main instrument: a stack of slightly out-of-tune saws through a closing filter. */
export function saws(bus: Bus, at: number, len: number, note: number, gain: number, v: SawVoice, pan = 0) {
  const start = Math.round(at * SR)
  const n = Math.round((len + v.release) * SR)
  const f0 = hz(note)
  const rnd = seeded(note * 7919 + 13)
  const osc = Array.from({ length: v.voices }, (_, i) => {
    const spread = v.voices > 1 ? (i / (v.voices - 1)) * 2 - 1 : 0
    return { p: (rnd() + 1) / 2, f: f0 * 2 ** ((spread * v.detune) / 1200), pan: spread * (v.width ?? 0) }
  })
  const [fl, fr] = [new Filter(), new Filter()]
  let sub = 0
  const g = gain / Math.sqrt(v.voices)
  for (let i = 0; i < n; i++) {
    const t = i / SR
    if (i % 16 === 0) {
      const cut = v.dark + (v.bright - v.dark) * Math.exp(-t * v.fall)
      fl.set(cut, v.q ?? 0.8)
      fr.set(cut, v.q ?? 0.8)
    }
    const bend = v.vibrato ? 1 + Math.sin(t * 34) * v.vibrato * Math.min(1, Math.max(0, t - 0.12) * 6) : 1
    let [l, r] = [0, 0]
    for (const o of osc) {
      const d = (o.f * bend) / SR
      o.p += d
      if (o.p >= 1) o.p -= 1
      const s = saw(o.p, d)
      l += s * (1 - o.pan)
      r += s * (1 + o.pan)
    }
    if (v.sub) {
      sub = (sub + f0 / 2 / SR) % 1
      const s = Math.tanh(Math.sin(sub * 2 * Math.PI) * 3) * v.sub * Math.sqrt(v.voices)
      l += s
      r += s
    }
    const e = env(t, len, v.attack, v.release) * (v.decay ? Math.exp(-t * v.decay) : 1) * g
    const j = start + i
    if (j < 0 || j >= bus.n) continue
    bus.l[j] += fl.run(l).low * e * Math.min(1, 1 - pan)
    bus.r[j] += fr.run(r).low * e * Math.min(1, 1 + pan)
  }
}

/** A sung-sounding "ah": a buzz through the three resonances of an open mouth. */
export function voice(bus: Bus, at: number, len: number, note: number, gain: number, pan = 0) {
  const start = Math.round(at * SR)
  const f0 = hz(note)
  const mouth = ([[850, 7, 1], [1350, 9, 0.6], [2900, 11, 0.32], [3700, 12, 0.16]] as const).map(([f, q, a]) => {
    const flt = new Filter()
    flt.set(f, q)
    return { flt, a: a / q * 3 }
  })
  let p = 0
  for (let i = 0; i < (len + 0.09) * SR; i++) {
    const t = i / SR
    // Slides up into the note, then a little vibrato.
    const f = f0 * 2 ** ((-1.6 * Math.exp(-t * 38) + 0.16 * Math.sin(t * 36) * Math.min(1, Math.max(0, t - 0.15) * 5)) / 12)
    p += f / SR
    if (p >= 1) p -= 1
    const s = saw(p, f / SR)
    let v = 0
    for (const m of mouth) v += m.flt.run(s).band * m.a
    bus.add(start + i, v * env(t, len, 0.012, 0.09) * gain, pan)
  }
}

/** A glassy bell. */
export function bell(bus: Bus, at: number, note: number, gain: number, pan = 0, fall = 5) {
  const start = Math.round(at * SR)
  const w = hz(note) * 2 * Math.PI
  for (let i = 0; i < 1.1 * SR; i++) {
    const t = i / SR
    const v = Math.sin(w * t + 1.6 * Math.exp(-t * 14) * Math.sin(w * 3.5 * t)) + 0.3 * Math.sin(w * 2 * t) * Math.exp(-t * 6)
    bus.add(start + i, v * Math.exp(-t * fall) * Math.min(1, t * 900) * gain, pan)
  }
}

/** Bass: a round sine with a filtered saw on top. */
export function bass(bus: Bus, at: number, len: number, note: number, gain: number, bright = 900) {
  const start = Math.round(at * SR)
  const f = hz(note)
  const flt = new Filter()
  let p = 0
  for (let i = 0; i < (len + 0.03) * SR; i++) {
    const t = i / SR
    if (i % 16 === 0) flt.set(140 + bright * Math.exp(-t * 14), 1.4)
    p = (p + f / SR) % 1
    const s = Math.sin(p * 2 * Math.PI) * 0.75 + flt.run(saw(p, f / SR)).low * 0.6
    bus.add(start + i, Math.tanh(s * 1.3) * env(t, len, 0.004, 0.03) * gain)
  }
}

export function kick(bus: Bus, at: number, gain: number) {
  const start = Math.round(at * SR)
  let p = 0
  for (let i = 0; i < 0.34 * SR; i++) {
    const t = i / SR
    p += (47 + 150 * Math.exp(-t * 38) + 900 * Math.exp(-t * 420)) / SR
    bus.add(start + i, Math.tanh(Math.sin(p * 2 * Math.PI) * 1.8) * Math.exp(-t * 9) * Math.min(1, (0.34 - t) * 40) * gain)
  }
}

/** Filtered noise: hats, snares, shakers and cymbals. */
export function hiss(bus: Bus, at: number, gain: number, freq: number, fall: number, kind: 'high' | 'band' = 'high', pan = 0, q = 0.8) {
  const start = Math.round(at * SR)
  const rnd = seeded(Math.round(freq * 3 + fall))
  const flt = new Filter()
  flt.set(freq, q)
  for (let i = 0; i < Math.min(2.5, 7 / fall) * SR; i++) {
    const t = i / SR
    bus.add(start + i, flt.run(rnd())[kind] * Math.exp(-t * fall) * Math.min(1, t * 2000) * gain, pan)
  }
}

/** Several hands, not quite together. */
export function clap(bus: Bus, at: number, gain: number) {
  for (const [d, g, pan] of [[0, 0.55, -0.4], [0.011, 0.65, 0.4], [0.023, 1, 0]] as const)
    hiss(bus, at + d, gain * g, 1500 + pan * 300, d === 0.023 ? 17 : 70, 'band', pan, 1.1)
}

export function snare(bus: Bus, at: number, gain: number) {
  const start = Math.round(at * SR)
  for (let i = 0; i < 0.16 * SR; i++) {
    const t = i / SR
    bus.add(start + i, Math.sin(2 * Math.PI * (185 * t + 2.2 * (1 - Math.exp(-t * 45)))) * Math.exp(-t * 26) * gain * 0.7)
  }
  hiss(bus, at, gain * 0.55, 1900, 19)
}

export function tom(bus: Bus, at: number, note: number, gain: number, pan = 0) {
  const start = Math.round(at * SR)
  const f = hz(note)
  let p = 0
  for (let i = 0; i < 0.35 * SR; i++) {
    const t = i / SR
    p += (f * (1 + 0.9 * Math.exp(-t * 28))) / SR
    bus.add(start + i, Math.sin(p * 2 * Math.PI) * Math.exp(-t * 11) * gain * Math.min(1, (0.35 - t) * 40), pan)
  }
}

/** A whoosh that rises into the next part. */
export function riser(bus: Bus, at: number, len: number, gain: number) {
  const start = Math.round(at * SR)
  const rnd = seeded(77)
  const flt = new Filter()
  for (let i = 0; i < len * SR; i++) {
    const k = i / (len * SR)
    if (i % 32 === 0) flt.set(500 * 14 ** k, 2.2)
    bus.add(start + i, flt.run(rnd()).band * k * k * gain * Math.min(1, (1 - k) * 60), Math.sin(k * 14) * 0.4)
  }
}

/** Echoes that bounce from side to side. */
export function echo(src: Bus, time: number, feedback: number) {
  const out = new Bus(src.n)
  const d = Math.round(time * SR)
  let [a, b] = [0, 0]
  for (let i = d; i < src.n; i++) {
    // Each repeat is a little duller than the last.
    a += (src.l[i - d] + src.r[i - d] + out.r[i - d] * feedback * 2 - a) * 0.35
    b += (out.l[i - d] * 2 * feedback - b) * 0.35
    out.l[i] = a * 0.5
    out.r[i] = b * 0.5
  }
  return out
}

/** The sound of a big room. */
export function room(src: Bus, size: number) {
  const out = new Bus(src.n)
  for (const [ch, off] of [['l', 0], ['r', 23]] as const) {
    const sum = new Float32Array(src.n)
    for (const len of [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617]) {
      const buf = new Float32Array(len + off)
      let [j, dull] = [0, 0]
      for (let i = 0; i < src.n; i++) {
        const y = buf[j]
        dull = y * 0.72 + dull * 0.28
        buf[j] = (src.l[i] + src.r[i]) * 0.03 + dull * size
        sum[i] += y
        if (++j === buf.length) j = 0
      }
    }
    for (const len of [556, 441, 341, 225]) {
      const buf = new Float32Array(len + off)
      let j = 0
      for (let i = 0; i < src.n; i++) {
        const y = buf[j]
        buf[j] = sum[i] + y * 0.5
        sum[i] = y - sum[i]
        if (++j === buf.length) j = 0
      }
    }
    // Keep the low end dry and clear.
    let low = 0
    for (let i = 0; i < src.n; i++) {
      low += (sum[i] - low) * 0.035
      out[ch][i] = sum[i] - low
    }
  }
  return out
}

/** Dips the sound each time the kick hits, for the pumping feel of dance music. */
export function pump(bus: Bus, kicks: number[], depth: number, back = 0.24) {
  for (const at of kicks) {
    const s = Math.round(at * SR)
    for (let i = Math.max(0, -s); i < back * SR && s + i < bus.n; i++) {
      const k = i / (back * SR)
      const g = 1 - depth * (1 - k * k * (3 - 2 * k)) * Math.min(1, i / 90)
      bus.l[s + i] *= g
      bus.r[s + i] *= g
    }
  }
}
