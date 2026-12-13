import { describe, it, expect } from 'vitest'

import { testPayload } from './helpers'

describe('database', () => {
  it('has the sample data from pnpm seed', async () => {
    const payload = await testPayload()
    const users = await payload.find({ collection: 'users', where: { email: { equals: 'organizer@crfs.test' } } })
    expect(users.docs[0]?.role).toBe('organizer')
  })
})
