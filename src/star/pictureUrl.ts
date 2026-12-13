import type { Star } from '../payload-types'

/** Width of a saved star picture in pixels: sharp in the gallery and on the star's own page. */
export const PICTURE_PX = 560

/** The saved picture's address, or undefined when the star has none yet. Changes when a new one is saved. */
export const pictureUrl = (locale: string, star: Pick<Star, 'id' | 'pictureAt'>) =>
  star.pictureAt ? `/${locale}/star/${star.id}/picture?v=${Date.parse(star.pictureAt)}` : undefined
