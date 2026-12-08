/**
 * Selection helpers for carousel, film strip and grid keyboard navigation.
 * They take the *current result list*, so a selection that was filtered away degrades gracefully.
 */

/** The selected id if it is in the list, otherwise the first photo, otherwise null. */
export function resolveSelected(photos: readonly { id: string }[], id: string | null): string | null {
  if (photos.length === 0) return null
  return id !== null && photos.some(p => p.id === id) ? id : photos[0]!.id
}

/** Id `delta` steps from `id`. With `wrap` the ends connect (carousel); without it they clamp (film strip). */
export function stepPhotoId(
  photos: readonly { id: string }[],
  id: string | null,
  delta: number,
  wrap = true,
): string | null {
  const len = photos.length
  if (len === 0) return null
  const i = id === null ? -1 : photos.findIndex(p => p.id === id)
  if (i === -1) return photos[delta >= 0 ? 0 : len - 1]!.id // nothing selected: enter at the matching end
  const n = i + delta
  return photos[wrap ? ((n % len) + len) % len : Math.min(Math.max(n, 0), len - 1)]!.id
}
