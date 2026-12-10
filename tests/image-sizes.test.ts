import { describe, it, expect } from 'vitest'
import { availableVariant, imageUrl, previewVariant, tileVariant } from '../app/utils/images'

const images = { public: 'https://pub.example.com/avif', restricted: '/img', variants: ['533', '1065', '2160'], ext: 'avif' }
const photo = (extra: { sizes?: number; vis?: 'public' | 'restricted'; id?: string } = {}) =>
  ({ id: 'p1', vis: 'public' as const, rev: 7, ...extra })

describe('availableVariant', () => {
  it('leaves everything alone when the photo has every size (sizes absent)', () => {
    for (const v of images.variants) expect(availableVariant(images, photo(), v)).toBe(v)
  })
  it('clamps to the largest size that exists', () => {
    expect(availableVariant(images, photo({ sizes: 2 }), '2160')).toBe('1065')
    expect(availableVariant(images, photo({ sizes: 2 }), '1065')).toBe('1065')
    expect(availableVariant(images, photo({ sizes: 2 }), '533')).toBe('533')
    for (const v of images.variants) expect(availableVariant(images, photo({ sizes: 1 }), v)).toBe('533')
  })
  it('never goes below the smallest size', () => {
    expect(availableVariant(images, photo({ sizes: 0 }), '2160')).toBe('533')
  })
  it('passes unknown names through untouched', () => {
    expect(availableVariant(images, photo({ sizes: 1 }), 'thumb')).toBe('thumb')
  })
})

describe('imageUrl with fewer sizes', () => {
  it('asks only for files that exist', () => {
    expect(imageUrl(images, photo({ sizes: 2 }), '2160')).toBe('https://pub-79a214f2d3e8456ca7760f61da9e18ae.r2.dev/avif/1065/p1.avif?v=7')
    expect(imageUrl(images, photo({ sizes: 1, vis: 'restricted', id: 'p2' }), '1065')).toBe('/api/avif/533/p2.avif?v=7')
    expect(imageUrl(images, photo(), '2160')).toBe('https://pub-79a214f2d3e8456ca7760f61da9e18ae.r2.dev/avif/2160/p1.avif?v=7')
  })
  it('works together with the tile and preview picks (large zoom on a small original)', () => {
    const small = photo({ sizes: 1 })
    expect(tileVariant(images, 6)).toBe('1065')                                   // what the grid asks for at max zoom
    expect(imageUrl(images, small, tileVariant(images, 6))).toContain('/533/')    // what it gets
    expect(imageUrl(images, small, previewVariant(images))).toContain('/533/')
  })
})
