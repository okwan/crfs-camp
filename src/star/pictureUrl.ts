import type { Star } from '../payload-types'

/** Width of a saved star picture in pixels: sharp in the gallery and on the star's own page. */
export const PICTURE_PX = 560

/**
 * When the 3D star last changed its looks (new hair, hats and colours). Pictures saved before
 * then show the old star, so they are left alone but not used; the next visit by the star's
 * family or an organizer saves a new one. Move this on whenever shotCache's VERSION changes.
 */
export const LOOK_SINCE = Date.parse('2026-12-22T08:00:00.000Z')

/** The saved picture's address, or undefined when the star has none yet. Changes when a new one is saved. */
export const pictureUrl = (locale: string, star: Pick<Star, 'id' | 'pictureAt'>) =>
  star.pictureAt && Date.parse(star.pictureAt) >= LOOK_SINCE
    ? `/${locale}/star/${star.id}/picture?v=${Date.parse(star.pictureAt)}`
    : undefined
