import { describe, it, expect } from 'vitest'
import {
  albumIdFromPath, defaultState, locationKey, locationToState, stateKey, stateToLocation,
  type ShareableState,
} from '../app/utils/urlState'
import { DEFAULT_PREFS, sanitizePrefs } from '../app/utils/prefs'
import { resolveSelected, stepPhotoId } from '../app/utils/nav'
import { mergeFilters } from '../app/utils/filter'

const full: ShareableState = {
  albumId: 'k3x9a1b2c4d', recursive: true, text: 'beach day',
  filters: { dateFrom: '2026-10-01', dateTo: '2026-10-31', locations: [2, 6], people: [2, 3], peopleMode: 'any' },
  groupBy: 'month', sort: 'date-desc', view: 'carousel', photoId: 'ab12cd34ef5',
}
const round = (s: ShareableState) => { const l = stateToLocation(s); return locationToState(l.path, l.query) }

describe('url state: serialize', () => {
  it('the default state is the bare root URL', () => {
    expect(stateToLocation(defaultState())).toEqual({ path: '/', query: {} })
  })
  it('leaves out every value that equals its default', () => {
    const l = stateToLocation({ ...defaultState(), view: 'grid', groupBy: 'none', sort: 'album' })
    expect(l.query).toEqual({})
  })
  it('writes a full state', () => {
    expect(stateToLocation(full)).toEqual({
      path: '/album/k3x9a1b2c4d',
      query: { view: 'carousel', group: 'month', sort: 'date-desc', q: 'beach day', sub: '1',
        from: '2026-10-01', to: '2026-10-31', loc: '2,6', ppl: '2,3', pm: 'any', photo: 'ab12cd34ef5' },
    })
  })
  it("'sub' needs an album and 'pm' needs people", () => {
    expect(stateToLocation({ ...defaultState(), recursive: true }).query).toEqual({})
    expect(stateToLocation({ ...defaultState(), filters: { peopleMode: 'any' } }).query).toEqual({})
  })
})

describe('url state: round trip', () => {
  it('a full state survives', () => expect(round(full)).toEqual(full))
  it('the default state survives', () => expect(round(defaultState())).toEqual(defaultState()))
  it('restores a shared masonry view with its selection and filters', () => {
    const state = { ...full, view: 'masonry' } as const
    expect(round(state)).toEqual(state)
  })
  it('search text with &, = and non-ASCII survives', () => {
    const s = { ...defaultState(), text: 'Müller & Söhne=1 #x' }
    expect(round(s).text).toBe('Müller & Söhne=1 #x')
  })
})

describe('url state: parsing hostile or stale URLs', () => {
  it('falls back to defaults and never throws', () => {
    const s = locationToState('/album/%E0%A4%A', {
      view: 'nope', group: 'x', sort: 'y', from: '2026-02-30', to: 'garbage',
      loc: '1,a,,2,2,-3', ppl: '', photo: '../../etc', q: 'x'.repeat(500), sub: '1', pm: 'any',
    })
    expect(s.albumId).toBe(null)
    expect([s.view, s.groupBy, s.sort]).toEqual(['grid', 'none', 'album'])
    expect(s.filters).toEqual({ locations: [1, 2] }) // junk dropped, duplicates removed
    expect(s.photoId).toBe(null)
    expect(s.text).toHaveLength(200)
    expect(s.recursive).toBe(false) // 'sub' without an album is ignored
  })
  it('validates calendar dates', () => {
    expect(locationToState('/', { from: '2024-02-29' }).filters.dateFrom).toBe('2024-02-29')
    expect(locationToState('/', { from: '2026-02-29' }).filters.dateFrom).toBe(undefined)
    expect(locationToState('/', { from: '2026-13-01' }).filters.dateFrom).toBe(undefined)
  })
  it('caps the number of ids', () => {
    const many = Array.from({ length: 80 }, (_, i) => i + 1).join(',')
    expect(locationToState('/', { loc: many }).filters.locations).toHaveLength(50)
  })
  it('accepts vue-router array values (first one wins)', () => {
    expect(locationToState('/', { view: ['carousel', 'grid'] }).view).toBe('carousel')
    expect(locationToState('/', { view: [null] }).view).toBe('grid')
  })
  it("'pm=any' is only read together with people", () => {
    expect(locationToState('/', { pm: 'any' }).filters).toEqual({})
    expect(locationToState('/', { ppl: '3', pm: 'any' }).filters).toEqual({ people: [3], peopleMode: 'any' })
  })
})

describe('albumIdFromPath', () => {
  it('extracts ids', () => {
    expect(albumIdFromPath('/album/abc_DEF-12')).toBe('abc_DEF-12')
    expect(albumIdFromPath('/album/abc/')).toBe('abc')
    expect(albumIdFromPath('/album/a/b/c')).toBe('c') // last segment wins
  })
  it('rejects everything else', () => {
    for (const p of ['/', '/album/', '/other/abc', '/album/has%20space', '/album/%E0%A4%A', `/album/${'x'.repeat(65)}`]) {
      expect(albumIdFromPath(p)).toBe(null)
    }
  })
})

describe('canonical keys (the loop guard)', () => {
  it('ignores parameter order and explicit defaults', () => {
    const a = locationKey({ path: '/', query: { group: 'month', sort: 'date-asc' } })
    const b = locationKey({ path: '/', query: { sort: 'date-asc', group: 'month' } })
    expect(a).toBe(b)
    expect(stateKey(locationToState('/', { view: 'grid', group: 'month' })))
      .toBe(stateKey(locationToState('/', { group: 'month' })))
  })
  it('ignores unknown parameters but notices real changes', () => {
    expect(stateKey(locationToState('/', { utm_source: 'x' }))).toBe(stateKey(defaultState()))
    expect(stateKey({ ...full, photoId: 'other' })).not.toBe(stateKey(full))
  })
})

describe('sanitizePrefs', () => {
  it('turns anything into valid defaults', () => {
    for (const bad of [undefined, null, 'x', 42, []]) expect(sanitizePrefs(bad)).toEqual(DEFAULT_PREFS)
    expect(sanitizePrefs(undefined).carouselMeta).not.toBe(DEFAULT_PREFS.carouselMeta) // fresh copy
  })
  it('clamps and rounds numbers', () => {
    expect(sanitizePrefs({ tileZoom: 99 }).tileZoom).toBe(6)
    expect(sanitizePrefs({ tileZoom: -5 }).tileZoom).toBe(1)
    expect(sanitizePrefs({ tileZoom: 2.6 }).tileZoom).toBe(3)
    expect(sanitizePrefs({ tileZoom: NaN }).tileZoom).toBe(DEFAULT_PREFS.tileZoom)
    expect(sanitizePrefs({ tileZoom: '4' }).tileZoom).toBe(DEFAULT_PREFS.tileZoom)
    expect(sanitizePrefs({ carouselDelay: 1000 }).carouselDelay).toBe(120)
    expect(sanitizePrefs({ carouselDelay: 2.4 }).carouselDelay).toBe(2)
  })
  it('delay 0 (manual advance) is a real value, not "missing"', () => {
    expect(sanitizePrefs({ carouselDelay: 0 }).carouselDelay).toBe(0)
  })
  it('keeps a false sidebar flag, defaults non-booleans', () => {
    expect(sanitizePrefs({ sidebarOpen: false }).sidebarOpen).toBe(false)
    expect(sanitizePrefs({ sidebarOpen: 'no' }).sidebarOpen).toBe(true)
  })
  it('meta fields: known only, deduplicated, canonical order; empty is allowed', () => {
    expect(sanitizePrefs({ carouselMeta: ['rating', 'caption', 'bogus', 'caption'] }).carouselMeta).toEqual(['caption', 'rating'])
    expect(sanitizePrefs({ carouselMeta: [] }).carouselMeta).toEqual([])
    expect(sanitizePrefs({ carouselMeta: 'caption' }).carouselMeta).toEqual(DEFAULT_PREFS.carouselMeta)
  })
})

describe('selection helpers', () => {
  const ps = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  it('resolveSelected', () => {
    expect(resolveSelected([], 'a')).toBe(null)
    expect(resolveSelected(ps, 'b')).toBe('b')
    expect(resolveSelected(ps, 'gone')).toBe('a') // filtered away -> first
    expect(resolveSelected(ps, null)).toBe('a')
  })
  it('stepPhotoId wraps (carousel)', () => {
    expect(stepPhotoId(ps, 'c', 1)).toBe('a')
    expect(stepPhotoId(ps, 'a', -1)).toBe('c')
    expect(stepPhotoId(ps, 'a', 7)).toBe('b') // 7 steps on 3 items
    expect(stepPhotoId(ps, 'a', -7)).toBe('c')
  })
  it('stepPhotoId clamps (film strip)', () => {
    expect(stepPhotoId(ps, 'c', 1, false)).toBe('c')
    expect(stepPhotoId(ps, 'a', -1, false)).toBe('a')
    expect(stepPhotoId(ps, 'a', 5, false)).toBe('c')
  })
  it('with nothing (or an unknown id) selected, it enters at the matching end', () => {
    expect(stepPhotoId(ps, null, 1)).toBe('a')
    expect(stepPhotoId(ps, null, -1)).toBe('c')
    expect(stepPhotoId(ps, 'gone', 1)).toBe('a')
    expect(stepPhotoId([], 'a', 1)).toBe(null)
  })
})

describe('mergeFilters', () => {
  it('adds, replaces and removes keys without mutating the input', () => {
    const base = { dateFrom: '2026-01-01', people: [1] }
    const out = mergeFilters(base, { dateTo: '2026-02-01', people: [1, 2] })
    expect(out).toEqual({ dateFrom: '2026-01-01', dateTo: '2026-02-01', people: [1, 2] })
    expect(base).toEqual({ dateFrom: '2026-01-01', people: [1] })
  })
  it('undefined, empty arrays and empty strings clear a filter', () => {
    const base = { dateFrom: '2026-01-01', locations: [2], people: [1] }
    expect(mergeFilters(base, { dateFrom: undefined, locations: [] })).toEqual({ people: [1] })
    expect(mergeFilters(base, { dateFrom: '' })).toEqual({ locations: [2], people: [1] })
  })
})
