import { describe, expect, it } from 'vitest'

import { anyone, hasRole, isOrganizer, isOrganizerField, isStaff, organizerLeaderOrGuardian } from '@/access/roles'
import { siteUrl } from '@/auth/siteUrl'
import { GOOGLE_COOKIES, googleClient, googleEnabled, siteOrigin } from '@/auth/google'
import { isValidEmail, normalizeEmail } from '@/auth/users'
import { Camps } from '@/collections/Camps'
import { Videos } from '@/collections/Videos'
import { loadGuide } from '@/guide/load'
import { guideImagesEndpoint } from '@/guide/imagesEndpoint'
import { getAttendanceDictionary } from '@/i18n/attendance'
import { defaultLocale, htmlLang, isLocale, localeLabels } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { getLegalDictionary } from '@/i18n/legal'
import { getPhotosDictionary } from '@/i18n/photos'
import { getPromoDictionary, kindLabel, roleLabel } from '@/i18n/promo'
import { getScheduleDictionary } from '@/i18n/schedule'
import { fill, getSignupDictionary } from '@/i18n/signup'
import { getStarDictionary } from '@/i18n/star'
import { pageMeta } from '@/i18n/titles'
import { youtubeId } from '@/promo/youtube'

/* eslint-disable @typescript-eslint/no-explicit-any */
const req = (user: unknown) => ({ req: { user } }) as any

describe('roles', () => {
  const organizer = { id: 1, role: 'organizer' }
  const leader = { id: 2, role: 'leader' }
  const parent = { id: 3, role: 'parent' }
  it('knows who is who', () => {
    expect(hasRole(organizer, 'organizer')).toBe(true)
    expect(hasRole(leader, 'organizer', 'leader')).toBe(true)
    expect(hasRole(parent, 'organizer', 'leader')).toBe(false)
    expect(hasRole(null, 'parent')).toBe(false)
  })
  it('gates the CMS', () => {
    expect(isOrganizer(req(organizer))).toBe(true)
    expect(isOrganizer(req(leader))).toBe(false)
    expect(isStaff(req(leader))).toBe(true)
    expect(isStaff(req(parent))).toBe(false)
    expect(isOrganizerField(req(organizer))).toBe(true)
    expect(anyone(req(null))).toBe(true)
  })
  it('organizers see all, leaders their camps and own records, parents their own', () => {
    const access = organizerLeaderOrGuardian((id) => ({ 'camp.leaders': { contains: id } }))
    expect(access(req(null))).toBe(false)
    expect(access(req(organizer))).toBe(true)
    expect(access(req(leader))).toEqual({ or: [{ 'camp.leaders': { contains: 2 } }, { guardian: { equals: 2 } }] })
    expect(access(req(parent))).toEqual({ guardian: { equals: 3 } })
  })
})

describe('emails and addresses', () => {
  it('tidies and checks email addresses', () => {
    expect(normalizeEmail('  Grace.Lee@Example.COM ')).toBe('grace.lee@example.com')
    expect(isValidEmail('a@b.co')).toBe(true)
    expect(isValidEmail('not an email')).toBe(false)
    expect(isValidEmail('a@b')).toBe(false)
    expect(isValidEmail(`${'x'.repeat(250)}@b.co`)).toBe(false)
  })

  it('builds redirect addresses from what the browser asked for', () => {
    const r = (h: Record<string, string>, url = 'http://0.0.0.0:10000/x') => new Request(url, { headers: h })
    expect(siteUrl('/en', r({ host: 'crfs-camp.vercel.app' })).href).toBe('https://crfs-camp.vercel.app/en')
    expect(siteUrl('/en', r({ host: 'localhost:3000' })).href).toBe('http://localhost:3000/en')
    expect(siteUrl('/en', r({ 'x-forwarded-host': 'camp.example', 'x-forwarded-proto': 'https, http', host: 'internal' })).href).toBe(
      'https://camp.example/en',
    )
  })

  it('falls back to the configured site address with no Host header', () => {
    // Node's Request drops Host, so build one without it.
    const request = { headers: new Headers(), url: 'http://0.0.0.0:1/x' } as unknown as Request
    const before = process.env.NEXT_PUBLIC_SERVER_URL
    process.env.NEXT_PUBLIC_SERVER_URL = 'https://site.example'
    expect(siteUrl('/zh', request).href).toBe('https://site.example/zh')
    delete process.env.NEXT_PUBLIC_SERVER_URL
    expect(siteUrl('/zh', request).href).toBe('http://0.0.0.0:1/zh')
    process.env.NEXT_PUBLIC_SERVER_URL = before
  })

  it('knows the site origin and whether Google sign-in is set up', () => {
    const env = { ...process.env }
    process.env.NEXT_PUBLIC_SERVER_URL = 'https://a.example/'
    expect(siteOrigin()).toBe('https://a.example')
    delete process.env.NEXT_PUBLIC_SERVER_URL
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'b.example'
    expect(siteOrigin()).toBe('https://b.example')
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL
    expect(siteOrigin()).toBe('http://localhost:3000')
    delete process.env.GOOGLE_CLIENT_ID
    expect(googleEnabled()).toBe(false)
    process.env.GOOGLE_CLIENT_ID = 'id'
    process.env.GOOGLE_CLIENT_SECRET = 'secret'
    expect(googleEnabled()).toBe(true)
    expect(googleClient().createAuthorizationURL('s', 'v', ['email']).href).toContain('accounts.google.com')
    expect(Object.values(GOOGLE_COOKIES)).toHaveLength(5)
    process.env = env
  })
})

describe('languages', () => {
  it('has the same words in English and Chinese', () => {
    const getters = [
      getAttendanceDictionary,
      getDictionary,
      getPhotosDictionary,
      getPromoDictionary,
      getScheduleDictionary,
      getSignupDictionary,
      getStarDictionary,
      getLegalDictionary,
    ] as ((l: 'en' | 'zh') => object)[]
    for (const get of getters) {
      const en = get('en')
      const zh = get('zh')
      expect(Object.keys(zh).sort()).toEqual(Object.keys(en).sort())
      expect(zh).not.toEqual(en)
    }
  })
  it('knows its languages', () => {
    expect(isLocale('zh')).toBe(true)
    expect(isLocale('fr')).toBe(false)
    expect(defaultLocale).toBe('en')
    expect(localeLabels.zh).toBe('简体中文')
    expect(htmlLang.zh).toBe('zh-Hans')
  })
  it('fills in blanks', () => {
    expect(fill('Hi {name}, {name}! {n} left', { name: 'Kit', n: 2 })).toBe('Hi Kit, Kit! 2 left')
  })
  it('gives page titles, and keeps private pages out of search', () => {
    expect(pageMeta('zh', 'account')).toEqual({ title: '我的账户' })
    expect(pageMeta('xx', 'ticket', { private: true })).toEqual({
      title: 'Your ticket',
      robots: { index: false, follow: false },
    })
  })
  it('names performer roles and video kinds', () => {
    const t = getPromoDictionary('en')
    expect(roleLabel(t, 'dancer')).toBe(t.roleDancer)
    expect(roleLabel(t, 'juggler')).toBe('juggler')
    expect(kindLabel(t, 'bts')).toBe(t.kindBts)
    expect(kindLabel(t, 'other')).toBe('other')
  })
})

describe('videos', () => {
  it('finds the video in any common YouTube link', () => {
    const id = 'dQw4w9WgXcQ'
    for (const link of [
      id,
      `https://www.youtube.com/watch?v=${id}&t=10`,
      `https://youtu.be/${id}`,
      `https://m.youtube.com/watch?v=${id}`,
      `https://www.youtube.com/shorts/${id}`,
      `https://www.youtube-nocookie.com/embed/${id}`,
      `https://music.youtube.com/watch?v=${id}`,
    ]) {
      expect(youtubeId(link)).toBe(id)
    }
    expect(youtubeId('https://vimeo.com/123')).toBeNull()
    expect(youtubeId('https://youtube.com/watch?v=short')).toBeNull()
    expect(youtubeId('https://youtu.be/')).toBeNull()
    expect(youtubeId('nonsense')).toBeNull()
    expect(youtubeId(null)).toBeNull()
  })
  it('saves the id with the link, and refuses other links', () => {
    const hook = Videos.hooks!.beforeChange![0] as any
    expect(hook({ data: { url: 'https://youtu.be/dQw4w9WgXcQ' } }).youtubeId).toBe('dQw4w9WgXcQ')
    expect(hook({ data: { title: 'x' } })).toEqual({ title: 'x' })
    const url = Videos.fields.find((f) => 'name' in f && f.name === 'url') as any
    expect(url.validate('https://youtu.be/dQw4w9WgXcQ')).toBe(true)
    expect(url.validate('https://vimeo.com/1')).toMatch(/YouTube/)
  })
})

describe('camp schedule times', () => {
  const find = (fields: any[], name: string): any => {
    for (const f of fields) {
      if (f.name === name) return f
      const inner = f.fields && find(f.fields, name)
      if (inner) return inner
    }
  }
  it('needs a 24-hour start time and allows an empty end time', () => {
    const start = find(Camps.fields as any[], 'start')
    const end = find(Camps.fields as any[], 'end')
    expect(start.validate('09:00')).toBe(true)
    expect(start.validate('23:59')).toBe(true)
    expect(start.validate('')).toMatch(/Enter a time/)
    expect(start.validate('9am')).toMatch(/24-hour/)
    expect(start.validate('24:00')).toMatch(/24-hour/)
    expect(end.validate('')).toBe(true)
    expect(end.validate(null)).toBe(true)
    expect(end.validate('15:30')).toBe(true)
  })
})

describe('organizer guide', () => {
  it('builds the page with a table of contents', async () => {
    for (const lang of ['en', 'zh'] as const) {
      const g = await loadGuide(lang)
      expect(g.title).not.toBe('')
      expect(g.toc.length).toBeGreaterThan(3)
      expect(new Set(g.toc.map((t) => t.id)).size).toBe(g.toc.length)
      expect(g.html).toContain('<figure')
    }
  })
  it('keeps the guide pages in memory on the real site', async () => {
    const before = process.env.NODE_ENV
    ;(process.env as any).NODE_ENV = 'production'
    const a = await loadGuide('en')
    const b = await loadGuide('en')
    expect(b).toBe(a)
    ;(process.env as any).NODE_ENV = before
  })
  it('shows its screenshots to staff only', async () => {
    const handler = guideImagesEndpoint.handler as any
    const get = (user: unknown, name: string) => handler({ user, routeParams: { name } })
    expect((await get({ role: 'organizer' }, 'admin-camp.webp')).status).toBe(200)
    expect((await get({ role: 'parent' }, 'admin-camp.webp')).status).toBe(404)
    expect((await get({ role: 'leader' }, '../secret.webp')).status).toBe(404)
    expect((await get({ role: 'leader' }, 'missing-file.webp')).status).toBe(404)
  })
})

describe('sponsor links', () => {
  it('builds a mailto with an encoded subject', async () => {
    const { sponsorMailto } = await import('@/promo/sponsor')
    expect(sponsorMailto('camp@crfsrichmond.ca', 'Sponsoring: Food & drinks')).toBe(
      'mailto:camp@crfsrichmond.ca?subject=Sponsoring%3A%20Food%20%26%20drinks',
    )
  })

  it('only links sponsor websites over http(s)', async () => {
    const { safeWebsite } = await import('@/promo/sponsor')
    expect(safeWebsite('example.com')).toBe('https://example.com/')
    expect(safeWebsite(' http://shop.example.com/x ')).toBe('http://shop.example.com/x')
    expect(safeWebsite('javascript:alert(1)')).toBeNull()
    expect(safeWebsite('mailto:a@b.c')).toBeNull()
    expect(safeWebsite('')).toBeNull()
    expect(safeWebsite(null)).toBeNull()
    expect(safeWebsite('http://')).toBeNull()
  })
})
