import type { Filters } from './filter'
import { GROUP_BYS, type GroupBy } from './group'
import { SORT_MODES, type SortMode } from './query'

/**
 * Everything that makes a gallery view linkable, and its mapping to query parameters:
 *
 *   /                                   all photos
 *   /album/<id>?view=carousel&photo=<id>&group=month&sort=date-desc&q=beach
 *               &sub=1&from=2026-10-01&to=2026-10-31&loc=2,6&ppl=2,3&pm=any
 *
 * Values equal to their default are left out, so a plain gallery has a clean URL.
 * Parsing never throws: anything unknown or malformed falls back to the default.
 */

export const VIEW_MODES = ['carousel', 'grid', 'filmstrip', 'timeline', 'masonry'] as const
export type ViewMode = (typeof VIEW_MODES)[number]

export interface ShareableState {
  recursive: boolean // include sub-albums (only meaningful with an album)
  text: string
  filters: Filters
  groupBy: GroupBy
  sort: SortMode
  view: ViewMode
  photoId: string | null // selected photo / carousel position
}

export function defaultState(): ShareableState {
  return { recursive: false, text: '', filters: {}, groupBy: 'none', sort: 'album', view: 'grid', photoId: null }
}

/** Shape of vue-router's route.query. */
export type RawQuery = Record<string, string | null | undefined | (string | null)[]>

const ID = /^[A-Za-z0-9_-]{1,64}$/ // unique_name alphabet (token_urlsafe)
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/
const MAX_TEXT = 200
const MAX_IDS = 50

const first = (v: RawQuery[string]): string | undefined => (Array.isArray(v) ? (v[0] ?? undefined) : (v ?? undefined))

function parseEnum<T extends string>(v: string | undefined, allowed: readonly T[], fallback: T): T {
  return allowed.find(a => a === v) ?? fallback
}

function parseIds(v: string | undefined): number[] | undefined {
  if (!v) return undefined
  const ids = [...new Set(v.split(',').filter(s => /^\d{1,12}$/.test(s)).map(Number))].slice(0, MAX_IDS)
  return ids.length ? ids : undefined
}

function parseDay(v: string | undefined): string | undefined {
  const m = v ? DAY.exec(v) : null
  if (!m) return undefined
  const [y, mo, d] = [+m[1]!, +m[2]!, +m[3]!]
  const t = new Date(Date.UTC(y, mo - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 ? v : undefined
}

function parseId(v: string | undefined): string | null {
  return v && ID.test(v) ? v : null
}

export function locationToState(query: RawQuery): ShareableState {
  const s = defaultState()
  s.view = parseEnum(first(query.view), VIEW_MODES, s.view)
  s.groupBy = parseEnum(first(query.group), GROUP_BYS, s.groupBy)
  s.sort = parseEnum(first(query.sort), SORT_MODES, s.sort)
  s.text = (first(query.q) ?? '').slice(0, MAX_TEXT)
  s.recursive = first(query.sub) === '1'
  s.photoId = parseId(first(query.photo))

  const from = parseDay(first(query.from))
  const to = parseDay(first(query.to))
  const locations = parseIds(first(query.loc))
  const people = parseIds(first(query.ppl))
  if (from) s.filters.dateFrom = from
  if (to) s.filters.dateTo = to
  if (locations) s.filters.locations = locations
  if (people) {
    s.filters.people = people
    if (first(query.pm) === 'any') s.filters.peopleMode = 'any'
  }
  return s
}

export function stateToLocation(s: ShareableState): Record<string, string> {
  const query: Record<string, string> = {}
  if (s.view !== 'grid') query.view = s.view
  if (s.groupBy !== 'none') query.group = s.groupBy
  if (s.sort !== 'album') query.sort = s.sort
  if (s.text) query.q = s.text.slice(0, MAX_TEXT)
  if (s.recursive) query.sub = '1'
  const f = s.filters
  if (f.dateFrom) query.from = f.dateFrom
  if (f.dateTo) query.to = f.dateTo
  if (f.locations?.length) query.loc = f.locations.join(',')
  if (f.people?.length) {
    query.ppl = f.people.join(',')
    if (f.peopleMode === 'any') query.pm = 'any'
  }
  if (s.photoId) query.photo = s.photoId
  return query
}

/** Canonical string for a query object: sorted keys, encoded values. */
export function locationKey(query: Record<string, string>): string {
  return Object.keys(query)
    .sort()
    .map(k => `${encodeURIComponent(k)}=${encodeURIComponent(query[k]!)}`)
    .join('&')
}

/** Key of a state. Equal keys mean "the same view", which is what the store<->URL loop guard compares. */
export function stateKey(s: ShareableState): string {
  return locationKey(stateToLocation(s))
}
