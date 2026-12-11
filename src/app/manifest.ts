import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'CRFS Summer Camps',
    short_name: 'CRFS Camps',
    description: 'Summer camps from Christian Respite Family Service: sign up, schedules, photos and Build-A-Star.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0b2f3a',
    theme_color: '#0b2f3a',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
