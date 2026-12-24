import { bass, bell, Bus, clap, echo, hiss, kick, midi, pump, riser, room, saws, snare, SR, tom, voice, type SawVoice } from './synth'

/**
 * The camp's own songs, written for Build-A-Star's play mode. Each is 16 bars: a light half and
 * then a big half. Tunes are "note:length" with lengths in sixteenths of a bar ("-" is a rest).
 * To change a tune, edit it here and run `pnpm bake:music`.
 */
export type Song = { id: string; bpm: number; write: (s: Sheet) => void }

export const BARS = 16

/** Written once, then played twice so the end of the loop rings on into its start. */
class Sheet {
  drums: Bus
  low: Bus
  chords: Bus
  lead: Bus
  sparkle: Bus
  kicks: number[] = []
  /** Seconds in a sixteenth. */
  s16: number
  constructor(bpm: number, public loops = 2) {
    this.s16 = 60 / bpm / 4
    const n = Math.round(BARS * 16 * this.s16 * SR) * loops
    this.drums = new Bus(n)
    this.low = new Bus(n)
    this.chords = new Bus(n)
    this.lead = new Bus(n)
    this.sparkle = new Bus(n)
  }
  /** Calls `play` with the time in seconds of this sixteenth of this bar, in every loop. */
  at(bar: number, step: number, play: (t: number) => void) {
    for (let l = 0; l < this.loops; l++) play(((l * BARS + bar) * 16 + step) * this.s16)
  }
  kick(bar: number, step: number, gain = 0.95) {
    this.at(bar, step, (t) => {
      kick(this.drums, t, gain)
      this.kicks.push(t)
    })
  }
  /** Reads a tune, a string per bar, and plays each note. */
  tune(from: number, bars: string[], play: (t: number, len: number, note: number) => void) {
    bars.forEach((text, b) => {
      let step = 0
      for (const word of text.trim().split(/\s+/)) {
        const [name, size] = word.split(':')
        const len = Number(size)
        if (name !== '-') this.at(from + b, step, (t) => play(t, len * this.s16, midi(name)))
        step += len
      }
      if (step !== 16) throw new Error(`Bar ${from + b + 1} adds up to ${step}: ${text}`)
    })
  }
}

const chord = (names: string) => names.split(' ').map(midi)
/** "x..x" → the steps with an x. */
const hits = (pattern: string) => [...pattern.replace(/ /g, '')].flatMap((c, i) => (c === 'x' ? [i] : []))

const PLUCK: SawVoice = { voices: 3, detune: 14, attack: 0.002, release: 0.1, bright: 5200, dark: 500, fall: 16, decay: 7, width: 0.5, q: 1.1 }
const STACK: SawVoice = { voices: 7, detune: 26, attack: 0.006, release: 0.12, bright: 6500, dark: 2600, fall: 5, width: 0.8 }
const PAD: SawVoice = { voices: 5, detune: 20, attack: 0.18, release: 0.4, bright: 1100, dark: 1500, fall: 1, width: 0.9 }
const LEAD: SawVoice = { voices: 3, detune: 11, attack: 0.006, release: 0.09, bright: 7500, dark: 3400, fall: 7, vibrato: 0.004, sub: 0.35, width: 0.3 }
const BRASS: SawVoice = { voices: 4, detune: 13, attack: 0.022, release: 0.07, bright: 1800, dark: 3600, fall: 9, vibrato: 0.003, width: 0.4, q: 1 }
const CHICK: SawVoice = { voices: 2, detune: 8, attack: 0.001, release: 0.03, bright: 4200, dark: 1400, fall: 30, decay: 16, width: 0.2, q: 2 }

/** Bright bubblegum pop: four kicks a bar, big chords and a sung "ah" on the hook. */
const candyLights: Song = {
  id: 'candy-lights',
  bpm: 128,
  write(s) {
    const verse = ['B3 D4 F#4 A4', 'G3 B3 D4 F#4', 'D4 F#4 A4 C#5', 'A3 C#4 E4 B4'].map(chord)
    const verseBass = ['B1', 'G1', 'D2', 'A1'].map(midi)
    const hook = ['G3 B3 D4 A4', 'A3 C#4 E4 A4', 'F#3 A3 C#4 E4', 'B3 D4 F#4 A4', 'G3 B3 D4 A4', 'A3 C#4 E4 G4', 'D4 F#4 A4 E5', 'D4 F#4 A4 D5'].map(chord)
    const hookBass = ['G1', 'A1', 'F#1', 'B1', 'G1', 'A1', 'D2', 'D2'].map(midi)

    for (let bar = 0; bar < 8; bar++) {
      const notes = verse[bar % 4]
      for (const [i, step] of hits('x..x..x..x..x.x.').entries())
        s.at(bar, step, (t) => saws(s.lead, t, s.s16 * 1.5, notes[[0, 2, 3, 1, 2, 3][i]] + 12, 0.34, PLUCK, i % 2 ? 0.35 : -0.35))
      for (const n of notes) s.at(bar, 0, (t) => saws(s.chords, t, s.s16 * 15, n, 0.085, PAD))
      for (const step of hits('x.....x...x.....')) s.at(bar, step, (t) => bass(s.low, t, s.s16 * 3, verseBass[bar % 4], 0.36, 500))
      for (const step of bar === 7 ? [0, 4] : [0, 4, 8, 12]) s.kick(bar, step, 0.8)
      if (bar >= 2) for (const step of [2, 6, 10, 14]) s.at(bar, step, (t) => hiss(s.drums, t, 0.13, 8500, 28))
      if (bar >= 4 && bar < 7) for (const step of [4, 12]) s.at(bar, step, (t) => clap(s.drums, t, 0.5))
    }
    s.tune(4, ['-:8 F#5:2 A5:2 B5:4', '-:8 B5:2 A5:2 F#5:4', '-:8 F#5:2 A5:2 C#6:4', '-:4 E5:2 A5:2 B5:2 C#6:2 E6:4'], (t, _, n) => bell(s.sparkle, t, n, 0.22))
    for (let i = 0; i < 8; i++) s.at(7, 8 + i, (t) => snare(s.drums, t, 0.16 + i * 0.035))
    s.at(6, 0, (t) => riser(s.sparkle, t, s.s16 * 32, 0.34))

    s.at(8, 0, (t) => hiss(s.drums, t, 0.3, 5200, 2.6))
    hook.forEach((notes, i) => {
      const bar = 8 + i
      for (const step of hits('x..x..x...x.x...')) {
        for (const [j, n] of notes.entries()) s.at(bar, step, (t) => saws(s.chords, t, s.s16 * 1.7, n, 0.17, STACK, (j - 1.5) * 0.12))
      }
      for (const step of hits('..x...x...x...x.')) s.at(bar, step, (t) => bass(s.low, t, s.s16 * 1.8, hookBass[i], 0.5))
      s.at(bar, 0, (t) => bass(s.low, t, s.s16 * 1.4, hookBass[i], 0.42))
      if (i < 7) for (const step of [0, 4, 8, 12]) s.kick(bar, step)
      else for (const step of [0, 4, 7, 10]) s.kick(bar, step)
      for (const step of [4, 12]) s.at(bar, step, (t) => clap(s.drums, t, 0.85))
      for (let step = 0; step < 16; step++)
        s.at(bar, step, (t) => hiss(s.drums, t, step % 4 === 2 ? 0.22 : 0.07, 8500, step % 4 === 2 ? 16 : 45, 'high', step % 2 ? 0.3 : -0.2))
    })
    const melody = [
      'B4:3 A4:3 B4:2 D5:4 B4:2 A4:2',
      'A4:3 B4:3 A4:2 E5:4 C#5:4',
      'C#5:3 A4:3 F#4:2 A4:4 C#5:2 D5:2',
      'D5:6 B4:2 -:2 F#4:2 A4:2 B4:2',
      'B4:3 A4:3 B4:2 D5:4 E5:2 D5:2',
      'C#5:3 D5:3 E5:2 A5:4 E5:4',
      'F#5:3 E5:3 D5:2 A4:2 D5:2 E5:2 D5:2',
      'D5:6 -:10',
    ]
    s.tune(8, melody, (t, len, n) => {
      voice(s.lead, t, len * 0.88, n, 0.4)
      saws(s.lead, t, len * 0.85, n, 0.2, LEAD)
      bell(s.sparkle, t, n + 12, 0.06, 0.3)
    })
    s.tune(15, ['-:8 F#5:1 -:1 A5:1 -:1 D6:2 -:2'], (t, len, n) => voice(s.sparkle, t, len, n - 12, 0.6, 0.25))
    for (const [i, step] of [12, 13, 14, 15].entries()) s.at(15, step, (t) => tom(s.drums, t, 50 - i * 3, 0.45, -0.4 + i * 0.27))
  },
}

/** Funky and shiny: a bouncing octave bass, scratchy off-beat chords and strings. */
const discoComet: Song = {
  id: 'disco-comet',
  bpm: 122,
  write(s) {
    const chords = ['C4 E4 G4 B4', 'D4 F#4 A4 E5', 'E4 G4 B4 D5', 'G3 B3 D4 A4', 'C4 E4 G4 B4', 'D4 F#4 A4 C5', 'B3 D4 F#4 A4', 'E4 G4 B4 E5'].map(chord)
    const roots = ['C2', 'D2', 'E2', 'G1', 'C2', 'D2', 'B1', 'E2'].map(midi)
    for (let bar = 0; bar < BARS; bar++) {
      const i = bar % 8
      const big = bar >= 8
      const walk = big ? 'x.xxx.xxx.xxx.xx' : 'x..xx...x..xx.x.'
      for (const step of hits(walk))
        s.at(bar, step, (t) => bass(s.low, t, s.s16 * 0.85, roots[i] + (step % 4 >= 2 ? 12 : 0), step % 4 >= 2 ? 0.34 : 0.46, 1300))
      for (const step of hits(big ? '..x..x.x..x..xx.' : '....x..x....x.x.'))
        for (const n of chords[i]) s.at(bar, step, (t) => saws(s.chords, t, s.s16 * 0.7, n + 12, 0.24, CHICK, step % 4 === 2 ? 0.4 : -0.4))
      for (const n of chords[i]) s.at(bar, 0, (t) => saws(s.chords, t, s.s16 * 15, n, big ? 0.09 : 0.06, PAD))
      for (const step of bar === 7 || bar === 15 ? [0, 4, 8] : [0, 4, 8, 12]) s.kick(bar, step, big ? 0.95 : 0.82)
      if (bar >= 2) for (const step of [4, 12]) s.at(bar, step, (t) => (big ? (clap(s.drums, t, 0.6), snare(s.drums, t, 0.3)) : clap(s.drums, t, 0.5)))
      for (const step of [2, 6, 10, 14]) s.at(bar, step, (t) => hiss(s.drums, t, big ? 0.24 : 0.15, 7600, 13))
      if (big) for (let step = 0; step < 16; step++) s.at(bar, step, (t) => hiss(s.drums, t, 0.06, 9500, 50, 'high', 0.4))
    }
    // The light half: a question from the bells, answered higher up.
    s.tune(0, ['-:4 E5:2 G5:2 -:2 B5:2 -:4', '-:4 D5:2 F#5:2 -:2 A5:2 -:4', '-:4 B4:2 D5:2 -:2 E5:2 G5:4', '-:16', '-:4 G5:2 B5:2 -:2 D6:2 -:4', '-:4 F#5:2 A5:2 -:2 D6:2 -:4', '-:4 D5:2 F#5:2 -:2 A5:2 B5:4', '-:16'], (t, _, n) =>
      bell(s.sparkle, t, n, 0.26, -0.2),
    )
    for (const [i, step] of [12, 13, 14, 15].entries()) for (const bar of [7, 15]) s.at(bar, step, (t) => tom(s.drums, t, 53 - i * 3, 0.5, -0.4 + i * 0.27))
    s.at(6, 0, (t) => riser(s.sparkle, t, s.s16 * 32, 0.3))
    s.at(8, 0, (t) => hiss(s.drums, t, 0.28, 5200, 2.6))
    // Strings an octave up, moving slowly over the big half.
    s.tune(8, ['B5:16', 'A5:16', 'G5:8 B5:8', 'A5:8 G5:8', 'B5:16', 'A5:8 C6:8', 'D6:8 A5:8', 'B5:16'], (t, len, n) =>
      saws(s.chords, t, len * 0.96, n, 0.13, { ...PAD, attack: 0.09, bright: 3800, dark: 3800, vibrato: 0.004 }),
    )
    s.tune(
      8,
      [
        'E5:2 -:1 E5:1 D5:2 B4:2 -:2 G4:2 A4:2 B4:2',
        'A4:4 -:2 F#4:2 A4:4 D5:4',
        'B4:2 -:1 B4:1 D5:2 E5:4 -:2 D5:2 B4:2',
        'D5:3 B4:3 G4:2 A4:4 B4:4',
        'E5:2 -:1 E5:1 D5:2 B4:2 -:2 E5:2 F#5:2 G5:2',
        'F#5:4 -:2 D5:2 A4:4 F#5:4',
        'F#5:3 E5:3 D5:2 B4:4 D5:4',
        'E5:6 -:10',
      ],
      (t, len, n) => {
        saws(s.lead, t, len * 0.8, n, 0.24, LEAD)
        voice(s.lead, t, len * 0.8, n - 12, 0.3)
      },
    )
  },
}

/** A stomping parade: marching drums, chanting brass and lots of claps. */
const starParade: Song = {
  id: 'star-parade',
  bpm: 132,
  write(s) {
    const chords = ['Bb3 D4 F4', 'C4 E4 G4', 'D4 F4 A4', 'F3 A3 C4', 'G3 Bb3 D4', 'C4 E4 G4', 'F3 A3 C4', 'F3 A3 C4'].map(chord)
    const roots = ['Bb1', 'C2', 'D2', 'F1', 'G1', 'C2', 'F1', 'F1'].map(midi)
    for (let bar = 0; bar < BARS; bar++) {
      const i = bar % 8
      const big = bar >= 8
      if (!big) {
        // Stomp, stomp, clap.
        for (const step of [0, 4]) s.kick(bar, step, 0.9)
        for (const step of [0, 4]) s.at(bar, step, (t) => tom(s.drums, t, 40, 0.4))
        s.at(bar, 8, (t) => clap(s.drums, t, 0.9))
        if (bar % 2) for (const step of [12, 14]) s.at(bar, step, (t) => clap(s.drums, t, 0.55))
        s.at(bar, 0, (t) => bass(s.low, t, s.s16 * 7, roots[i], 0.42, 600))
        s.at(bar, 10, (t) => bass(s.low, t, s.s16 * 4, roots[i], 0.36, 600))
        for (const [j, step] of hits('x.x.x.x.x.x.x.x.').entries())
          s.at(bar, step, (t) => saws(s.lead, t, s.s16, chords[i][[0, 1, 2, 1][j % 4]] + 12, 0.28, PLUCK, j % 2 ? 0.4 : -0.4))
      } else {
        for (const step of bar === 15 ? [0, 4, 8, 12] : hits('x...x...x..xx...')) s.kick(bar, step)
        for (const step of [4, 12]) s.at(bar, step, (t) => (clap(s.drums, t, 0.8), snare(s.drums, t, 0.42)))
        for (const step of hits(i % 2 ? '......x..x....xx' : '......x..x......')) s.at(bar, step, (t) => snare(s.drums, t, 0.16))
        for (const step of [0, 2, 4, 6, 8, 10, 12, 14]) s.at(bar, step, (t) => hiss(s.drums, t, step % 4 === 2 ? 0.2 : 0.09, 8500, 20, 'high', 0.2))
        for (const step of hits('x.x.x.x.x.x.x.x.')) s.at(bar, step, (t) => bass(s.low, t, s.s16 * 1.6, roots[i] + (step === 14 ? 12 : 0), 0.44, 1000))
        for (const step of hits('x..x..x.x..x..x.'))
          for (const n of chords[i]) s.at(bar, step, (t) => saws(s.chords, t, s.s16 * 1.6, n + (n < 58 ? 12 : 0), 0.17, STACK))
      }
      if (!big) for (const n of chords[i]) s.at(bar, 0, (t) => saws(s.chords, t, s.s16 * 15, n, 0.085, PAD))
    }
    // The crowd's "hey!" answers in the light half.
    s.tune(4, ['-:12 D5:2 F5:2', '-:12 G5:2 E5:2', '-:12 F5:2 A5:2', '-:16'], (t, len, n) => {
      voice(s.sparkle, t, len * 0.7, n - 12, 0.5, -0.3)
      voice(s.sparkle, t, len * 0.7, n, 0.3, 0.3)
    })
    for (let i = 0; i < 16; i++) s.at(7, i, (t) => snare(s.drums, t, (i % 4 ? 0.1 : 0.2) + i * 0.012))
    s.at(6, 0, (t) => riser(s.sparkle, t, s.s16 * 32, 0.32))
    s.at(8, 0, (t) => hiss(s.drums, t, 0.3, 5200, 2.6))
    s.tune(
      8,
      [
        'D5:2 D5:2 -:2 F5:2 D5:3 C5:3 Bb4:2',
        'C5:2 C5:2 -:2 E5:2 C5:3 G4:3 C5:2',
        'D5:4 A4:4 F5:3 E5:3 D5:2',
        'C5:6 -:2 A4:2 C5:2 D5:2 E5:2',
        'D5:2 D5:2 -:2 G5:2 F5:3 D5:3 Bb4:2',
        'E5:2 E5:2 -:2 G5:2 E5:3 C5:3 E5:2',
        'F5:4 C5:4 A5:3 G5:3 F5:2',
        'F5:4 -:4 C5:2 -:2 F5:3 -:1',
      ],
      (t, len, n) => {
        saws(s.lead, t, len * 0.82, n, 0.34, BRASS)
        saws(s.lead, t, len * 0.82, n - 12, 0.2, BRASS, -0.2)
        bell(s.sparkle, t, n + 12, 0.05, 0.3, 7)
      },
    )
  },
}

export const SONGS: Song[] = [candyLights, discoComet, starParade]

/** Plays a song and returns one seamless loop of it, in stereo. */
export function perform(song: Song) {
  const s = new Sheet(song.bpm)
  song.write(s)
  pump(s.low, s.kicks, 0.75, 0.16)
  pump(s.chords, s.kicks, 0.6)
  const wet = new Bus(s.lead.n)
  wet.mix(s.lead, 0.5)
  wet.mix(s.chords, 0.3)
  wet.mix(s.sparkle, 0.8)
  wet.mix(s.drums, 0.05)
  const back = new Bus(s.lead.n)
  back.mix(s.lead, 0.5)
  back.mix(s.sparkle, 0.7)
  const out = new Bus(s.lead.n)
  out.mix(s.drums, 0.68)
  out.mix(s.low, 0.8)
  out.mix(s.chords, 0.95)
  out.mix(s.lead, 1)
  out.mix(s.sparkle, 1)
  out.mix(room(wet, 0.8), 0.32)
  out.mix(echo(back, s.s16 * 3, 0.42), 0.3)
  // Glue it together and round off the loudest peaks.
  const loop = out.n / s.loops
  const cut = (x: Float32Array) => x.slice(loop).map((v) => Math.tanh(v * 1.05))
  return { l: cut(out.l), r: cut(out.r), low: s.low, parts: s }
}
