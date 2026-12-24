/**
 * Plays the songs in songs.ts into public/music/*.mp3 (needs ffmpeg): pnpm bake:music
 * MP3s start with a sliver of silence, so each file carries a little of the loop's other end on
 * both sides and the player (src/star/play/music.ts) loops the part in the middle.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

import { LEAD_IN, SONGS as LISTED } from '../../src/star/play/songs'
import { BARS, perform, SONGS } from './songs'
import { SR } from './synth'

mkdirSync('public/music', { recursive: true })
for (const song of SONGS) {
  const listed = LISTED.find((s) => s.id === song.id)
  if (listed?.bpm !== song.bpm || listed.beats !== BARS * 4) throw new Error(`Update ${song.id} in src/star/play/songs.ts`)
  const { l, r } = perform(song)
  const n = l.length
  const pad = Math.round(LEAD_IN * SR)
  const pcm = new Float32Array((n + pad * 3) * 2)
  for (let i = 0; i < n + pad * 3; i++) {
    const j = (i - pad + n) % n
    pcm[i * 2] = l[j]
    pcm[i * 2 + 1] = r[j]
  }
  const file = `public/music/${song.id}.mp3`
  const run = (gain: number, out: string[]) =>
    spawnSync('ffmpeg', ['-y', '-hide_banner', '-f', 'f32le', '-ar', `${SR}`, '-ac', '2', '-i', '-', '-af', `highpass=f=28,treble=g=4:f=4500,volume=${gain}dB,ebur128=peak=true`, ...out], {
      input: Buffer.from(pcm.buffer),
      encoding: 'utf8',
    })
  // Measure first, then bring every song to the same loudness.
  const loud = (log: string) => Number(/I:\s+(-?[\d.]+) LUFS\s+Threshold[\s\S]*$/.exec(log.slice(log.lastIndexOf('Summary')))![1])
  const gain = -15 - loud(run(0, ['-f', 'null', '-']).stderr)
  const done = run(gain, ['-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '112k', file])
  if (done.status) throw new Error(done.stderr)
  console.log(file, `${(n / SR).toFixed(2)}s`, `${gain.toFixed(1)} dB`, done.stderr.slice(done.stderr.lastIndexOf('Summary')).replace(/\s+/g, ' '))
}
