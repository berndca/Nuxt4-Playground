import { locationLabel, type Gallery, type PhotoRec } from './normalize'
import type { LocationKind } from '../types/manifest'

export const GROUP_BYS = [
  'none',
  'day', 'week', 'month', 'year',
  'author', 'camera',
  'continent', 'country', 'region', 'province', 'place',
] as const

export type GroupBy = (typeof GROUP_BYS)[number]

export interface Group {
  key: string    // stable id; time groups use the time key ('2026-10', '2026-W41', ...)
  label: string  // entity groups: display name. Time groups: same as key (format it in the UI)
  photos: PhotoRec[]
}

/** Key and label of the bucket for photos that have no value for the chosen grouping. Always last. */
export const UNKNOWN_KEY = ''

// Which location kinds satisfy each level, in order of preference.
const LEVEL_KINDS: Record<'continent' | 'country' | 'region' | 'province' | 'place', LocationKind[]> = {
  continent: ['continent'],
  country: ['country'],
  region: ['region'],
  province: ['province'],
  place: ['place'],
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

function bucketOf(g: Gallery, p: PhotoRec, by: Exclude<GroupBy, 'none'>): { key: string; label: string } {
  switch (by) {
    case 'day': case 'week': case 'month': case 'year':
      return { key: p[by], label: p[by] }
    case 'author': {
      if (p.owner === undefined) return { key: UNKNOWN_KEY, label: '' }
      return { key: String(p.owner), label: g.people.get(p.owner)?.name ?? '' }
    }
    case 'camera':
      return { key: String(p.cam), label: g.cameras.get(p.cam)?.model ?? '' }
    default: {
      const chain = p.locChain.map(id => g.locations.get(id)!)
      for (const kind of LEVEL_KINDS[by]) {
        const hit = chain.find(l => l.kind === kind)
        if (hit) return { key: String(hit.id), label: locationLabel(hit) }
      }
      return { key: UNKNOWN_KEY, label: '' }
    }
  }
}

/**
 * Splits photos into groups, keeping the incoming photo order inside every group.
 * Time groups are ordered by key (`order`), entity groups alphabetically; the unknown group is last.
 * `by: 'none'` yields a single group with key 'all'.
 */
export function groupPhotos(g: Gallery, photos: PhotoRec[], by: GroupBy, order: 'asc' | 'desc' = 'asc'): Group[] {
  if (photos.length === 0) return []
  if (by === 'none') return [{ key: 'all', label: '', photos }]

  const buckets = new Map<string, Group>()
  for (const p of photos) {
    const { key, label } = bucketOf(g, p, by)
    const bucket = buckets.get(key)
    if (bucket) bucket.photos.push(p)
    else buckets.set(key, { key, label, photos: [p] })
  }

  const unknown = buckets.get(UNKNOWN_KEY)
  buckets.delete(UNKNOWN_KEY)
  const groups = [...buckets.values()]

  const timeBased = by === 'day' || by === 'week' || by === 'month' || by === 'year'
  if (timeBased) {
    groups.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0) * (order === 'asc' ? 1 : -1))
  } else {
    groups.sort((a, b) => collator.compare(a.label, b.label))
  }
  if (unknown) groups.push(unknown)
  return groups
}
