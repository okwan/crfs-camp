import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { getCurrentUser } from '@/auth/currentUser'
import { redeemMagicLink, sendMagicLink } from '@/auth/magicLink'
import { createSessionCookie } from '@/auth/session'
import { findOrCreateParent } from '@/auth/users'
import { requestSignInLink } from '@/app/(frontend)/[locale]/sign-in/actions'
import { POST as verify } from '@/app/(frontend)/auth/verify/route'
import { POST as signOut } from '@/app/(frontend)/auth/sign-out/route'
import { GET as googleStart } from '@/app/(frontend)/auth/google/route'
import { GET as googleCallback } from '@/app/(frontend)/auth/google/callback/route'

import { captureEmails, cleanUp, form, makeUser, redirectOf, setCookie, signInAs, testPayload, uniqueEmail } from './helpers'

// Google itself is faked: the callback's code exchange and ID token come from here.
const google = vi.hoisted(() => ({ claims: {} as Record<string, unknown>, fail: false }))
vi.mock('arctic', async (importOriginal) => {
  const real = await importOriginal<typeof import('arctic')>()
  class FakeGoogle extends real.Google {
    async validateAuthorizationCode() {
      if (google.fail) throw new Error('bad code')
      return { idToken: () => 'id-token' } as never
    }
  }
  return { ...real, Google: FakeGoogle, decodeIdToken: () => google.claims }
})

const linkFrom = (text: string) => new URL(text.match(/https?:\/\/\S+/)![0])

describe('sign-in', () => {
  let emails: Awaited<ReturnType<typeof captureEmails>>
  beforeAll(async () => {
    emails = await captureEmails()
  })
  afterAll(async () => {
    emails.restore()
    await cleanUp()
  })

  it('makes a parent account for a new email, and finds it again', async () => {
    const payload = await testPayload()
    const email = uniqueEmail('new')
    const user = await findOrCreateParent(payload, { email: email.toUpperCase(), locale: 'zh' })
    expect(user.email).toBe(email)
    expect(user.role).toBe('parent')
    expect(user.preferredLanguage).toBe('zh')
    expect((await findOrCreateParent(payload, { email, locale: 'en' })).id).toBe(user.id)
  })

  it('makes listed people organizers', async () => {
    const payload = await testPayload()
    const email = uniqueEmail('boss')
    const existing = await makeUser('parent', { email })
    process.env.ORGANIZER_EMAILS = `someone@else.test, ${email.toUpperCase()}`
    expect((await findOrCreateParent(payload, { email, locale: 'en' })).role).toBe('organizer')
    const fresh = uniqueEmail('boss2')
    process.env.ORGANIZER_EMAILS = fresh
    expect((await findOrCreateParent(payload, { email: fresh, locale: 'en' })).role).toBe('organizer')
    delete process.env.ORGANIZER_EMAILS
    expect(existing.role).toBe('parent')
  })

  it('emails a one-time link that signs in once', async () => {
    const payload = await testPayload()
    const email = uniqueEmail('link')
    const res = await sendMagicLink(payload, { email, locale: 'en', origin: 'https://camp.example' })
    expect(res).toEqual({})
    const mail = emails.sent.at(-1)!
    expect(mail.to).toBe(email)
    expect(mail.subject).toBe('Your sign-in link for CRFS Summer Camps')
    const link = linkFrom(mail.text)
    expect(link.origin + link.pathname).toBe('https://camp.example/en/sign-in/check')
    const token = link.searchParams.get('token')!

    // Asking again straight away doesn't send another (the first link keeps working).
    expect(await sendMagicLink(payload, { email, locale: 'en', origin: 'x' })).toEqual({ throttled: true })

    const user = await redeemMagicLink(payload, { email, token })
    expect(user?.email).toBe(email)
    expect(user).not.toHaveProperty('loginTokenHash')
    expect(await redeemMagicLink(payload, { email, token })).toBeNull() // used up
  })

  it('refuses a wrong or expired link, and uses it up anyway', async () => {
    const payload = await testPayload()
    const email = uniqueEmail('wrong')
    await sendMagicLink(payload, { email, locale: 'zh', origin: 'https://camp.example' })
    const mail = emails.sent.at(-1)!
    expect(mail.subject).toBe('CRFS 夏令营登录链接')
    const token = linkFrom(mail.text).searchParams.get('token')!
    expect(await redeemMagicLink(payload, { email, token: 'guess' })).toBeNull()
    expect(await redeemMagicLink(payload, { email, token })).toBeNull() // the guess used it up

    const u = (await payload.find({ collection: 'users', where: { email: { equals: email } } })).docs[0]
    await payload.update({ collection: 'users', id: u.id, overrideAccess: true, data: { loginTokenSentAt: null } })
    await sendMagicLink(payload, { email, locale: 'en', origin: 'https://camp.example' })
    const token2 = linkFrom(emails.sent.at(-1)!.text).searchParams.get('token')!
    await payload.db.updateOne({
      collection: 'users',
      where: { id: { equals: u.id } },
      data: { loginTokenExpires: new Date(Date.now() - 1000).toISOString() },
    })
    expect(await redeemMagicLink(payload, { email, token: token2 })).toBeNull()
    expect(await redeemMagicLink(payload, { email: uniqueEmail('nobody'), token })).toBeNull()
  })

  it('shows the link on screen only in development', async () => {
    const payload = await testPayload()
    vi.stubEnv('NODE_ENV', 'development')
    const res = await sendMagicLink(payload, { email: uniqueEmail('dev'), locale: 'en', origin: 'http://localhost:3000' })
    vi.unstubAllEnvs()
    expect(res.devLink).toMatch(/^http:\/\/localhost:3000\/en\/sign-in\/check\?/)
  })

  it('the sign-in form checks the address, then says the email is on its way', async () => {
    expect(await redirectOf(() => requestSignInLink(form({ locale: 'zh', email: 'nope' })))).toBe('/zh/sign-in?error=email&email=nope')
    const email = uniqueEmail('form')
    const to = await redirectOf(() => requestSignInLink(form({ locale: 'xx', email })))
    expect(to).toBe(`/en/sign-in?${new URLSearchParams({ sent: '1', email })}`)
    const again = await redirectOf(() => requestSignInLink(form({ locale: 'en', email })))
    expect(again).toContain('throttled=1')
  })

  it('the link page signs in and sets the session cookie, or sends back with an error', async () => {
    const payload = await testPayload()
    const email = uniqueEmail('verify')
    await sendMagicLink(payload, { email, locale: 'zh', origin: 'https://camp.example' })
    const token = linkFrom(emails.sent.at(-1)!.text).searchParams.get('token')!
    const post = (data: Record<string, string>) =>
      verify(new Request('http://localhost:3000/auth/verify', { method: 'POST', body: form(data), headers: { host: 'localhost:3000' } }))

    const bad = await post({ email, token: 'nope', locale: 'zh' })
    expect(bad.status).toBe(303)
    expect(bad.headers.get('location')).toBe('http://localhost:3000/zh/sign-in?error=link')

    await payload.db.updateOne({ collection: 'users', where: { email: { equals: email } }, data: { loginTokenSentAt: null } })
    await sendMagicLink(payload, { email, locale: 'zh', origin: 'https://camp.example' })
    const token2 = linkFrom(emails.sent.at(-1)!.text).searchParams.get('token')!
    const ok = await post({ email, token: token2, locale: 'zh' })
    expect(ok.headers.get('location')).toBe('http://localhost:3000/zh/account')
    const cookie = ok.headers.get('set-cookie')!
    expect(cookie).toMatch(/payload-token=/)

    // That cookie is a real session: the site now sees this person.
    setCookie(cookie.split(';')[0])
    expect((await getCurrentUser())?.email).toBe(email)
    expect(token).not.toBe(token2)

    const missing = await post({ locale: 'en' })
    expect(missing.headers.get('location')).toBe('http://localhost:3000/en/sign-in?error=link')
  })

  it('signing out ends the session and clears the cookie', async () => {
    const payload = await testPayload()
    const user = await makeUser()
    const cookie = (await createSessionCookie(payload, user)).split(';')[0]
    setCookie(cookie)
    expect((await getCurrentUser())?.id).toBe(user.id)
    const res = await signOut(
      new Request('http://localhost:3000/auth/sign-out', { method: 'POST', body: form({ locale: 'zh' }), headers: { cookie, host: 'localhost:3000' } }),
    )
    expect(res.headers.get('location')).toBe('http://localhost:3000/zh')
    const expires = res.headers.get('set-cookie')!.match(/payload-token=;.*Expires=([^;]+)/i)![1]
    expect(new Date(expires).getTime()).toBeLessThanOrEqual(Date.now())
    expect(await getCurrentUser()).toBeNull() // the old cookie no longer works
    // Signing out when not signed in just goes home.
    const anon = await signOut(new Request('http://localhost:3000/auth/sign-out', { method: 'POST', body: form({}), headers: { host: 'localhost:3000' } }))
    expect(anon.headers.get('location')).toBe('http://localhost:3000/en')
  })

  it('nobody is signed in without a session', async () => {
    await signInAs(null)
    expect(await getCurrentUser()).toBeNull()
  })
})

describe('Google sign-in', () => {
  const env = { ...process.env }
  afterAll(async () => {
    process.env = env
    await cleanUp()
  })

  it('goes back to the sign-in page when Google is not set up', async () => {
    delete process.env.GOOGLE_CLIENT_ID
    const res = await googleStart(new Request('http://localhost:3000/auth/google?locale=zh', { headers: { host: 'localhost:3000' } }))
    expect(res.headers.get('location')).toBe('http://localhost:3000/zh/sign-in')
  })

  it('sends people to Google with a one-time state', async () => {
    process.env.GOOGLE_CLIENT_ID = 'client'
    process.env.GOOGLE_CLIENT_SECRET = 'secret'
    const res = await googleStart(new Request('http://localhost:3000/auth/google?locale=zh'))
    const to = new URL(res.headers.get('location')!)
    expect(to.host).toBe('accounts.google.com')
    expect(to.searchParams.get('prompt')).toBe('select_account')
    const cookies = res.headers.getSetCookie().join('\n')
    expect(cookies).toContain(`crfs-google-state=${to.searchParams.get('state')}`)
    expect(cookies).toContain('crfs-google-locale=zh')
  })

  it('signs in a verified Google account and links it', async () => {
    process.env.GOOGLE_CLIENT_ID = 'client'
    process.env.GOOGLE_CLIENT_SECRET = 'secret'
    const payload = await testPayload()
    const existing = await makeUser('parent', { name: '' })
    const call = (query: string, cookie = 'crfs-google-state=abc; crfs-google-verifier=v; crfs-google-locale=zh') => {
      setCookie(cookie)
      return googleCallback(new Request(`http://localhost:3000/auth/google/callback?${query}`, { headers: { host: 'localhost:3000' } }))
    }
    const fail = 'http://localhost:3000/zh/sign-in?error=google'

    expect((await call('code=1&state=wrong')).headers.get('location')).toBe(fail)
    expect((await call('state=abc')).headers.get('location')).toBe(fail)
    google.fail = true
    expect((await call('code=1&state=abc')).headers.get('location')).toBe(fail)
    google.fail = false
    google.claims = { sub: 'g-1', email: existing.email, email_verified: false }
    expect((await call('code=1&state=abc')).headers.get('location')).toBe(fail)

    google.claims = { sub: `g-${existing.id}`, email: existing.email, email_verified: true, name: 'Robin G' }
    const ok = await call('code=1&state=abc')
    expect(ok.headers.get('location')).toBe('http://localhost:3000/zh/account')
    const setCookies = ok.headers.getSetCookie().join('\n')
    expect(setCookies).toMatch(/payload-token=\S+/)
    expect(setCookies).toMatch(/crfs-google-state=;/)
    const linked = await payload.findByID({ collection: 'users', id: existing.id, overrideAccess: true })
    expect(linked.googleId).toBe(`g-${existing.id}`)
    expect(linked.name).toBe('Robin G')

    // A brand-new person gets a parent account; the language cookie falls back to English.
    google.claims = { sub: 'g-new', email: uniqueEmail('google'), email_verified: true, name: 'New G' }
    const fresh = await call('code=1&state=abc', 'crfs-google-state=abc; crfs-google-verifier=v')
    expect(fresh.headers.get('location')).toBe('http://localhost:3000/en/account')
  })

  it('remembers a sign-in that started on the CMS login page, and its pop-up', async () => {
    process.env.GOOGLE_CLIENT_ID = 'client'
    process.env.GOOGLE_CLIENT_SECRET = 'secret'
    const popup = await googleStart(new Request('http://localhost:3000/auth/google?next=admin&popup=1&locale=zh'))
    const set = popup.headers.getSetCookie().join('\n')
    expect(set).toContain('crfs-google-next=admin')
    expect(set).toContain('crfs-google-popup=1')
    // A plain site sign-in forgets any earlier admin start.
    const plain = (await googleStart(new Request('http://localhost:3000/auth/google?locale=en'))).headers.getSetCookie().join('\n')
    expect(plain).toMatch(/crfs-google-next=;/)
    expect(plain).toMatch(/crfs-google-popup=;/)

    delete process.env.GOOGLE_CLIENT_ID
    const off = await googleStart(new Request('http://localhost:3000/auth/google?next=admin', { headers: { host: 'localhost:3000' } }))
    expect(off.headers.get('location')).toBe('http://localhost:3000/admin/login')
  })

  it('sends staff from the CMS login page into /admin, and others to My account', async () => {
    process.env.GOOGLE_CLIENT_ID = 'client'
    process.env.GOOGLE_CLIENT_SECRET = 'secret'
    const organizer = await makeUser('organizer')
    const parent = await makeUser('parent')
    const base = 'crfs-google-state=abc; crfs-google-verifier=v; crfs-google-locale=zh; crfs-google-next=admin'
    const call = (cookie: string) => {
      setCookie(cookie)
      return googleCallback(new Request('http://localhost:3000/auth/google/callback?code=1&state=abc', { headers: { host: 'localhost:3000' } }))
    }

    google.claims = { sub: `g-${organizer.id}`, email: organizer.email, email_verified: true }
    expect((await call(base)).headers.get('location')).toBe('http://localhost:3000/admin')

    google.claims = { sub: `g-${parent.id}`, email: parent.email, email_verified: true }
    const notStaff = await call(base)
    expect(notStaff.headers.get('location')).toBe('http://localhost:3000/zh/account?notice=no-admin')
    expect(notStaff.headers.getSetCookie().join('\n')).toMatch(/payload-token=\S+/)

    // In the pop-up: a small page tells the login page where to go, then closes.
    google.claims = { sub: `g-${organizer.id}`, email: organizer.email, email_verified: true }
    const done = await call(`${base}; crfs-google-popup=1`)
    expect(done.status).toBe(200)
    expect(done.headers.get('content-type')).toContain('text/html')
    const html = await done.text()
    expect(html).toContain('"to":"http://localhost:3000/admin"')
    expect(html).toContain('BroadcastChannel("crfs-google-signin")')
    expect(done.headers.getSetCookie().join('\n')).toMatch(/payload-token=\S+/)

    // A failed pop-up sign-in goes back to the CMS login page with a message.
    google.claims = { sub: 'g-x', email: organizer.email, email_verified: false }
    const failed = await (await call(`${base}; crfs-google-popup=1`)).text()
    expect(failed).toContain('"ok":false,"to":"http://localhost:3000/admin/login?google=failed"')
    expect((await call(base)).headers.get('location')).toBe('http://localhost:3000/admin/login?google=failed')
  })
})
