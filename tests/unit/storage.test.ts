import { afterEach, describe, expect, it } from 'vitest'

import { requireStorage, storageMissing } from '@/storage/requireStorage'

const run = (operation: string, file?: object) =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (requireStorage as any)({ operation, args: { req: { file } } })

describe('upload storage guard', () => {
  const saved = { VERCEL: process.env.VERCEL, S3_BUCKET: process.env.S3_BUCKET }
  afterEach(() => {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }
  })

  it('only flags a Vercel server without a bucket', () => {
    expect(storageMissing({})).toBe(false)
    expect(storageMissing({ VERCEL: '1' })).toBe(true)
    expect(storageMissing({ VERCEL: '1', S3_BUCKET: 'camp-files' })).toBe(false)
  })

  it('refuses uploads on Vercel without a bucket', () => {
    process.env.VERCEL = '1'
    delete process.env.S3_BUCKET
    expect(() => run('create')).toThrow(/storage/)
    expect(() => run('update', { name: 'a.jpg' })).toThrow(/storage/)
    expect(run('update')).toEqual({ req: { file: undefined } })
    expect(run('read')).toBeTruthy()
  })

  it('lets uploads through when the bucket is set', () => {
    process.env.VERCEL = '1'
    process.env.S3_BUCKET = 'camp-files'
    expect(run('create')).toBeTruthy()
  })
})
