import { locationLabel, type Gallery } from './normalize'

/** Options for the filter controls, derived from the manifest. */

export interface LocationOption {
  id: number
  label: string
  depth: number // 0 = root; use for indentation
  count: number // photos in this location including everything inside it
}

export interface PersonOption {
  id: number
  name: string
  count: number
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

/** The location tree flattened depth-first, siblings alphabetical. */
export function locationOptions(g: Gallery): LocationOption[] {
  const out: LocationOption[] = []
  const seen = new Set<number>()
  const walk = (parent: number | null, depth: number) => {
    const children = (g.locationChildren.get(parent) ?? [])
      .filter(id => !seen.has(id))
      .map(id => g.locations.get(id)!)
      .sort((a, b) => collator.compare(locationLabel(a), locationLabel(b)))
    for (const l of children) {
      if (seen.has(l.id)) continue
      seen.add(l.id)
      out.push({ id: l.id, label: locationLabel(l), depth, count: g.locationPhotoCount.get(l.id) ?? 0 })
      walk(l.id, depth + 1)
    }
  }
  walk(null, 0)
  return out
}

/** People who appear IN photos (not merely camera owners), alphabetical, with photo counts. */
export function personOptions(g: Gallery): PersonOption[] {
  const counts = new Map<number, number>()
  for (const p of g.photos) for (const id of p.people ?? []) counts.set(id, (counts.get(id) ?? 0) + 1)
  return [...counts]
    .flatMap(([id, count]) => {
      const person = g.people.get(id)
      return person ? [{ id, name: person.name, count }] : []
    })
    .sort((a, b) => collator.compare(a.name, b.name))
}

/** First and last day with a photo ('YYYY-MM-DD'), or null for an empty gallery. */
export function dateRange(g: Gallery): { min: string; max: string } | null {
  const days = g.photos.map(p => p.day).filter(Boolean) // g.photos is date-sorted
  return days.length ? { min: days[0]!, max: days[days.length - 1]! } : null
}
