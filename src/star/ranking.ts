/** A star with its vote total, ready to rank. */
export type Ranked<T> = { star: T; place: number }

/**
 * Orders stars by votes and gives each a place. Ties share a place (1, 1, 3), so a tie at the
 * edge of the top 3 lets every tied star in. Returns only stars placed `top` or better.
 */
export function rankStars<T extends { id: number; votes?: number | null }>(stars: T[], top = 3): Ranked<T>[] {
  const sorted = [...stars].filter((s) => (s.votes ?? 0) > 0).sort((a, b) => (b.votes ?? 0) - (a.votes ?? 0) || a.id - b.id)
  const out: Ranked<T>[] = []
  sorted.forEach((star, i) => {
    const prev = out[i - 1]
    const place = prev && (prev.star.votes ?? 0) === (star.votes ?? 0) ? prev.place : i + 1
    if (place <= top) out.push({ star, place })
  })
  return out
}

/** A shuffle that stays the same all day, so the gallery order doesn't favour anyone during voting. */
export function dailyShuffle<T extends { id: number }>(items: T[], day = new Date().toISOString().slice(0, 10)): T[] {
  let seed = 0
  for (const ch of day) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0
  const key = (id: number) => {
    let x = (id * 2654435761 + seed) >>> 0
    x ^= x >>> 15
    x = Math.imul(x, 2246822519) >>> 0
    x ^= x >>> 13
    return x >>> 0
  }
  return [...items].sort((a, b) => key(a.id) - key(b.id))
}
