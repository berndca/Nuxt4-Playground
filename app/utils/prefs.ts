/** Per-browser preferences. Persisted in localStorage, deliberately NOT part of shared links. */

export const META_FIELDS = ['caption', 'date', 'location', 'people', 'description', 'camera', 'rating'] as const
export type MetaField = (typeof META_FIELDS)[number]

export const TILE_ZOOM = { min: 1, max: 6 } as const        // 1 = smallest tiles
export const CAROUSEL_DELAY = { min: 0, max: 120 } as const // seconds; 0 = manual advance

export interface Prefs {
  tileZoom: number
  carouselDelay: number
  sidebarOpen: boolean
  carouselMeta: MetaField[] // which meta data the slideshow shows
}

export const DEFAULT_PREFS: Prefs = {
  tileZoom: 3,
  carouselDelay: 5,
  sidebarOpen: true,
  carouselMeta: ['caption', 'date', 'location'],
}

const clampInt = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback

/** Accepts anything (e.g. whatever is in localStorage) and returns a valid Prefs. Never throws. */
export function sanitizePrefs(raw: unknown): Prefs {
  const r = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  const meta = Array.isArray(r.carouselMeta)
    ? META_FIELDS.filter(f => (r.carouselMeta as unknown[]).includes(f)) // canonical order, no duplicates
    : [...DEFAULT_PREFS.carouselMeta]
  return {
    tileZoom: clampInt(r.tileZoom, TILE_ZOOM.min, TILE_ZOOM.max, DEFAULT_PREFS.tileZoom),
    carouselDelay: clampInt(r.carouselDelay, CAROUSEL_DELAY.min, CAROUSEL_DELAY.max, DEFAULT_PREFS.carouselDelay),
    sidebarOpen: typeof r.sidebarOpen === 'boolean' ? r.sidebarOpen : DEFAULT_PREFS.sidebarOpen,
    carouselMeta: meta,
  }
}
