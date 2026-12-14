import type { Payload } from 'payload'
import React from 'react'

import { currentSeason } from '@/admin/overview'
import { photoText } from '@/admin/text'

/** Above the Photos list: a link to each camp's album on the site, where many photos go up at once. */
export default async function AlbumShortcuts({ payload, i18n }: { payload: Payload; i18n: { language: string } }) {
  const lang = i18n.language === 'zh' ? 'zh' : 'en'
  const t = photoText(lang)
  const season = await currentSeason(payload, lang)
  if (!season) return null
  const camps = await payload.find({ collection: 'camps', where: { season: { equals: season.id } }, sort: 'startDate', depth: 0, pagination: false, locale: lang, overrideAccess: true, select: { name: true } })
  if (!camps.docs.length) return null
  return (
    <div className="crfs-albums">
      <p>📷 {t.quick}</p>
      <div>
        {camps.docs.map((c) => (
          <a key={c.id} className="crfs-chip" href={`/${lang}/photos/${c.id}`} target="_blank" rel="noreferrer">
            {t.album(c.name)}
          </a>
        ))}
      </div>
    </div>
  )
}
