import type { Album, Camera, Location, Manifest, Person, Photo } from '../types/manifest'

/** A manifest photo plus fields derived once at load time. */
export interface PhotoRec extends Photo {
  ts: number        // created as a sortable number (naive time treated as UTC; never shown)
  day: string       // 'YYYY-MM-DD'   ('' if created could not be parsed)
  week: string      // ISO week 'YYYY-Www'
  month: string     // 'YYYY-MM'
  year: string      // 'YYYY'
  locChain: number[] // [own location, parent, ..., root]; [] if none
  owner?: number    // person id of the camera owner
}

export interface Gallery {
  manifest: Manifest
  photos: PhotoRec[]                              // sorted by created asc
  photoById: Map<string, PhotoRec>
  albums: Map<string, Album>
  albumChildren: Map<string | null, string[]>     // null key = top-level albums, manifest order
  albumsOfPhoto: Map<string, string[]>
  people: Map<number, Person>
  cameras: Map<number, Camera>
  locations: Map<number, Location>
  locationChildren: Map<number | null, number[]>  // null key = roots
  locationPhotoCount: Map<number, number>         // photos in the location's whole subtree
}

const CREATED = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})/

/** ISO-8601 week key such as '2026-W41'. The year is the ISO week-year (may differ from the calendar year). */
export function isoWeekKey(y: number, m: number, d: number): string {
  const date = new Date(Date.UTC(y, m - 1, d))
  const dow = date.getUTCDay() || 7                // Mon=1 .. Sun=7
  date.setUTCDate(date.getUTCDate() + 4 - dow)     // move to the Thursday of this week
  const weekYear = date.getUTCFullYear()
  const week = Math.ceil(((date.getTime() - Date.UTC(weekYear, 0, 1)) / 86_400_000 + 1) / 7)
  return `${weekYear}-W${String(week).padStart(2, '0')}`
}

/** Derives the time fields by slicing the string. Never goes through the Date timezone machinery. */
export function parseCreated(created: string) {
  const m = CREATED.exec(created)
  if (!m) return { ts: 0, day: '', week: '', month: '', year: '' }
  const [, ys, mos, ds, hs, mis, ss] = m
  const y = +ys!, mo = +mos!, d = +ds!
  return {
    ts: Date.UTC(y, mo - 1, d, +hs!, +mis!, +ss!),
    day: `${ys}-${mos}-${ds}`,
    week: isoWeekKey(y, mo, d),
    month: `${ys}-${mos}`,
    year: ys!,
  }
}

export function locationLabel(l: Location): string {
  return l.familiar ?? l.name
}

export function buildGallery(manifest: Manifest): Gallery {
  const people = new Map(manifest.people.map(p => [p.id, p]))
  const cameras = new Map(manifest.cameras.map(c => [c.id, c]))
  const locations = new Map(manifest.locations.map(l => [l.id, l]))
  const albums = new Map(manifest.albums.map(a => [a.id, a]))

  const chainCache = new Map<number, number[]>()
  const chainOf = (id: number | undefined): number[] => {
    if (id === undefined || !locations.has(id)) return []
    const hit = chainCache.get(id)
    if (hit) return hit
    const chain: number[] = []
    const seen = new Set<number>()
    let cur: number | undefined = id
    while (cur !== undefined && locations.has(cur) && !seen.has(cur)) {
      seen.add(cur)
      chain.push(cur)
      cur = locations.get(cur)!.parent
    }
    chainCache.set(id, chain)
    return chain
  }

  // The exporter already sorts by created; sorting again makes this robust and costs ~nothing.
  const photos: PhotoRec[] = manifest.photos
    .map(p => ({ ...p, ...parseCreated(p.created), locChain: chainOf(p.loc), owner: cameras.get(p.cam)?.owner }))
    .sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

  const locationPhotoCount = new Map<number, number>()
  for (const p of photos) {
    for (const id of p.locChain) locationPhotoCount.set(id, (locationPhotoCount.get(id) ?? 0) + 1)
  }

  const locationChildren = new Map<number | null, number[]>()
  for (const l of manifest.locations) {
    const key = l.parent !== undefined && locations.has(l.parent) ? l.parent : null
    ;(locationChildren.get(key) ?? locationChildren.set(key, []).get(key)!).push(l.id)
  }

  const albumChildren = new Map<string | null, string[]>()
  const albumsOfPhoto = new Map<string, string[]>()
  for (const a of manifest.albums) {
    const key = a.parent !== null && albums.has(a.parent) ? a.parent : null
    ;(albumChildren.get(key) ?? albumChildren.set(key, []).get(key)!).push(a.id)
    for (const pid of a.photos) {
      ;(albumsOfPhoto.get(pid) ?? albumsOfPhoto.set(pid, []).get(pid)!).push(a.id)
    }
  }

  return {
    manifest, photos, photoById: new Map(photos.map(p => [p.id, p])),
    albums, albumChildren, albumsOfPhoto, people, cameras, locations, locationChildren, locationPhotoCount,
  }
}

/** Breadcrumb: [root album, ..., album]. Empty if the id is unknown. */
export function albumPath(g: Gallery, id: string): Album[] {
  const path: Album[] = []
  const seen = new Set<string>()
  let cur: string | null = id
  while (cur !== null && g.albums.has(cur) && !seen.has(cur)) {
    seen.add(cur)
    const a: Album = g.albums.get(cur)!
    path.unshift(a)
    cur = a.parent
  }
  return path
}

/** Photo ids of an album in album order; with `recursive`, sub-albums follow depth-first. Deduplicated. */
export function albumPhotoIds(g: Gallery, albumId: string, recursive: boolean): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  const visited = new Set<string>()
  const walk = (id: string) => {
    const a = g.albums.get(id)
    if (!a || visited.has(id)) return
    visited.add(id)
    for (const pid of a.photos) if (!seen.has(pid)) { seen.add(pid); out.push(pid) }
    if (recursive) for (const child of g.albumChildren.get(id) ?? []) walk(child)
  }
  walk(albumId)
  return out
}
