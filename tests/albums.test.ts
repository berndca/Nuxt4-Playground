import { describe, expect, it } from 'vitest'
import type { Manifest } from '../app/types/manifest'
import { buildAlbumCards, filterAlbumCards } from '../app/utils/albums'
import { buildGallery } from '../app/utils/normalize'
import { defaultState, locationToState, stateToLocation } from '../app/utils/urlState'

const manifest: Manifest = {
  schema: 1, generated: '2026-12-01T00:00:00Z', scope: 'public',
  images: { public: 'https://example.test', variants: ['533'], ext: 'avif' },
  people: [], cameras: [], locations: [],
  tags: [
    { pk: 1, name: 'Beach', slug: 'beach', category: 'location' },
    { pk: 2, name: 'Familie', slug: 'familie', category: 'general' },
  ],
  albums: [
    { id: 'summer', title: 'Sommer in España', description: 'Sunset and sand', vis: 'public', cover: 'cover', photos: ['first', 'cover'], tags: [1, 99] },
    { id: 'winter', title: 'Winter', description: 'Snowy mountains', vis: 'public', cover: 'missing', photos: ['missing', 'first'], tags: [2] },
    { id: 'empty', title: 'Empty', vis: 'public', photos: [] },
  ],
  photos: ['first', 'cover'].map(id => ({ id, w: 1, h: 1, created: '2026-12-01T00:00:00', cam: 1, rating: 1, vis: 'public', rev: 1 })),
}
const cards = buildAlbumCards(buildGallery(manifest))
const ids = (text: string) => filterAlbumCards(cards, text).map(card => card.album.id)

describe('album cards', () => {
  it('resolves covers and tags, falling back to an available photo or no cover', () => {
    expect(cards.map(card => card.cover?.id ?? null)).toEqual(['cover', 'first', null])
    expect(cards.map(card => card.tags.map(tag => tag.name))).toEqual([['Beach'], ['Familie'], []])
  })

  it('searches title, description and tags without case or accent sensitivity', () => {
    expect(ids('ESPANA')).toEqual(['summer'])
    expect(ids('sunset')).toEqual(['summer'])
    expect(ids('beach')).toEqual(['summer'])
    expect(ids('familie')).toEqual(['winter'])
    expect(ids('summer')).toEqual([])
  })

  it('matches all terms across fields and shows all albums for blank text', () => {
    expect(ids('españa beach')).toEqual(['summer'])
    expect(ids('winter beach')).toEqual([])
    expect(ids('  ')).toEqual(['summer', 'winter', 'empty'])
  })

  it('round trips the album view and search in a shareable URL', () => {
    const state = { ...defaultState(), view: 'albums' as const, text: 'beach' }
    const location = stateToLocation(state)
    expect(location).toEqual({ path: '/', query: { view: 'albums', q: 'beach' } })
    expect(locationToState(location.path, location.query)).toEqual(state)
  })
})
