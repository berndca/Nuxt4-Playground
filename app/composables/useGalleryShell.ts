import { inject, provide, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import type { AlbumCard } from '../utils/albums'
import type { Gallery } from '../utils/normalize'
import type { GalleryResult } from '../utils/query'

export interface GalleryShellContext {
  gallery: ComputedRef<Gallery | null>
  result: ComputedRef<GalleryResult>
  visibleAlbums: ComputedRef<AlbumCard[]>
  albumCards: ComputedRef<AlbumCard[]>
  isWide: Ref<boolean>
  detailsOpen: ComputedRef<boolean>
  filtersOrSearchActive: ComputedRef<boolean>
  clearAll: () => void
}

const GALLERY_SHELL_KEY: InjectionKey<GalleryShellContext> = Symbol('galleryShell')

export function provideGalleryShell(ctx: GalleryShellContext) {
  provide(GALLERY_SHELL_KEY, ctx)
}

export function useGalleryShell(): GalleryShellContext {
  const ctx = inject(GALLERY_SHELL_KEY)
  if (!ctx) {
    throw new Error('useGalleryShell() must be used inside a page wrapped by the default layout.')
  }
  return ctx
}
