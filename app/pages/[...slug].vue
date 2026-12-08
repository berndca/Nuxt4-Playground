<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import { dateRange, locationOptions, personOptions } from '../utils/facets'
import { formatCreated, formatGroupTitle } from '../utils/format'
import { imageUrl, previewVariant, tileVariant } from '../utils/images'
import { stepPhotoId } from '../utils/nav'
import { albumPath, locationLabel, type PhotoRec } from '../utils/normalize'
import type { ViewMode } from '../utils/urlState'
import { useGallery } from '../composables/useGallery'
import { useManifest } from '../composables/useManifest'
import { useUiStore } from '../stores/ui'
import { useUrlSync } from '../utils/useUrlSync'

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
const FIELD = 'rounded border border-neutral-300 bg-white px-2 py-1 dark:border-neutral-700 dark:bg-neutral-900'
const BUTTON = 'rounded px-1.5 py-0.5 hover:bg-neutral-100 dark:hover:bg-neutral-800'
const TILE_MIN_PX = [80, 110, 150, 200, 260, 340] as const // minimum tile width per zoom step 1..6

// ---- header controls -------------------------------------------------------
const locations = computed(() => (gallery.value ? locationOptions(gallery.value) : []))
const people = computed(() => (gallery.value ? personOptions(gallery.value) : []))
const range = computed(() => (gallery.value ? dateRange(gallery.value) : null))
const filtersOrSearchActive = computed(() => ui.hasActiveFilters || ui.text.trim() !== '')
const filterCount = computed(() => {
  const { dateFrom, dateTo, locations, people } = ui.filters
  return Number(!!(dateFrom || dateTo)) + Number(!!locations?.length) + Number(!!people?.length)
})
const filtersDrawer = ref<HTMLDialogElement>()
const filtersOpen = ref(false)
const isWide = useMediaQuery('(min-width: 48rem)') // Tailwind md

function openFilters() {
  const drawer = filtersDrawer.value
  if (!drawer || drawer.open || isWide.value) return
  drawer.showModal()
  filtersOpen.value = true
}
function closeFilters() {
  filtersDrawer.value?.close()
  filtersOpen.value = false
}
watch(isWide, wide => { if (wide && filtersDrawer.value?.open) closeFilters() })

const view = computed(() => ui.view === 'carousel' || ui.view === 'masonry' ? ui.view : 'grid')
const carouselPhotos = computed(() => result.value.groups.flatMap(group => group.photos))

const onSearch = (e: Event) => ui.setText((e.target as HTMLInputElement).value)
const onView = (e: Event) => ui.setView((e.target as HTMLSelectElement).value as ViewMode)
function clearAll() {
  ui.clearFilters()
  ui.setText('')
}

// ---- album navigation --------------------------------------------------------
const crumbs = computed(() => (gallery.value && ui.albumId ? albumPath(gallery.value, ui.albumId) : []))
const albumMissing = computed(() => !!gallery.value && ui.albumId !== null && !gallery.value.albums.has(ui.albumId))

/** Sub-albums of the current album, or the top-level albums at the root. */
const childAlbums = computed(() => {
  const g = gallery.value
  if (!g) return []
  return (g.albumChildren.get(ui.albumId) ?? []).flatMap(id => {
    const a = g.albums.get(id)
    if (!a) return []
    const cover = g.photoById.get(a.cover ?? a.photos[0] ?? '')
    const src = cover ? imageUrl(g.manifest.images, cover, tileVariant(g.manifest.images, 1)) : null
    return [{ id: a.id, title: a.title, count: a.photos.length, src }]
  })
})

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
  return p.focal ? `${p.focal[0] * 100}% ${p.focal[1] * 100}%` : '50% 50%'
}

/** Left/right arrows move the selection. Only attached to the grid, so typing in inputs is unaffected. */
function onGridKey(e: KeyboardEvent) {
  if (view.value === 'carousel') return
  const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (delta === 0) return
  e.preventDefault()
  const id = stepPhotoId(result.value.photos, ui.photoId, delta, false)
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

// ---- details sidebar -----------------------------------------------------------
const selected = computed(() => result.value.photos.find(p => p.id === ui.photoId) ?? null)
const detail = computed(() => {
  const g = gallery.value
  const p = selected.value
  if (!g || !p) return null
  return {
    photo: p,
    src: imageUrl(g.manifest.images, p, previewVariant(g.manifest.images)),
    created: formatCreated(p.created),
    places: [...p.locChain].reverse().map(id => locationLabel(g.locations.get(id)!)), // root -> own location
    people: (p.people ?? []).map(id => g.people.get(id)?.name).filter((n): n is string => !!n),
    camera: g.cameras.get(p.cam)?.model ?? null,
    owner: p.owner !== undefined ? (g.people.get(p.owner)?.name ?? null) : null,
    albums: (g.albumsOfPhoto.get(p.id) ?? []).map(id => ({ id, title: g.albums.get(id)?.title ?? id })),
  }
})
</script>

<template>
  <div class="flex h-dvh flex-col bg-white text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
    <header class="border-b border-neutral-200 dark:border-neutral-800">
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 md:gap-y-2">
        <nav class="flex min-w-0 max-w-full items-center gap-1 text-sm max-md:basis-full max-md:overflow-x-auto max-md:whitespace-nowrap md:flex-wrap" aria-label="Album path">
          <button type="button" :class="[BUTTON, ui.albumId === null ? 'font-semibold' : '']" @click="ui.setAlbum(null)">
            All photos
          </button>
          <template v-for="a in crumbs" :key="a.id">
            <span class="text-neutral-400" aria-hidden="true">›</span>
            <button type="button" :class="[BUTTON, a.id === ui.albumId ? 'font-semibold' : '']" @click="ui.setAlbum(a.id)">
              {{ a.title }}
            </button>
          </template>
        </nav>
        <input
          type="search"
          placeholder="Search photos…"
          aria-label="Search photos"
          :class="[FIELD, 'ml-auto min-w-0 max-md:min-h-11 max-md:w-full max-md:text-base md:w-64 md:text-sm']"
          :value="ui.text"
          @input="onSearch"
        />
      </div>

      <div class="flex flex-wrap items-center gap-x-2 gap-y-2 px-3 pb-2 text-sm md:gap-x-4">
        <label class="flex min-w-0 items-center gap-1.5">
          <span class="sr-only md:not-sr-only">View</span>
          <select :class="[FIELD, 'max-md:min-h-11 max-md:text-base']" :value="view" @change="onView">
            <option value="grid">Square grid</option>
            <option value="masonry">Masonry</option>
            <option value="carousel">Carousel</option>
          </select>
        </label>
        <button
          type="button"
          class="inline-flex min-h-11 items-center gap-1.5 rounded border border-neutral-300 px-2.5 font-medium md:hidden dark:border-neutral-700"
          aria-haspopup="dialog"
          aria-controls="gallery-filters"
          :aria-label="filterCount ? `Filters, ${filterCount} active` : 'Filters'"
          :aria-expanded="filtersOpen"
          @click="openFilters"
        >
          <AppIcon name="sliders-horizontal" class="size-4" />
          Filters<span v-if="filterCount" aria-hidden="true" class="rounded-full bg-primary px-1.5 text-xs text-white">{{ filterCount }}</span>
        </button>
        <div class="hidden md:contents">
          <GalleryFilterFields :locations="locations" :people="people" :range="range" :show-zoom="view !== 'carousel'">
            <button v-if="filtersOrSearchActive" type="button" :class="[BUTTON, 'underline']" @click="clearAll">Clear filters</button>
            <span class="ml-auto whitespace-nowrap text-neutral-600 dark:text-neutral-300">{{ result.photos.length }} of {{ result.scopeCount }}</span>
            <button v-if="view !== 'carousel'" type="button" :class="[BUTTON, 'border border-neutral-300 dark:border-neutral-700']" :aria-pressed="ui.sidebarOpen" @click="ui.toggleSidebar()">
              Details
            </button>
          </GalleryFilterFields>
        </div>
        <span class="ml-auto whitespace-nowrap text-xs text-neutral-600 md:hidden dark:text-neutral-300">{{ result.photos.length }} of {{ result.scopeCount }}</span>
      </div>
    </header>

    <dialog
      id="gallery-filters"
      ref="filtersDrawer"
      aria-labelledby="gallery-filters-title"
      class="fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none overflow-hidden rounded-t-2xl bg-white p-0 text-neutral-900 backdrop:bg-black/55 dark:bg-neutral-950 dark:text-neutral-100"
      @close="filtersOpen = false"
      @click.self="closeFilters"
    >
      <div class="flex max-h-[85dvh] flex-col">
        <div class="flex shrink-0 items-center justify-between border-b border-neutral-200 px-4 py-1 dark:border-neutral-800">
          <div>
            <h2 id="gallery-filters-title">Filters and display</h2>
            <p aria-live="polite" class="text-xs text-neutral-600 dark:text-neutral-300">{{ result.photos.length }} of {{ result.scopeCount }} photos</p>
          </div>
          <button type="button" aria-label="Close filters" autofocus class="grid size-11 place-items-center rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800" @click="closeFilters">
            <AppIcon name="x" class="size-5" />
          </button>
        </div>
        <div class="grid min-h-0 grid-cols-2 gap-3 overflow-y-auto overscroll-contain p-4 text-sm">
          <GalleryFilterFields
            v-if="filtersOpen"
            :locations="locations"
            :people="people"
            :range="range"
            :show-zoom="view !== 'carousel'"
            stacked
          />
        </div>
        <div class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-neutral-200 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-sm dark:border-neutral-800">
          <button
            type="button"
            :disabled="!filtersOrSearchActive"
            class="min-h-11 rounded px-2 underline disabled:opacity-50"
            @click="clearAll"
          >
            {{ ui.text.trim() ? 'Clear search and filters' : 'Clear filters' }}
          </button>
          <button type="button" class="min-h-11 rounded-lg bg-primary px-4 font-semibold text-white" @click="closeFilters">Done</button>
        </div>
      </div>
    </dialog>

    <div v-if="loading" class="grid flex-1 place-items-center text-neutral-500">Loading…</div>

    <div v-else-if="error" class="grid flex-1 place-items-center p-6 text-center">
      <div>
        <p class="mb-3">The gallery could not be loaded.</p>
        <button type="button" :class="[BUTTON, 'border border-neutral-300 dark:border-neutral-700']" @click="refresh()">Try again</button>
      </div>
    </div>

    <main v-else-if="gallery" class="flex min-h-0 flex-1">
      <section class="min-w-0 flex-1 overflow-y-auto p-3 outline-none" :tabindex="view === 'carousel' ? undefined : 0" aria-label="Photos" @keydown="onGridKey">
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
            class="mb-5"
          />

          <div v-if="childAlbums.length" class="mb-5 flex flex-wrap gap-3">
            <button
              v-for="a in childAlbums"
              :key="a.id"
              type="button"
              class="flex w-56 items-center gap-3 rounded-lg border border-neutral-200 p-2 text-left hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-900"
              @click="ui.setAlbum(a.id)"
            >
              <img v-if="a.src" :src="a.src" alt="" loading="lazy" class="size-14 shrink-0 rounded object-cover" />
              <span v-else class="size-14 shrink-0 rounded bg-neutral-200 dark:bg-neutral-800" aria-hidden="true"></span>
              <span class="min-w-0">
                <span class="block truncate text-sm font-medium">{{ a.title }}</span>
                <span class="text-xs text-neutral-500">{{ a.count }} photos</span>
              </span>
            </button>
          </div>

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

      <aside
        v-if="view !== 'carousel' && ui.sidebarOpen"
        class="hidden w-80 shrink-0 overflow-y-auto border-l border-neutral-200 p-3 md:block dark:border-neutral-800"
        aria-label="Photo details"
      >
        <p v-if="!detail" class="text-sm text-neutral-500">Select a photo to see its details.</p>
        <div v-else class="space-y-3 text-sm">
          <img :src="detail.src" :alt="detail.photo.caption ?? ''" class="w-full rounded" />
          <h2 v-if="detail.photo.caption" class="text-base font-semibold">{{ detail.photo.caption }}</h2>
          <dl class="space-y-2">
            <div>
              <dt class="text-xs text-neutral-500">Taken</dt>
              <dd>{{ detail.created }}</dd>
            </div>
            <div v-if="detail.places.length">
              <dt class="text-xs text-neutral-500">Place</dt>
              <dd>{{ detail.places.join(' › ') }}</dd>
            </div>
            <div v-if="detail.people.length">
              <dt class="text-xs text-neutral-500">People</dt>
              <dd>{{ detail.people.join(', ') }}</dd>
            </div>
            <div v-if="detail.camera">
              <dt class="text-xs text-neutral-500">Camera</dt>
              <dd>{{ detail.camera }}<template v-if="detail.owner"> · {{ detail.owner }}</template></dd>
            </div>
            <div>
              <dt class="text-xs text-neutral-500">Size</dt>
              <dd>{{ detail.photo.w }} × {{ detail.photo.h }}</dd>
            </div>
            <div v-if="detail.albums.length">
              <dt class="text-xs text-neutral-500">Albums</dt>
              <dd class="flex flex-wrap gap-1">
                <button v-for="a in detail.albums" :key="a.id" type="button" :class="[BUTTON, 'underline']" @click="ui.setAlbum(a.id)">
                  {{ a.title }}
                </button>
              </dd>
            </div>
            <div v-if="detail.photo.desc">
              <dt class="text-xs text-neutral-500">Description</dt>
              <dd class="wrap-break-word whitespace-pre-wrap">{{ detail.photo.desc }}</dd>
            </div>
          </dl>
        </div>
      </aside>
    </main>
  </div>
</template>
