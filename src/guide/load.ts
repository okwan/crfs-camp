import fs from 'fs/promises'
import { Marked } from 'marked'
import path from 'path'

import { guideDir } from './dir'

export type GuideLang = 'en' | 'zh'

export type Guide = {
  html: string
  title: string
  toc: { id: string; text: string }[]
}

const plain = (s: string) =>
  s
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')

const slug = (s: string, n: number) => {
  const base = plain(s)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
  return base ? `${base}` : `section-${n}`
}

const cache = new Map<GuideLang, Guide>()

export async function loadGuide(lang: GuideLang): Promise<Guide> {
  const hit = process.env.NODE_ENV === 'production' ? cache.get(lang) : undefined
  if (hit) return hit

  const md = await fs.readFile(path.join(guideDir(), `${lang}.md`), 'utf8')
  const toc: Guide['toc'] = []
  const used = new Set<string>()
  let title = ''
  let n = 0

  const marked = new Marked({ gfm: true })
  marked.use({
    renderer: {
      heading({ tokens, depth }) {
        const text = this.parser.parseInline(tokens)
        if (depth === 1) {
          title = plain(text)
          return '' // The page shows its own title.
        }
        let id = slug(text, ++n)
        while (used.has(id)) id = `${id}-${n}`
        used.add(id)
        if (depth === 2) toc.push({ id, text: plain(text) })
        return `<h${depth} id="${id}">${text}</h${depth}>\n`
      },
      image({ href, text }) {
        // Phone screenshots (phone-*, zh-*) are tall: show them at phone width.
        const phone = /\/(phone|zh)-[^/]+$/.test(href)
        return `<figure${phone ? ' class="is-phone"' : ''}><img src="${href}" alt="${text.replace(/"/g, '&quot;')}" loading="lazy" decoding="async" /><figcaption>${text}</figcaption></figure>`
      },
      link({ href, tokens }) {
        const text = this.parser.parseInline(tokens)
        const external = /^https?:\/\//.test(href)
        return external
          ? `<a href="${href}" target="_blank" rel="noreferrer">${text}</a>`
          : `<a href="${href}">${text}</a>`
      },
    },
  })

  const html = await marked.parse(md)
  const guide = { html, title, toc }
  cache.set(lang, guide)
  return guide
}
