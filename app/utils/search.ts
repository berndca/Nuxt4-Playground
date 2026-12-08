import MiniSearch from 'minisearch'
import type { Gallery } from './normalize'
import type { SearchIndex } from './query'
import { buildSearchDocs, normalizeTerm, type SearchDoc } from './searchDocs'

/**
 * Fuzzy full-text index over caption, AI tags/description, places, people, albums and camera.
 * The index is built lazily on the first non-empty query, so it costs nothing until the user searches.
 * All words of a query must match (AND); the last word also matches as a prefix.
 */
export function createSearchIndex(g: Gallery): SearchIndex {
  let mini: MiniSearch<SearchDoc> | null = null

  return {
    search(text: string): Set<string> | null {
      const q = text.trim()
      if (!q) return null

      if (!mini) {
        mini = new MiniSearch<SearchDoc>({
          fields: ['caption', 'place', 'people', 'albums', 'desc', 'camera'],
          idField: 'id',
          processTerm: normalizeTerm,
          searchOptions: {
            boost: { caption: 3, place: 2, people: 2, albums: 1.5, desc: 1, camera: 0.5 },
            prefix: true,
            fuzzy: 0.2,
            combineWith: 'AND',
          },
        })
        mini.addAll(buildSearchDocs(g))
      }
      return new Set(mini.search(q).map(r => String(r.id)))
    },
  }
}
