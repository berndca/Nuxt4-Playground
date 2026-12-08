import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { Manifest } from '../types/manifest'
import { buildGallery } from '../utils/normalize'
import { createSearchIndex } from '../utils/search'
import { EMPTY_RESULT, queryGallery, type GalleryQuery } from '../utils/query'

/**
 * Glue between Vue and the pure data layer.
 * `gallery` is rebuilt only when the manifest changes; `result` re-runs when the query changes.
 * Computed values are not deep-proxied, so the large photo arrays stay cheap.
 */
export function useGallery(
  manifest: MaybeRefOrGetter<Manifest | null | undefined>,
  query: MaybeRefOrGetter<GalleryQuery>,
) {
  const gallery = computed(() => {
    const m = toValue(manifest)
    return m ? buildGallery(m) : null
  })
  const searchIndex = computed(() => (gallery.value ? createSearchIndex(gallery.value) : null))
  const result = computed(() => {
    const g = gallery.value
    return g ? queryGallery(g, toValue(query), searchIndex.value) : EMPTY_RESULT
  })
  return { gallery, result }
}
