/**
 * Play mode's songs. They were written for the camp and are worked out from scratch by
 * scripts/star-music (no recordings, samples or other people's tunes), so they need no licence.
 */
export const SONGS = [
  { id: 'candy-lights', bpm: 128, beats: 64 },
  { id: 'disco-comet', bpm: 122, beats: 64 },
  { id: 'star-parade', bpm: 132, beats: 64 },
] as const

export type Song = (typeof SONGS)[number]

/** Each file starts this many seconds before the loop does. */
export const LEAD_IN = 0.2

export const songUrl = (s: Song) => `/music/${s.id}.mp3`
/** How long once through takes, in seconds. */
export const songLength = (s: Song) => (s.beats * 60) / s.bpm
