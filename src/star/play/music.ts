import { LEAD_IN, songLength, SONGS, songUrl, type Song } from './songs'

/** How many times a song plays before the next one comes in. */
const TIMES = 2
/** Start loading the next song this many seconds before it's due. */
const EARLY = 10
/** The files are about as loud as streamed music (-15 LUFS); this brings them down to a gentle -24. */
const VOLUME = 0.35
/** Seconds the first song takes to fade in, so it never startles anyone. */
const FADE_IN = 2
const KEY = 'star-music'

/** Remembers on this device whether a child turned the music off. */
export function musicWanted() {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true // private browsing
  }
}
export function rememberMusic(on: boolean) {
  try {
    if (on) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, 'off')
  } catch {}
}

type Playing = { song: Song; source: AudioBufferSourceNode; gain: GainNode; at: number; beat0: number }

/**
 * Play mode's background music: the songs one after another, changing on the beat. Nothing is
 * downloaded until it's turned on. A phone's silent switch keeps it quiet.
 */
export function createMusic(first = Math.floor(Math.random() * SONGS.length)) {
  let ctx: AudioContext | null = null
  let on = false
  let hidden = false
  let disposed = false
  let loading = false
  let index = first
  let playing: Playing[] = [] // the song playing now, and at a change the one before it too

  async function load() {
    loading = true
    const c = ctx!
    const song = SONGS[index % SONGS.length]
    index++
    try {
      const res = await fetch(songUrl(song))
      if (!res.ok) throw new Error(`${res.status}`)
      const buffer = await c.decodeAudioData(await res.arrayBuffer())
      if (!disposed) queue(c, song, buffer)
      loading = false
    } catch {
      // No signal: the current song carries on, and another is tried in a while.
      setTimeout(() => (loading = false), 15_000)
    }
  }

  function queue(c: AudioContext, song: Song, buffer: AudioBuffer) {
    const last = playing.at(-1)
    let at = c.currentTime + 0.05
    let beat0 = 0
    if (last) {
      // Come in where the current song would start again.
      const once = songLength(last.song)
      const times = Math.max(TIMES, Math.ceil((at - last.at) / once))
      at = last.at + times * once
      beat0 = last.beat0 + times * last.song.beats
      last.gain.gain.setValueAtTime(VOLUME, at - 0.08)
      last.gain.gain.linearRampToValueAtTime(0, at)
      last.source.stop(at + 0.02)
    }
    const source = c.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.loopStart = LEAD_IN
    source.loopEnd = LEAD_IN + songLength(song)
    const gain = c.createGain()
    if (last) gain.gain.value = VOLUME
    else {
      gain.gain.value = 0
      gain.gain.setValueAtTime(0, at)
      gain.gain.linearRampToValueAtTime(VOLUME, at + FADE_IN)
    }
    source.connect(gain).connect(c.destination)
    source.start(at, LEAD_IN)
    playing = [...playing.slice(-1), { song, source, gain, at, beat0 }]
  }

  function apply() {
    if (disposed) return
    if (on && !hidden) {
      try {
        ctx ??= new AudioContext()
      } catch {
        return // no sound on this device
      }
      // Browsers hold sound back until a tap; `wake` tries again on the next one.
      if (ctx.state !== 'running') void ctx.resume().catch(() => {})
      if (!playing.length && !loading) void load()
    } else if (ctx?.state === 'running') void ctx.suspend().catch(() => {})
  }

  return {
    set(next: boolean) {
      on = next
      apply()
    },
    /** Quiet while the child is in another app or tab. */
    hide(away: boolean) {
      hidden = away
      apply()
    },
    /** Call on every tap or key. */
    wake() {
      if (on && !hidden && ctx?.state !== 'running') apply()
    },
    /**
     * How many beats have been heard since the music began, or null when it's quiet. Call it every
     * frame: it also gets the next song ready in time.
     */
    beat(): number | null {
      if (!on || hidden || !ctx || ctx.state !== 'running') return null
      if (!playing.length) {
        if (!loading) void load()
        return null
      }
      const newest = playing.at(-1)!
      if (!loading && ctx.currentTime > newest.at + songLength(newest.song) * TIMES - EARLY) void load()
      const heard = ctx.currentTime - (ctx.outputLatency || 0)
      const now = newest.at <= heard ? newest : playing.length > 1 ? playing[0] : null
      return now ? now.beat0 + ((heard - now.at) * now.song.bpm) / 60 : null
    },
    dispose() {
      disposed = true
      playing = []
      void ctx?.close().catch(() => {})
    },
  }
}

export type Music = ReturnType<typeof createMusic>
