<script setup lang="ts">
import { computed, nextTick, watch } from 'vue'
import { formatGroupTitle } from '../../utils/format'
import { imageUrl, tileVariant } from '../../utils/images'
import { stepPhotoId } from '../../utils/nav'
import type { Group } from '../../utils/group'
import type { Gallery, PhotoRec } from '../../utils/normalize'
import { useUiStore } from '../../stores/ui'

const props = defineProps<{
  gallery: Gallery
  result: {
    photos: PhotoRec[]
    groups: Group[]
    scopeCount: number
  }
  isWide: boolean
  detailsOpen: boolean
  filtersOrSearchActive: boolean
}>()

const emit = defineEmits<{
  clearAll: []
}>()

const ui = useUiStore()
const router = useRouter()

const TILE_MIN_PX = [80, 110, 150, 200, 260, 340] as const

const view = computed(() =>
  ui.view === 'carousel' || ui.view === 'masonry' ? ui.view : 'grid',
)
const carouselPhotos = computed(() => props.result.groups.flatMap(g => g.photos))

const tileWidth = computed(() => `${TILE_MIN_PX[ui.tileZoom - 1] ?? 150}px`)
const gridStyle = computed(() =>
  view.value === 'masonry'
    ? { columnWidth: tileWidth.value }
    : { gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${tileWidth.value}), 1fr))` },
)

function thumb(p: PhotoRec): string {
  const images = props.gallery.manifest.images
  return imageUrl(images, p, tileVariant(images, ui.tileZoom))
}

function focalPosition(p: PhotoRec): string {
  if (!p.focal) return '50% 50%'
  const [x, y] = p.focal
  const pctX = x <= 1 ? x * 100 : x
  const pctY = y <= 1 ? y * 100 : y
  return `${pctX}% ${pctY}%`
}

function onGridKey(e: KeyboardEvent) {
  if (view.value === 'carousel') return
  const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (delta === 0) return
  e.preventDefault()
  const id = stepPhotoId(props.result.photos, ui.photoId, delta, false)
  if (id) ui.selectPhoto(id)
}

watch(
  [() => ui.photoId, view],
  async ([id, mode]) => {
    if (!id || mode === 'carousel') return
    await nextTick()
    document.getElementById(`tile-${id}`)?.scrollIntoView({ block: 'nearest' })
  },
)

const selected = computed(() => props.result.photos.find(p => p.id === ui.photoId) ?? null)

function goToAlbum(id: string) {
  router.push(`/albums/${id}`)
}
</script>

<template>
  <div class="flex min-h-0 flex-1">
    <section
      v-show="isWide || !detailsOpen"
      class="min-w-0 flex-1 overflow-y-auto p-3 outline-none"
      :tabindex="view === 'carousel' ? undefined : 0"
      aria-label="Photos"
      @keydown="onGridKey"
    >
      <GalleryCarousel
        v-if="view === 'carousel' && carouselPhotos.length"
        :photos="carouselPhotos"
        :images="gallery.manifest.images"
      />

      <div v-if="result.photos.length === 0" class="grid place-items-center py-16 text-center text-neutral-500">
        <div>
          <p class="mb-3">No photos here{{ filtersOrSearchActive ? ' match your search or filters' : '' }}.</p>
          <button
            v-if="filtersOrSearchActive"
            type="button"
            class="rounded px-1.5 py-0.5 underline hover:bg-neutral-100 dark:hover:bg-neutral-800"
            @click="emit('clearAll')"
          >
            Clear filters
          </button>
        </div>
      </div>

      <div v-for="group in view === 'carousel' ? [] : result.groups" :key="group.key" class="mb-6">
        <h2
          v-if="ui.groupBy !== 'none'"
          class="sticky top-0 z-10 bg-white/90 py-1 text-sm font-semibold backdrop-blur dark:bg-neutral-950/90"
        >
          {{ formatGroupTitle(ui.groupBy, group) }}
          <span class="font-normal text-neutral-500">{{ group.photos.length }}</span>
        </h2>
        <div class="gap-1.5" :class="{ grid: view === 'grid' }" :style="gridStyle">
          <button
            v-for="p in group.photos"
            :id="`tile-${p.id}`"
            :key="p.id"
            type="button"
            :aria-pressed="p.id === ui.photoId"
            :aria-label="p.caption || 'Photo'"
            :class="[
              'overflow-hidden rounded bg-neutral-200 outline-offset-2 dark:bg-neutral-800',
              view === 'masonry' ? 'mb-1.5 block w-full break-inside-avoid' : 'aspect-square',
              p.id === ui.photoId ? 'ring-2 ring-blue-500' : '',
            ]"
            @click="ui.selectPhoto(p.id)"
          >
            <img
              :src="thumb(p)"
              :alt="p.caption ?? ''"
              :width="p.w"
              :height="p.h"
              loading="lazy"
              decoding="async"
              :class="view === 'masonry' ? 'block h-auto w-full' : 'size-full object-cover'"
              :style="view === 'grid' ? { objectPosition: focalPosition(p) } : undefined"
            />
          </button>
        </div>
      </div>
    </section>

    <GalleryPhotoDetailsSidebar
      v-if="detailsOpen"
      :gallery="gallery"
      :photo="selected"
      @select-album="goToAlbum"
    />
  </div>
</template>
