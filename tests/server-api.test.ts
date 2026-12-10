import { createApp, createError, createRouter, defineEventHandler, getHeader, toWebHandler } from 'h3'
import { describe, expect, it, vi } from 'vitest'
import type { Manifest } from '../app/types/manifest'
import manifestHandler from '../server/api/manifest.get'
import imageHandler from '../server/api/avif/[size]/[...key].get'

// Exercise the route's group authorization independently of Cloudflare Access.
// Production verification of the Access assertion needs a separate integration test.
vi.mock('../server/utils/auth', () => ({
  requireAuthEmail(event: Parameters<typeof getHeader>[0]) {
    const email = getHeader(event, 'x-test-user')
    if (!email) throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
    return email.toLowerCase().trim()
  },
}))

const manifest = (id: string): Manifest => ({
  schema: 1,
  generated: '2026-12-01T00:00:00Z',
  scope: 'restricted',
  images: { public: 'https://example.test', variants: ['533'], ext: 'avif' },
  people: [], cameras: [], locations: [],
  albums: [{ id: 'shared', title: 'Shared album', vis: 'restricted', photos: [id] }],
  photos: [{ id, w: 1, h: 1, created: '2026-12-01T00:00:00', cam: 1, rating: 1, vis: 'restricted', rev: 1 }],
})

function testApp(omitted: string[] = []) {
  const entries: Record<string, unknown> = {
    'manifests/users.json': { 'alice@example.test': ['alice'], 'bob@example.test': ['bob'] },
    'manifests/public.json': manifest('public'),
    'manifests/alice.json': manifest('alice-photo'),
    'manifests/bob.json': manifest('bob-photo'),
    'avif/533/alice-photo.avif': 'alice image',
    'avif/533/bob-photo.avif': 'bob image',
  }
  const get = vi.fn(async (key: string) => {
    const value = entries[key]
    if (value === undefined || omitted.includes(key)) return null
    return {
      json: async () => value,
      body: new Response(typeof value === 'string' ? value : JSON.stringify(value)).body,
    }
  })
  const app = createApp()
  app.use(defineEventHandler((event) => {
    event.context.cloudflare = { env: { PRIVATE_BUCKET: { get } } } as never
  }))
  const router = createRouter()
  router.get('/api/manifest', manifestHandler)
  router.get('/api/avif/:size/**:key', imageHandler)
  app.use(router)
  const handle = toWebHandler(app)
  const request = (path: string, user?: string) => handle(new Request(`http://localhost${path}`, {
    headers: user ? { 'x-test-user': user } : {},
  }))
  return { request, get }
}

describe('private manifest endpoint', () => {
  it('returns only the public and permitted group manifests without caching', async () => {
    const { request, get } = testApp()
    const response = await request('/api/manifest', 'Alice@example.test')
    expect(response.status).toBe(200)
    const result = await response.json() as Manifest
    expect(result.photos.map(photo => photo.id)).toEqual(['public', 'alice-photo'])
    expect(get).not.toHaveBeenCalledWith('manifests/bob.json')
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('retains photo membership from both copies of an album', async () => {
    const { request } = testApp()
    const response = await request('/api/manifest', 'alice@example.test')
    const result = await response.json() as Manifest
    expect(result.albums.find(album => album.id === 'shared')?.photos).toEqual(expect.arrayContaining(['public', 'alice-photo']))
  })

  it('rejects a request without an authenticated identity', async () => {
    const { request, get } = testApp()
    expect((await request('/api/manifest')).status).toBe(401)
    expect(get).not.toHaveBeenCalled()
  })

  it('rejects a user without a configured group', async () => {
    const { request, get } = testApp()
    expect((await request('/api/manifest', 'unknown@example.test')).status).toBe(403)
    expect(get).not.toHaveBeenCalledWith('manifests/public.json')
  })

  it('does not disclose configured email addresses to an unassigned user', async () => {
    const { request } = testApp()
    const response = await request('/api/manifest', 'unknown@example.test')
    expect(await response.text()).not.toContain('alice@example.test')
  })

  it('fails closed when an authorized group manifest is missing', async () => {
    const { request } = testApp(['manifests/alice.json'])
    expect((await request('/api/manifest', 'alice@example.test')).status).toBe(500)
  })
})

describe('private image endpoint', () => {
  it('returns an authorized image and rejects unsupported sizes', async () => {
    const { request } = testApp()
    const response = await request('/api/avif/533/alice-photo.avif', 'alice@example.test')
    expect(response.status).toBe(200)
    expect(await response.text()).toBe('alice image')
    expect(response.headers.get('content-type')).toBe('image/avif')
    expect((await request('/api/avif/999/alice-photo.avif', 'alice@example.test')).status).toBe(400)
  })

  it('rejects an image belonging only to another permission group', async () => {
    const { request } = testApp()
    expect([403, 404]).toContain((await request('/api/avif/533/bob-photo.avif', 'alice@example.test')).status)
  })
})
