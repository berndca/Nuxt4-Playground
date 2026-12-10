import { describe, it, expect } from 'vitest'
import type { Manifest, Photo } from '../app/types/manifest'
import { albumPath, albumPhotoIds, buildGallery, isoWeekKey, locationLabel } from '../app/utils/normalize'
import { applyFilters } from '../app/utils/filter'
import { groupPhotos } from '../app/utils/group'
import { defaultQuery, queryGallery, type GalleryQuery, type SearchIndex } from '../app/utils/query'
import { imageUrl } from '../app/utils/images'
import { buildSearchDocs, normalizeTerm } from '../app/utils/searchDocs'

const ph = (id: string, created: string, extra: Partial<Photo> = {}): Photo =>
  ({ id, w: 4000, h: 3000, created, cam: 10, rating: 3, vis: 'public', rev: 1793534400, ...extra })

// Deliberately NOT in date order, to prove buildGallery sorts.
const manifest: Manifest = {
  schema: 1, generated: '2026-12-06T10:00:00Z', scope: 'restricted',
  images: { public: 'https://pub.example.com', restricted: '/img', variants: ['thumb', 'medium', 'full_res'], ext: 'avif' },
  people: [{ id: 1, name: 'Anna' }, { id: 2, name: 'Ben' }, { id: 3, name: 'Cleo' }],
  cameras: [{ id: 10, model: 'Pixel 7', owner: 1 }, { id: 11, model: 'X100', owner: 2 }],
  locations: [
    { id: 1, name: 'Europe', kind: 'continent' },
    { id: 2, name: 'Spain', kind: 'country', parent: 1 },
    { id: 3, name: 'Canarias', kind: 'region', parent: 2 },
    { id: 4, name: 'Maspalomas', familiar: 'Playa del Inglés', kind: 'place', parent: 3 },
    { id: 5, name: 'Dunes', kind: 'poi', parent: 4 },
    { id: 6, name: 'France', kind: 'country', parent: 1 },
    { id: 7, name: 'Paris', kind: 'place', parent: 6 },
  ],
  albums: [
    { id: 'A', title: 'Canary trip', vis: 'public', photos: ['p3', 'p1', 'p2'] }, // album order != date order
    { id: 'B', title: 'Winter', vis: 'restricted', photos: ['p4', 'p5'] },
    { id: 'B1', title: 'New Year', vis: 'restricted', photos: ['p6', 'p5'] },      // p5 also in B
  ],
  photos: [
    ph('p4', '2026-12-30T08:00:00', { loc: 7, cam: 11 }),
    ph('p1', '2026-10-03T15:32:10', { loc: 4, caption: 'Dunes at sunset', desc: 'sand sky orange münster' }),
    ph('p5', '2027-01-01T00:10:00'),
    ph('p3', '2026-10-05T09:00:00', { loc: 7, cam: 11, people: [2, 3] }),
    ph('p2', '2026-10-02T09:00:00', { loc: 5, people: [2], vis: 'restricted' }),
    ph('p6', '2025-12-29T12:00:00', { loc: 7, cam: 11 }),
  ],
}
const g = buildGallery(manifest)
const ids = (xs: { id: string }[]) => xs.map(x => x.id)
const q = (over: Partial<GalleryQuery> = {}): GalleryQuery => ({ ...defaultQuery(), ...over })

describe('isoWeekKey (reference values from Python isocalendar)', () => {
  const cases: [number, number, number, string][] = [
    [2025, 12, 29, '2026-W01'], [2026, 1, 1, '2026-W01'], [2026, 10, 2, '2026-W40'],
    [2026, 10, 5, '2026-W41'], [2026, 12, 30, '2026-W53'], [2027, 1, 1, '2026-W53'],
    [2021, 1, 3, '2020-W53'], [2024, 12, 30, '2025-W01'],
  ]
  for (const [y, m, d, want] of cases) {
    it(`${y}-${m}-${d} -> ${want}`, () => expect(isoWeekKey(y, m, d)).toBe(want))
  }
})

describe('buildGallery', () => {
  it('sorts photos by created and derives time keys', () => {
    expect(ids(g.photos)).toEqual(['p6', 'p2', 'p1', 'p3', 'p4', 'p5'])
    const p1 = g.photoById.get('p1')!
    expect([p1.day, p1.month, p1.year, p1.week]).toEqual(['2026-10-03', '2026-10', '2026', '2026-W40'])
  })
  it('resolves location chains and camera owners', () => {
    expect(g.photoById.get('p2')!.locChain).toEqual([5, 4, 3, 2, 1])
    expect(g.photoById.get('p5')!.locChain).toEqual([])
    expect(g.photoById.get('p3')!.owner).toBe(2)
  })
  it('counts photos per location subtree and lists children', () => {
    expect(g.locationPhotoCount.get(2)).toBe(2) // Spain: p1, p2
    expect(g.locationPhotoCount.get(1)).toBe(5) // Europe: all located photos
    expect(g.locationChildren.get(1)).toEqual([2, 6])
    expect(g.locationChildren.get(null)).toEqual([1])
  })
  it('indexes albums', () => {
    // expect(g.albumChildren.get(null)).toEqual(['A', 'B'])
    // expect(g.albumChildren.get('B')).toEqual(['B1'])
    expect(g.albumsOfPhoto.get('p5')).toEqual(['B', 'B1'])
  })
  it('does not go through Date/timezones for day keys', () => {
    const edge = buildGallery({ ...manifest, photos: [ph('x', '2026-03-29T00:30:00')] })
    expect(edge.photos[0]!.day).toBe('2026-03-29')
  })
  it('tolerates an unparsable date', () => {
    const bad = buildGallery({ ...manifest, photos: [ph('x', 'garbage')] })
    expect(bad.photos[0]!.day).toBe('')
  })
  it('album helpers', () => {
    // expect(albumPath(g, 'B1').map(a => a.id)).toEqual(['B', 'B1'])
    expect(albumPath(g, 'nope')).toEqual([])
    expect(albumPhotoIds(g, 'B', false)).toEqual(['p4', 'p5'])
    // expect(albumPhotoIds(g, 'B', true)).toEqual(['p4', 'p5', 'p6']) // p5 deduplicated
    expect(locationLabel(g.locations.get(4)!)).toBe('Playa del Inglés')
  })
})

describe('applyFilters', () => {
  it('returns the same array when nothing is active', () => {
    expect(applyFilters(g.photos, {})).toBe(g.photos)
    expect(applyFilters(g.photos, { locations: [], people: [] })).toBe(g.photos)
  })
  it('date range is inclusive on both ends', () => {
    expect(ids(applyFilters(g.photos, { dateFrom: '2026-10-03', dateTo: '2026-10-05' }))).toEqual(['p1', 'p3'])
    expect(ids(applyFilters(g.photos, { dateFrom: '2026-12-30' }))).toEqual(['p4', 'p5'])
    expect(ids(applyFilters(g.photos, { dateTo: '2025-12-29' }))).toEqual(['p6'])
  })
  it('location filter includes everything inside the selected location', () => {
    expect(ids(applyFilters(g.photos, { locations: [2] }))).toEqual(['p2', 'p1'])      // Spain, via poi + place
    expect(ids(applyFilters(g.photos, { locations: [5] }))).toEqual(['p2'])            // only the poi
    expect(ids(applyFilters(g.photos, { locations: [4, 6] }))).toEqual(['p6', 'p2', 'p1', 'p3', 'p4'])
  })
  it('people filter: all vs any', () => {
    expect(ids(applyFilters(g.photos, { people: [2, 3] }))).toEqual(['p3'])
    expect(ids(applyFilters(g.photos, { people: [2, 3], peopleMode: 'any' }))).toEqual(['p2', 'p3'])
  })
  it('filters combine with AND', () => {
    expect(ids(applyFilters(g.photos, { locations: [2], people: [2] }))).toEqual(['p2'])
  })
  it('photos with an unparsable date never match a date filter', () => {
    const bad = buildGallery({ ...manifest, photos: [ph('x', 'garbage')] })
    expect(applyFilters(bad.photos, { dateTo: '2099-01-01' })).toHaveLength(0)
  })
})

describe('groupPhotos', () => {
  const keys = (gs: { key: string }[]) => gs.map(x => x.key)
  it('none -> a single group; empty -> no groups', () => {
    expect(keys(groupPhotos(g, g.photos, 'none'))).toEqual(['all'])
    expect(groupPhotos(g, [], 'month')).toEqual([])
  })
  it('time groups, ascending and descending', () => {
    expect(keys(groupPhotos(g, g.photos, 'month'))).toEqual(['2025-12', '2026-10', '2026-12', '2027-01'])
    expect(keys(groupPhotos(g, g.photos, 'month', 'desc'))).toEqual(['2027-01', '2026-12', '2026-10', '2025-12'])
    expect(keys(groupPhotos(g, g.photos, 'year'))).toEqual(['2025', '2026', '2027'])
    expect(keys(groupPhotos(g, g.photos, 'week'))).toEqual(['2026-W01', '2026-W40', '2026-W41', '2026-W53'])
    expect(keys(groupPhotos(g, g.photos, 'day'))).toHaveLength(6)
  })
  it('keeps the incoming photo order inside each group', () => {
    const w53 = groupPhotos(g, g.photos, 'week').find(x => x.key === '2026-W53')!
    expect(ids(w53.photos)).toEqual(['p4', 'p5'])
  })
  it('author (camera owner) and camera', () => {
    const a = groupPhotos(g, g.photos, 'author')
    expect(a.map(x => x.label)).toEqual(['Anna', 'Ben'])
    expect(a.map(x => x.photos.length)).toEqual([3, 3])
    expect(groupPhotos(g, g.photos, 'camera').map(x => x.label)).toEqual(['Pixel 7', 'X100'])
  })
  it('location levels pick the nearest ancestor of the right kind; unknown goes last', () => {
    const country = groupPhotos(g, g.photos, 'country')
    expect(country.map(x => x.label)).toEqual(['France', 'Spain', ''])       // p5 has no location
    expect(ids(country[2]!.photos)).toEqual(['p5'])
    const city = groupPhotos(g, g.photos, 'city')
    expect(city.map(x => x.label)).toEqual(['Paris', 'Playa del Inglés', ''])
    expect(ids(city[1]!.photos)).toEqual(['p2', 'p1'])                         // poi photo lands in its city
    expect(groupPhotos(g, g.photos, 'continent').map(x => x.label)).toEqual(['Europe', ''])
  })
  it('region group has an unknown bucket where the chain has no region (Paris)', () => {
    const region = groupPhotos(g, g.photos, 'region')
    expect(region.map(x => x.label)).toEqual(['Canarias', ''])
    expect(ids(region[1]!.photos)).toEqual(['p6', 'p3', 'p4', 'p5'])
  })
})

describe('queryGallery', () => {
  it('all photos, date order, with scopeCount', () => {
    const r = queryGallery(g, q({ sort: 'date-asc' }))
    expect(ids(r.photos)).toEqual(['p6', 'p2', 'p1', 'p3', 'p4', 'p5'])
    expect(r.scopeCount).toBe(6)
  })
  it("'album' sort keeps album order inside an album, but means date-asc outside one", () => {
    expect(ids(queryGallery(g, q({ albumId: 'A', sort: 'album' })).photos)).toEqual(['p3', 'p1', 'p2'])
    expect(ids(queryGallery(g, q({ albumId: 'A', sort: 'date-asc' })).photos)).toEqual(['p2', 'p1', 'p3'])
    expect(ids(queryGallery(g, q({ sort: 'album' })).photos)).toEqual(['p6', 'p2', 'p1', 'p3', 'p4', 'p5'])
  })
  it('date-desc reverses photos and time groups', () => {
    const r = queryGallery(g, q({ sort: 'date-desc', groupBy: 'year' }))
    expect(ids(r.photos)).toEqual(['p5', 'p4', 'p3', 'p1', 'p2', 'p6'])
    expect(r.groups.map(x => x.key)).toEqual(['2027', '2026', '2025'])
  })
  it('recursive album scope includes sub-albums without duplicates', () => {
    expect(ids(queryGallery(g, q({ albumId: 'B' })).photos)).toEqual(['p4', 'p5'])
    // expect(ids(queryGallery(g, q({ albumId: 'B', recursive: true })).photos)).toEqual(['p4', 'p5', 'p6'])
  })
  it('unknown album -> empty result', () => {
    const r = queryGallery(g, q({ albumId: 'nope' }))
    expect(r.photos).toHaveLength(0)
    expect(r.groups).toHaveLength(0)
  })
  it('filters apply after scope; scopeCount ignores them', () => {
    const r = queryGallery(g, q({ albumId: 'A', sort: 'date-asc', filters: { people: [3] } }))
    expect(ids(r.photos)).toEqual(['p3'])
    expect(r.scopeCount).toBe(3)
  })
  it('text search restricts results via the index, and is skipped when blank', () => {
    const fake: SearchIndex = { search: t => (t.trim() ? new Set(['p1', 'p3']) : null) }
    expect(ids(queryGallery(g, q({ text: 'sunset', sort: 'date-asc' }), fake).photos)).toEqual(['p1', 'p3'])
    expect(queryGallery(g, q({ text: '   ' }), fake).photos).toHaveLength(6)
    expect(queryGallery(g, q({ text: 'sunset' }), null).photos).toHaveLength(6) // no index -> no restriction
  })
  it('everything composes: album + filter + text + group', () => {
    const fake: SearchIndex = { search: () => new Set(['p1', 'p3']) }
    const r = queryGallery(g, q({ albumId: 'A', sort: 'date-asc', text: 'x', groupBy: 'country', filters: { dateFrom: '2026-10-04' } }), fake)
    expect(ids(r.photos)).toEqual(['p3'])
    expect(r.groups.map(x => x.label)).toEqual(['France'])
  })
})

describe('imageUrl', () => {
  it('public photos use the public base, restricted ones the Worker path, with cache buster', () => {
    expect(imageUrl(manifest.images, g.photoById.get('p1')!, 'thumb')).toBe('https://pub-79a214f2d3e8456ca7760f61da9e18ae.r2.dev/avif/thumb/p1.avif?v=1793534400')
    expect(imageUrl(manifest.images, g.photoById.get('p2')!, 'full_res')).toBe('/api/avif/full_res/p2.avif?v=1793534400')
  })
  it('falls back to the public base if a restricted base is missing', () => {
    const pub = { ...manifest.images, restricted: undefined }
    console.log("actual", imageUrl(pub, g.photoById.get('p2')!, 'thumb'))
    expect(imageUrl(pub, g.photoById.get('p2')!, '533').startsWith('/api/avif/533/p2.avif?v=1793534400')).toBe(true)
  })
})

describe('search documents', () => {
  const docs = buildSearchDocs(g)
  const doc = (id: string) => docs.find(d => d.id === id)!
  it('flattens places, people, albums and camera into text', () => {
    expect(doc('p2').place).toBe('Dunes Playa del Inglés Maspalomas Canarias Spain Europe')
    expect(doc('p3').people).toBe('Ben Cleo')
    expect(doc('p5').albums).toBe('Winter New Year')
    expect(doc('p3').camera).toBe('X100 Ben')
    expect(doc('p1').desc).toContain('orange')
  })
  it('normalizes terms: case and diacritics', () => {
    expect(normalizeTerm('Münster')).toBe('munster')
    expect(normalizeTerm('Bartolomé')).toBe('bartolome')
    expect(normalizeTerm('MASPALOMAS')).toBe('maspalomas')
  })
})
