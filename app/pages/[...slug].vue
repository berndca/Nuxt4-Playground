<script setup lang="ts">
import { computed, nextTick, watch } from 'vue'
import { dateRange, locationOptions, personOptions } from '../utils/facets'
import { formatCreated, formatGroupTitle } from '../utils/format'
import { GROUP_BYS, type GroupBy } from '../utils/group'
import { imageUrl, previewVariant, tileVariant } from '../utils/images'
import { stepPhotoId } from '../utils/nav'
import { albumPath, locationLabel, type PhotoRec } from '../utils/normalize'
import type { SortMode } from '../utils/query'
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
const GROUP_LABELS: Record<GroupBy, string> = {
  none: 'No grouping', day: 'Day', week: 'Week', month: 'Month', year: 'Year',
  author: 'Photographer', camera: 'Camera', continent: 'Continent', country: 'Country', region: 'Region', city: 'City',
}
// Repeated utility strings live here so the template stays readable. Extract components when this grows.
const FIELD = 'rounded border border-neutral-300 bg-white px-2 py-1 dark:border-neutral-700 dark:bg-neutral-900'
const BUTTON = 'rounded px-1.5 py-0.5 hover:bg-neutral-100 dark:hover:bg-neutral-800'
const CHIP = 'rounded-full border px-2.5 py-0.5 text-xs'
const TILE_MIN_PX = [80, 110, 150, 200, 260, 340] as const // minimum tile width per zoom step 1..6

// ---- header controls -------------------------------------------------------
const sortValue = computed(() => (ui.albumId === null && ui.sort === 'album' ? 'date-asc' : ui.sort))
const locations = computed(() => (gallery.value ? locationOptions(gallery.value) : []))
const people = computed(() => (gallery.value ? personOptions(gallery.value) : []))
const range = computed(() => (gallery.value ? dateRange(gallery.value) : null))
const filtersOrSearchActive = computed(() => ui.hasActiveFilters || ui.text.trim() !== '')
const view = computed(() => ui.view === 'carousel' || ui.view === 'masonry' ? ui.view : 'grid')
const carouselPhotos = computed(() => result.value.groups.flatMap(group => group.photos))

const onSearch = (e: Event) => ui.setText((e.target as HTMLInputElement).value)
const onView = (e: Event) => ui.setView((e.target as HTMLSelectElement).value as ViewMode)
const onGroup = (e: Event) => ui.setGroupBy((e.target as HTMLSelectElement).value as GroupBy)
const onSort = (e: Event) => ui.setSort((e.target as HTMLSelectElement).value as SortMode)
const onZoom = (e: Event) => ui.updatePrefs({ tileZoom: Number((e.target as HTMLInputElement).value) })
const onDateFrom = (e: Event) => ui.setFilters({ dateFrom: (e.target as HTMLInputElement).value || undefined })
const onDateTo = (e: Event) => ui.setFilters({ dateTo: (e.target as HTMLInputElement).value || undefined })
const onLocation = (e: Event) => {
  const v = (e.target as HTMLSelectElement).value
  ui.setFilters({ locations: v ? [Number(v)] : undefined })
}
function togglePerson(id: number) {
  const current = ui.filters.people ?? []
  ui.setFilters({ people: current.includes(id) ? current.filter(x => x !== id) : [...current, id] })
}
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
      <div class="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
        <nav class="flex min-w-0 flex-wrap items-center gap-1 text-sm" aria-label="Album path">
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
          :class="[FIELD, 'ml-auto w-full text-sm sm:w-64']"
          :value="ui.text"
          @input="onSearch"
        />
      </div>

      <div class="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 pb-2 text-sm">
        <label class="flex items-center gap-1.5">
          View
          <select :class="FIELD" :value="view" @change="onView">
            <option value="grid">Square grid</option>
            <option value="masonry">Masonry</option>
            <option value="carousel">Carousel</option>
          </select>
        </label>
        <label class="flex items-center gap-1.5">
          Group by
          <select :class="FIELD" :value="ui.groupBy" @change="onGroup">
            <option v-for="g in GROUP_BYS" :key="g" :value="g">{{ GROUP_LABELS[g] }}</option>
          </select>
        </label>
        <label class="flex items-center gap-1.5">
          Sort
          <select :class="FIELD" :value="sortValue" @change="onSort">
            <option v-if="ui.albumId !== null" value="album">Album order</option>
            <option value="date-asc">Oldest first</option>
            <option value="date-desc">Newest first</option>
          </select>
        </label>
        <label v-if="view !== 'carousel'" class="flex items-center gap-1.5">
          Zoom
          <input type="range" min="1" max="6" step="1" :value="ui.tileZoom" @input="onZoom" />
        </label>
        <label class="flex items-center gap-1.5">
          From
          <input type="date" :class="FIELD" :min="range?.min" :max="range?.max" :value="ui.filters.dateFrom ?? ''" @change="onDateFrom" />
        </label>
        <label class="flex items-center gap-1.5">
          To
          <input type="date" :class="FIELD" :min="range?.min" :max="range?.max" :value="ui.filters.dateTo ?? ''" @change="onDateTo" />
        </label>
        <label v-if="locations.length" class="flex items-center gap-1.5">
          Place
          <select :class="FIELD" :value="ui.filters.locations?.[0] ?? ''" @change="onLocation">
            <option value="">Anywhere</option>
            <option v-for="l in locations" :key="l.id" :value="l.id">
              {{ '\u2003'.repeat(l.depth) }}{{ l.label }} ({{ l.count }})
            </option>
          </select>
        </label>
        <button v-if="filtersOrSearchActive" type="button" :class="[BUTTON, 'underline']" @click="clearAll">Clear filters</button>
        <span class="ml-auto text-neutral-500">{{ result.photos.length }} of {{ result.scopeCount }}</span>
        <button v-if="view !== 'carousel'" type="button" :class="[BUTTON, 'border border-neutral-300 dark:border-neutral-700']" :aria-pressed="ui.sidebarOpen" @click="ui.toggleSidebar()">
          Details
        </button>
      </div>

      <div v-if="people.length" class="flex flex-wrap items-center gap-2 px-3 pb-2 text-sm">
        <span class="text-neutral-500">People</span>
        <button
          v-for="person in people"
          :key="person.id"
          type="button"
          :aria-pressed="ui.filters.people?.includes(person.id) ?? false"
          :class="[CHIP, ui.filters.people?.includes(person.id) ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900' : 'border-neutral-300 dark:border-neutral-700']"
          @click="togglePerson(person.id)"
        >
          {{ person.name }} <span class="opacity-60">{{ person.count }}</span>
        </button>
      </div>
    </header>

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
