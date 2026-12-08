import type { ImageConfig, Photo } from '../types/manifest'

export function imageUrl(
  config: ImageConfig,
  photo: Pick<Photo, 'id' | 'vis' | 'rev' | 'sizes'>,
  size: number | string,
): string {
  const { publicCdnUrl } = useRuntimeConfig().public
  const cdnBase = String(publicCdnUrl || '').replace(/\/$/, '')
  const variant = availableVariant(config, photo, String(size))

  const base = photo.vis === 'restricted'
    ? '/api/avif'
    : `${cdnBase}`

  return `${base}/${variant}/${photo.id}.avif?v=${photo.rev}`
}


/** Variant for grid tiles: the smallest one, or the next size up when the tiles are large. */
export function tileVariant(images: Pick<ImageConfig, 'variants'>, zoom: number): string {
  const [small, medium] = images.variants
  return zoom >= 5 && medium ? medium : (small ?? 'thumb')
}

/** Variant for a single-photo preview (sidebar): the middle size if there is one. */
export function previewVariant(images: Pick<ImageConfig, 'variants'>): string {
  return images.variants[1] ?? images.variants[0] ?? 'thumb'
}

export function availableVariant(
  images: Pick<ImageConfig, 'variants'>,
  photo: Pick<Photo, 'sizes'>,
  variant: string,
): string {
  const wanted = images.variants.indexOf(variant)
  if (wanted < 0) return variant
  const last = Math.max((photo.sizes ?? images.variants.length) - 1, 0)
  return images.variants[Math.min(wanted, last)] ?? variant
}
