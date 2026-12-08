import type { PhotoRec } from './normalize'

export interface Filters {
  dateFrom?: string // 'YYYY-MM-DD', inclusive
  dateTo?: string   // 'YYYY-MM-DD', inclusive
  locations?: number[] // location ids; a photo matches if it is at, or inside, any of them
  people?: number[]    // person ids
  peopleMode?: 'all' | 'any' // default 'all': every selected person must be in the photo
}

export function isFilterActive(f: Filters): boolean {
  return !!(f.dateFrom || f.dateTo || f.locations?.length || f.people?.length)
}

/** Returns the input array itself when no filter is active. */
export function applyFilters(photos: PhotoRec[], f: Filters): PhotoRec[] {
  if (!isFilterActive(f)) return photos
  const { dateFrom, dateTo } = f
  const hasDate = !!(dateFrom || dateTo)
  const locs = f.locations?.length ? new Set(f.locations) : null
  const people = f.people?.length ? f.people : null
  const needAll = (f.peopleMode ?? 'all') === 'all'

  return photos.filter(p => {
    if (hasDate) {
      if (!p.day) return false // unparsable date can never match a date filter
      if (dateFrom && p.day < dateFrom) return false
      if (dateTo && p.day > dateTo) return false
    }
    if (locs && !p.locChain.some(id => locs.has(id))) return false
    if (people) {
      const inPhoto = p.people ?? []
      const ok = needAll ? people.every(id => inPhoto.includes(id)) : people.some(id => inPhoto.includes(id))
      if (!ok) return false
    }
    return true
  })
}

/**
 * Applies a patch to a filter set. A key set to undefined (or to an empty array/string) is removed,
 * so `mergeFilters(f, { dateFrom: undefined })` clears one filter.
 */
export function mergeFilters(base: Filters, patch: Filters): Filters {
  const merged: Record<string, unknown> = { ...base, ...patch }
  for (const key of Object.keys(merged)) {
    const v = merged[key]
    if (v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) delete merged[key]
  }
  return merged as Filters
}
