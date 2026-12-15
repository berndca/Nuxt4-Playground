<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import { formatCreated, formatGroupTitle } from '../utils/format'
import { imageUrl, previewVariant, tileVariant } from '../utils/images'
import { stepPhotoId } from '../utils/nav'
import { albumPath, locationLabel, type PhotoRec } from '../utils/normalize'
import { useGallery } from '../composables/useGallery'
import { useManifest } from '../composables/useManifest'
import { useUiStore } from '../stores/ui'
import { useUrlSync } from '../utils/useUrlSync'
import { buildAlbumCards, filterAlbumCards } from '../utils/albums'

// One page serves "/" and "/album/<id>". The store holds the view state and useUrlSync() mirrors it to the URL.
// A constant key keeps this component alive when only the path changes (no remount, scroll position survives).
definePageMeta({ key: 'gallery' })

const ui = useUiStore()
useUrlSync()

const { data: manifest, error, refresh } = useManifest()
const { gallery, result } = useGallery(manifest, () => ui.query)
const loading = computed(() => !manifest.value && !error.value)

// ---- labels and shared classes -------------------------------------------
// Repeated utility strings live here so the template stays readable. Extract components when this grows.
const BUTTON = 'rounded px-1.5 py-0.5 hover:bg-neutral-100 dark:hover:bg-neutral-800'
const TILE_MIN_PX = [80, 110, 150, 200, 260, 340] as const // minimum tile width per zoom step 1..6

// ---- header controls -------------------------------------------------------
const filtersOrSearchActive = computed(() => ui.hasActiveFilters || ui.text.trim() !== '')
const filterCount = computed(() => {
  const { dateFrom, dateTo, locations, people } = ui.filters
  return Number(!!(dateFrom || dateTo)) + Number(!!locations?.length) + Number(!!people?.length)
})
// const filtersDrawer = ref<HTMLDialogElement>()
const filtersOpen = ref(false)
const isWide = useMediaQuery('(min-width: 48rem)') // Tailwind md

const mobileDetailsOpen = ref(false)
const detailsOpen = computed(() => view.value !== 'carousel' && view.value !== 'albums' && (isWide.value ? ui.sidebarOpen : mobileDetailsOpen.value))
function toggleDetails() {
  if (isWide.value) ui.toggleSidebar()
  else mobileDetailsOpen.value = !mobileDetailsOpen.value
}

const view = computed(() => ui.view === 'carousel' || ui.view === 'masonry' || ui.view === 'albums' ? ui.view : 'grid')
const carouselPhotos = computed(() => result.value.groups.flatMap(group => group.photos))
const albumCards = computed(() => gallery.value ? buildAlbumCards(gallery.value) : [])
const visibleAlbums = computed(() => filterAlbumCards(albumCards.value, ui.text))

function openAlbum(id: string) {
  ui.setAlbum(id)
  ui.setText('')
  ui.setView('grid')
}

function showAllPhotos() {
  if (view.value === 'albums') {
    ui.setText('')
    ui.setView('grid')
  }
  ui.setAlbum(null)
}

function clearAll() {
  ui.clearFilters()
  ui.setText('')
}

// ---- album navigation --------------------------------------------------------
const crumbs = computed(() => (gallery.value && ui.albumId ? albumPath(gallery.value, ui.albumId) : []))
const albumMissing = computed(() => !!gallery.value && ui.albumId !== null && !gallery.value.albums.has(ui.albumId))

// ---- grid ---------------------------------------------------------------------
const tileWidth = computed(() => `${TILE_MIN_PX[ui.tileZoom - 1] ?? 150}px`)
const gridStyle = computed(() => view.value === 'masonry'
  ? { columnWidth: tileWidth.value }
  : { gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${tileWidth.value}), 1fr))` })

function thumb(p: PhotoRec): string {
  const images = gallery.value?.manifest.images
  return images ? imageUrl(images, p, tileVariant(images, ui.tileZoom)) : ''
}
/** Keeps the interesting part of the photo visible when a tile crops it. */
function focalPosition(p: PhotoRec): string {
  if (!p.focal) return '50% 50%'
  const [x, y] = p.focal
  const pctX = x <= 1 ? x * 100 : x
  const pctY = y <= 1 ? y * 100 : y
  return `${pctX}% ${pctY}%`
}


/** Left/right arrows move the selection. Only attached to the grid, so typing in inputs is unaffected. */
function onGridKey(e: KeyboardEvent) {
  if (view.value === 'carousel' || view.value === 'albums') return
  const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (delta === 0) return
  e.preventDefault()
  const id = stepPhotoId(result.value.photos, ui.photoId, delta, false)
  if (id) ui.selectPhoto(id)
}
watch(
  [() => ui.photoId, view],
  async ([id, mode]) => {
    if (!id || mode === 'carousel' || mode === 'albums') return
    await nextTick()
    document.getElementById(`tile-${id}`)?.scrollIntoView({ block: 'nearest' })
  },
)

// ---- details sidebar -----------------------------------------------------------
const selected = computed(() => result.value.photos.find(p => p.id === ui.photoId) ?? null)
</script>

<template>
  <div class="flex h-dvh flex-col bg-white text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
    <header class="sticky top-0 z-30 shrink-0 border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
      <GalleryNavbar
        :view="view"
        :filters-open="filtersOpen"
        :filter-count="filterCount"
        :details-open="detailsOpen"
        @toggle-filters="filtersOpen = !filtersOpen"
        @toggle-details="toggleDetails"
      />
      <div class="flex items-center gap-2 px-3 py-1.5">
        <nav class="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto text-sm whitespace-nowrap" aria-label="Album path">
          <button
            type="button"
            :class="[BUTTON, ui.albumId === null && view !== 'albums' ? 'font-semibold' : '']"
            :aria-current="ui.albumId === null && view !== 'albums' ? 'page' : undefined"
            @click="showAllPhotos"
          >
            All Photos
          </button>
          <template v-if="view === 'albums'">
            <span class="text-neutral-500" aria-hidden="true">›</span>
            <span class="font-semibold" aria-current="page">Albums</span>
          </template>
          <template v-for="a in view === 'albums' ? [] : crumbs" :key="a.id">
            <span class="text-neutral-500" aria-hidden="true">›</span>
            <button
              type="button"
              :class="[BUTTON, a.id === ui.albumId ? 'font-semibold' : '']"
              :aria-current="a.id === ui.albumId ? 'page' : undefined"
              @click="ui.setAlbum(a.id)"
            >
              {{ a.title }}
            </button>
          </template>
        </nav>
        <span class="shrink-0 text-xs whitespace-nowrap text-neutral-600 md:text-sm dark:text-neutral-300">
          {{ view === 'albums' ? `${visibleAlbums.length} of ${albumCards.length} albums` : `${result.photos.length} of ${result.scopeCount}` }}
        </span>
      </div>

      <GalleryFilterDrawer
        v-model:open="filtersOpen"
        :gallery="gallery"
        :is-wide="isWide"
        :disabled="view === 'albums'"
        :filtered-count="result.photos.length"
        :scope-count="result.scopeCount"
        :has-active-filters="filtersOrSearchActive"
        :has-search-text="ui.text.trim() !== ''"
        @clear-all="clearAll"
      />
    </header>

    <div v-if="loading" class="grid flex-1 place-items-center text-neutral-500">Loading…</div>

    <div v-else-if="error" class="grid flex-1 place-items-center p-6 text-center">
      <div>
        <p class="mb-3">The gallery could not be loaded.</p>
        <button type="button" :class="[BUTTON, 'border border-neutral-300 dark:border-neutral-700']" @click="refresh()">Try again</button>
      </div>
    </div>

    <main v-else-if="gallery" class="flex min-h-0 flex-1">
      <section v-if="view === 'albums'" class="min-w-0 flex-1 overflow-y-auto p-3" aria-label="Albums">
        <div v-if="visibleAlbums.length === 0" class="grid place-items-center py-16 text-center text-neutral-500">
          <div>
            <p class="mb-3">{{ ui.text.trim() ? 'No albums match your search.' : 'No albums available.' }}</p>
            <button v-if="ui.text.trim()" type="button" :class="[BUTTON, 'underline']" @click="ui.setText('')">Clear search</button>
          </div>
        </div>
        <div v-else class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-4">
          <button
            v-for="card in visibleAlbums"
            :key="card.album.id"
            type="button"
            class="flex min-w-0 flex-col overflow-hidden rounded-lg border border-neutral-200 text-left hover:border-neutral-400 focus-visible:outline-2 focus-visible:outline-primary dark:border-neutral-700 dark:hover:border-neutral-500"
            @click="openAlbum(card.album.id)"
          >
            <img v-if="card.cover" :src="thumb(card.cover)" alt="" class="aspect-square w-full bg-neutral-200 object-cover dark:bg-neutral-800" loading="lazy" decoding="async" />
            <div v-else class="grid aspect-square w-full place-items-center bg-neutral-100 text-sm text-neutral-500 dark:bg-neutral-800">No cover</div>
            <div class="space-y-2 p-3">
              <h2 class="wrap-break-word">{{ card.album.title }}</h2>
              <p class="text-sm text-neutral-600 dark:text-neutral-300">{{ card.album.photos.length }} {{ card.album.photos.length === 1 ? 'photo' : 'photos' }}</p>
              <p v-if="card.album.description" class="line-clamp-2 text-sm text-neutral-600 dark:text-neutral-300">{{ card.album.description }}</p>
              <div v-if="card.tags.length" class="flex flex-wrap gap-1">
                <span v-for="tag in card.tags" :key="tag.pk" class="rounded-full bg-neutral-100 px-2 py-0.5 text-xs dark:bg-neutral-800">{{ tag.name }}</span>
              </div>
            </div>
          </button>
        </div>
      </section>
      <template v-else>
      <section v-show="isWide || !detailsOpen" class="min-w-0 flex-1 overflow-y-auto p-3 outline-none" :tabindex="view === 'carousel' ? undefined : 0" aria-label="Photos" @keydown="onGridKey">
        <div v-if="albumMissing" class="grid h-full place-items-center text-center">
          <div>
            <p class="mb-3">This album does not exist, or you do not have access to it.</p>
            <button type="button" :class="[BUTTON, 'border border-neutral-300 dark:border-neutral-700']" @click="ui.setAlbum(null)">
              Show all photos
            </button>
          </div>
        </div>

        <template v-else>
          <GalleryCarousel
            v-if="view === 'carousel' && carouselPhotos.length"
            :photos="carouselPhotos"
            :images="gallery.manifest.images"
          />

          <div v-if="result.photos.length === 0" class="grid place-items-center py-16 text-center text-neutral-500">
            <div>
              <p class="mb-3">No photos here{{ filtersOrSearchActive ? ' match your search or filters' : '' }}.</p>
              <button v-if="filtersOrSearchActive" type="button" :class="[BUTTON, 'underline']" @click="clearAll">Clear filters</button>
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
        </template>
      </section>

<GalleryPhotoDetailsSidebar
  v-if="detailsOpen"
  :gallery="gallery"
  :photo="selected"
  @select-album="ui.setAlbum"
/>


      </template>
    </main>
  </div>
</template>
