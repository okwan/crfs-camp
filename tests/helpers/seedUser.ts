import { getPayload } from 'payload'
import config from '../../src/payload.config.js'

export const testUser = {
  email: 'dev@payloadcms.com',
  password: 'test',
}

/**
 * Seeds a test user for e2e admin tests.
 */
export async function seedTestUser(): Promise<void> {
  const payload = await getPayload({ config })

  // Delete existing test user if any
  await payload.delete({
    collection: 'users',
    where: {
      email: {
        equals: testUser.email,
      },
    },
  })

  // Create fresh test user
  await payload.create({
    collection: 'users',
    data: { ...testUser, role: 'organizer' },
  })
}

/**
 * Cleans up test user after tests
 */
export async function cleanupTestUser(): Promise<void> {
  const payload = await getPayload({ config })

  await payload.delete({
    collection: 'users',
    where: {
      email: {
        equals: testUser.email,
      },
    },
  })
}

/**
 * Deletes test families (their registrations, children and accounts) whose email contains
 * `part` and matches `pattern`. Uses the database directly, so no one has to be signed in.
 */
export async function removeFamilies(part: string, pattern: RegExp): Promise<void> {
  const payload = await getPayload({ config })
  const users = await payload.find({
    collection: 'users',
    where: { email: { contains: part } },
    depth: 0,
    pagination: false,
  })
  for (const u of users.docs.filter((d) => pattern.test(d.email))) {
    const mine = { guardian: { equals: u.id } }
    const kids = await payload.find({ collection: 'campers', where: mine, depth: 0, pagination: false })
    const ids = kids.docs.map((k) => k.id)
    if (ids.length) await payload.delete({ collection: 'attendance', where: { camper: { in: ids } } })
    await payload.delete({ collection: 'registrations', where: mine })
    await payload.delete({ collection: 'campers', where: mine })
    await payload.delete({ collection: 'users', id: u.id })
  }
}
