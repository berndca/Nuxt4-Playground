import { albumPhotoIds, type Gallery, type PhotoRec } from './normalize'
import { applyFilters, type Filters } from './filter'
import { groupPhotos, type Group, type GroupBy } from './group'

/** Anything with a `search` method that returns matching photo ids, or null for "no text query". */
export interface SearchIndex {
  search(text: string): Set<string> | null
}

export const SORT_MODES = ['album', 'date-asc', 'date-desc'] as const
export type SortMode = (typeof SORT_MODES)[number]

export interface GalleryQuery {
  albumId: string | null // null = all photos in the manifest
  recursive: boolean     // include sub-albums when albumId is set
  filters: Filters
  text: string           // fuzzy full-text query; empty = off
  groupBy: GroupBy
  sort: SortMode         // 'album' = the album's own order (falls back to date-asc outside an album)
}

export interface GalleryResult {
  photos: PhotoRec[]  // final, filtered and sorted
  groups: Group[]     // the same photos, grouped; every display mode renders this
  scopeCount: number  // photos in scope before filters/search, for "12 of 340"
}

export function defaultQuery(): GalleryQuery {
  return { albumId: null, recursive: false, filters: {}, text: '', groupBy: 'none', sort: 'album' }
}

export const EMPTY_RESULT: GalleryResult = { photos: [], groups: [], scopeCount: 0 }

const byDate = (a: PhotoRec, b: PhotoRec) => a.ts - b.ts || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

export function queryGallery(g: Gallery, q: GalleryQuery, index: SearchIndex | null = null): GalleryResult {
  // 1. scope
  let scope: PhotoRec[]
  let albumOrdered = false
  if (q.albumId === null) {
    scope = g.photos
  } else {
    scope = albumPhotoIds(g, q.albumId, q.recursive)
      .map(id => g.photoById.get(id))
      .filter((p): p is PhotoRec => p !== undefined)
    albumOrdered = true
  }
  const scopeCount = scope.length

  // 2. sort (g.photos is already date-ascending, so skip the work for the common case)
  if (!(q.sort === 'album' && albumOrdered)) {
    const asc = scope === g.photos ? scope : [...scope].sort(byDate)
    scope = q.sort === 'date-desc' ? [...asc].reverse() : asc
  }

  // 3. filters, then text search
  let photos = applyFilters(scope, q.filters)
  if (q.text.trim() && index) {
    const hits = index.search(q.text)
    if (hits) photos = photos.filter(p => hits.has(p.id))
  }

  // 4. groups
  const groups = groupPhotos(g, photos, q.groupBy, q.sort === 'date-desc' ? 'desc' : 'asc')
  return { photos, groups, scopeCount }
}
