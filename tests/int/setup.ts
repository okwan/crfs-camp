import { vi } from 'vitest'

import { queueBackground, testHeaders } from './state'

// What Next.js gives server code during a request, faked for tests.
vi.mock('next/headers', () => ({
  headers: async () => testHeaders(),
  cookies: async () => {
    const h = testHeaders()
    const jar = new Map(
      (h.get('cookie') ?? '')
        .split(';')
        .map((c) => c.trim().split('='))
        .filter(([k]) => k)
        .map(([k, ...v]) => [k, v.join('=')] as const),
    )
    return { get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined) }
  },
}))

// redirect() ends a server action by throwing; the tests catch it and read where it went.
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw Object.assign(new Error(`REDIRECT ${url}`), { redirectTo: url })
  },
  notFound: () => {
    throw new Error('NOT_FOUND')
  },
}))

vi.mock('next/cache', () => ({ revalidatePath: () => {} }))

// after() only works inside a request, once the response is sent and the save is committed. Starting
// the work at once raced the save ("Not Found"), so it waits until the test calls settleBackground().
vi.mock('next/server', async (importOriginal) => {
  const real = await importOriginal<typeof import('next/server')>()
  return { ...real, after: queueBackground }
})
