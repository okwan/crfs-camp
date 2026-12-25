import { existsSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { advance, again, DANCES, type Going } from '@/components/three/dances'
import { createMusic, musicWanted, rememberMusic } from '@/star/play/music'
import { LEAD_IN, songLength, SONGS, songUrl } from '@/star/play/songs'

class FakeSource {
  buffer: unknown = null
  loop = false
  loopStart = 0
  loopEnd = 0
  at = -1
  stopAt = Infinity
  connect = (x: unknown) => x
  start(at: number) {
    this.at = at
  }
  stop(at: number) {
    this.stopAt = at
  }
}
let ctx: FakeContext
let sources: FakeSource[]
class FakeContext {
  currentTime = 0
  outputLatency = 0
  state = 'suspended'
  destination = {}
  closed = false
  constructor() {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- the tests drive its clock
    ctx = this
  }
  resume = async () => void (this.state = 'running')
  suspend = async () => void (this.state = 'suspended')
  close = async () => void (this.closed = true)
  decodeAudioData = async () => ({})
  createBufferSource() {
    const s = new FakeSource()
    sources.push(s)
    return s
  }
  createGain = () => ({ gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect: (x: unknown) => x })
}
const settle = () => vi.advanceTimersByTimeAsync(1)
const fetched = vi.fn(async (_url: string) => ({ ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(8) }))

describe('play mode music', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    sources = []
    fetched.mockClear()
    vi.stubGlobal('AudioContext', FakeContext)
    vi.stubGlobal('fetch', fetched)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('has a file for every song', () => {
    for (const s of SONGS) expect(existsSync(`public${songUrl(s)}`), s.id).toBe(true)
  })

  it('downloads nothing until it is turned on', async () => {
    const m = createMusic(0)
    m.wake()
    m.set(false)
    expect(m.beat()).toBeNull()
    await settle()
    expect(fetched).not.toHaveBeenCalled()
    m.set(true)
    await settle()
    expect(fetched).toHaveBeenCalledWith(songUrl(SONGS[0]))
    expect(sources[0]).toMatchObject({ loop: true, loopStart: LEAD_IN, loopEnd: LEAD_IN + songLength(SONGS[0]) })
  })

  it('counts beats, and brings in the next song exactly on one', async () => {
    const m = createMusic(0)
    m.set(true)
    await settle()
    ctx.currentTime = sources[0].at + 60 / SONGS[0].bpm
    expect(m.beat()).toBeCloseTo(1)
    const change = sources[0].at + 2 * songLength(SONGS[0])
    ctx.currentTime = change - 5
    m.beat()
    await settle()
    expect(sources[1].at).toBeCloseTo(change)
    expect(sources[0].stopAt).toBeGreaterThan(change)
    ctx.currentTime = change - 0.01
    expect(m.beat()).toBeLessThan(128)
    ctx.currentTime = change + 60 / SONGS[1].bpm
    expect(m.beat()).toBeCloseTo(129)
  })

  it('waits for a later loop when the next song is slow to arrive', async () => {
    const m = createMusic(2)
    m.set(true)
    await settle()
    ctx.currentTime = sources[0].at + 2.5 * songLength(SONGS[2])
    m.beat()
    await settle()
    expect(sources[1].at).toBeCloseTo(sources[0].at + 3 * songLength(SONGS[2]))
  })

  it('goes quiet when muted or hidden, and picks up where it was', async () => {
    const m = createMusic(0)
    m.set(true)
    await settle()
    ctx.currentTime = 5
    expect(m.beat()).not.toBeNull()
    m.set(false)
    expect(m.beat()).toBeNull()
    await settle()
    expect(ctx.state).toBe('suspended')
    m.set(true)
    await settle()
    m.hide(true)
    await settle()
    expect(ctx.state).toBe('suspended')
    m.wake()
    expect(ctx.state).toBe('suspended')
    m.hide(false)
    await settle()
    expect(m.beat()).not.toBeNull()
    expect(sources).toHaveLength(1)
    m.dispose()
    expect(ctx.closed).toBe(true)
  })

  it('starts on a tap when the browser held it back, and tries again after losing signal', async () => {
    fetched.mockRejectedValueOnce(new Error('offline'))
    const m = createMusic(0)
    m.set(true)
    await settle()
    ctx.state = 'suspended'
    m.wake()
    expect(ctx.state).toBe('running')
    expect(m.beat()).toBeNull()
    expect(sources).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(15_000)
    m.beat()
    await settle()
    expect(sources).toHaveLength(1)
  })

  it('stays silent on a device without sound', () => {
    vi.stubGlobal('AudioContext', undefined)
    const m = createMusic(0)
    expect(() => m.set(true)).not.toThrow()
    expect(m.beat()).toBeNull()
  })

  it('remembers being turned off on this device', () => {
    const kept = new Map<string, string>()
    expect(musicWanted()).toBe(true) // storage isn't there at all
    expect(() => rememberMusic(false)).not.toThrow()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => kept.set(k, v),
      removeItem: (k: string) => kept.delete(k),
    })
    rememberMusic(false)
    expect(musicWanted()).toBe(false)
    rememberMusic(true)
    expect(musicWanted()).toBe(true)
  })
})

describe('dancing to the beat', () => {
  const start = (id = 'disco'): Going => ({ d: DANCES[id], p: 0, from: null })

  it('takes its usual time with no music', () => {
    const g = start()
    advance(g, g.d.length / 2, null)
    expect(g.p).toBeCloseTo(0.5)
  })

  it('steps on the beat, loop after loop', () => {
    const g = start()
    advance(g, 0, 10.25)
    expect(g.p).toBeCloseTo(0.25 / 8)
    advance(g, 0, 19)
    expect(g.p).toBeCloseTo(9 / 8)
    again(g)
    advance(g, 0, 20)
    expect(g.p).toBeCloseTo(2 / 8)
  })

  it('does not jump when the music starts or stops', () => {
    const g = start()
    g.p = 0.5
    advance(g, 0.01, 33.2)
    expect(g.p).toBeCloseTo(4.2 / 8)
    advance(g, 0, null)
    expect(g.p).toBeCloseTo(4.2 / 8)
  })

  it('keeps every dance near its usual speed', () => {
    for (const [id, d] of Object.entries(DANCES))
      for (const s of SONGS) {
        const rate = d.length / ((d.beats * 60) / s.bpm)
        expect(rate, `${id} to ${s.id}`).toBeGreaterThan(0.7)
        expect(rate, `${id} to ${s.id}`).toBeLessThan(1.4)
      }
  })
})
