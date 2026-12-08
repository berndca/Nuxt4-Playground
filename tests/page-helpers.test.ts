import { describe, it, expect } from 'vitest'
import type { Manifest, Photo } from '../app/utils/manifest'
import { buildGallery } from '../app/utils/normalize'
import { previewVariant, tileVariant } from '../app/utils/images'
import { formatCreated, formatGroupTitle } from '../app/utils/format'
import { dateRange, locationOptions, personOptions } from '../app/utils/facets'

const ph = (id: string, created: string, extra: Partial<Photo> = {}): Photo =>
  ({ id, w: 4000, h: 3000, created, cam: 1, rating: 3, vis: 'public', rev: 1, ...extra })

const manifest: Manifest = {
  schema: 1, generated: '2026-12-06T10:00:00Z', scope: 'restricted',
  images: { public: 'https://pub.example.com', restricted: '/img', variants: ['thumb', 'medium', 'full_res'], ext: 'avif' },
  people: [{ id: 1, name: 'Anna' }, { id: 2, name: 'ben' }, { id: 3, name: 'Cleo' }, { id: 9, name: 'Owner only' }],
  cameras: [{ id: 1, model: 'Pixel', owner: 9 }],
  locations: [
    { id: 1, name: 'Europe', kind: 'continent' },
    { id: 2, name: 'Spain', kind: 'country', parent: 1 },
    { id: 3, name: 'Maspalomas', familiar: 'Playa del Inglés', kind: 'place', parent: 2 },
    { id: 4, name: 'France', kind: 'country', parent: 1 },
    { id: 5, name: 'Paris', kind: 'place', parent: 4 },
  ],
  albums: [{ id: 'A', title: 'A', parent: null, vis: 'public', photos: ['a', 'b', 'c', 'd'] }],
  photos: [
    ph('a', '2026-10-03T15:32:10', { loc: 3, people: [2, 1] }),
    ph('b', '2026-10-04T09:00:00', { loc: 3, people: [2] }),
    ph('c', '2026-12-30T08:00:00', { loc: 5 }),
    ph('d', '2027-01-01T00:10:00'),
  ],
}
const g = buildGallery(manifest)

describe('tileVariant / previewVariant', () => {
  const images = manifest.images
  it('small tiles use the smallest variant, large tiles the next size up', () => {
    for (const z of [1, 2, 3, 4]) expect(tileVariant(images, z)).toBe('thumb')
    for (const z of [5, 6]) expect(tileVariant(images, z)).toBe('medium')
  })
  it('degrades when variants are missing', () => {
    expect(tileVariant({ variants: ['only'] }, 6)).toBe('only')
    expect(tileVariant({ variants: [] }, 6)).toBe('thumb')
  })
  it('preview prefers the middle variant', () => {
    expect(previewVariant(images)).toBe('medium')
    expect(previewVariant({ variants: ['only'] })).toBe('only')
    expect(previewVariant({ variants: [] })).toBe('thumb')
  })
})

describe('formatGroupTitle', () => {
  const t = (by: Parameters<typeof formatGroupTitle>[0], key: string, label = key) => formatGroupTitle(by, { key, label }, 'en-GB')
  it('formats time groups for the locale', () => {
    const day = t('day', '2026-10-03')
    for (const part of ['Saturday', '3', 'October', '2026']) expect(day).toContain(part)
    const month = t('month', '2026-10')
    expect(month).toContain('October')
    expect(month).toContain('2026')
    expect(t('year', '2026')).toBe('2026')
    expect(t('week', '2026-W05')).toBe('2026 · W5')
  })
  it('uses labels for entity groups and a fallback for the unknown group', () => {
    expect(t('country', '2', 'Spain')).toBe('Spain')
    expect(t('country', '', '')).toBe('Unknown')
    expect(formatGroupTitle('author', { key: '', label: '' }, 'en-GB', 'Niemand')).toBe('Niemand')
  })
  it('falls back to the raw key if it is malformed', () => {
    expect(t('day', 'garbage')).toBe('garbage')
    expect(t('month', '2026-1x')).toBe('2026-1x')
  })
  it('a date near midnight never shifts day, whatever the process timezone is', () => {
    expect(t('day', '2026-03-29')).toContain('29')
    expect(t('month', '2026-01')).toContain('January')
  })
})

describe('formatCreated', () => {
  it('shows the stored wall-clock time', () => {
    const s = formatCreated('2026-10-03T15:32:10', 'en-GB')
    expect(s).toContain('15:32')
    expect(s).toContain('Oct')
    expect(s).toContain('2026')
    expect(formatCreated('2026-01-01T00:10:00', 'en-GB')).toContain('00:10')
  })
  it('returns unparsable input unchanged', () => expect(formatCreated('soon')).toBe('soon'))
})

describe('facets', () => {
  it('locationOptions: depth-first, alphabetical siblings, subtree counts', () => {
    expect(locationOptions(g)).toEqual([
      { id: 1, label: 'Europe', depth: 0, count: 3 },
      { id: 4, label: 'France', depth: 1, count: 1 },
      { id: 5, label: 'Paris', depth: 2, count: 1 },
      { id: 2, label: 'Spain', depth: 1, count: 2 },
      { id: 3, label: 'Playa del Inglés', depth: 2, count: 2 },
    ])
  })
  it('personOptions: only people in photos, alphabetical (case-insensitive), with counts', () => {
    expect(personOptions(g)).toEqual([
      { id: 1, name: 'Anna', count: 1 },
      { id: 2, name: 'ben', count: 2 },
    ]) // Cleo is listed in the manifest but in no photo; the camera owner is not "in" a photo
  })
  it('dateRange', () => {
    expect(dateRange(g)).toEqual({ min: '2026-10-03', max: '2027-01-01' })
    expect(dateRange(buildGallery({ ...manifest, photos: [] }))).toBe(null)
    expect(dateRange(buildGallery({ ...manifest, photos: [ph('x', 'garbage')] }))).toBe(null)
  })
})
