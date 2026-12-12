import fs from 'fs/promises'
import path from 'path'
import type { Endpoint } from 'payload'

import { hasRole } from '../access/roles'
import { guideDir } from './dir'

/** Screenshots for the organizer guide, at /api/guide-images/<name>.webp. Staff only, like the guide itself. */
export const guideImagesEndpoint: Endpoint = {
  path: '/guide-images/:name',
  method: 'get',
  handler: async (req) => {
    if (!hasRole(req.user, 'organizer', 'leader')) return new Response('Not found', { status: 404 })
    const name = String(req.routeParams?.name ?? '')
    if (!/^[a-z0-9-]+\.webp$/.test(name)) return new Response('Not found', { status: 404 })
    try {
      const file = await fs.readFile(path.join(guideDir(), 'images', name))
      return new Response(new Uint8Array(file), {
        headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=86400' },
      })
    } catch {
      return new Response('Not found', { status: 404 })
    }
  },
}
