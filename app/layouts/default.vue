<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import { albumPath } from '../utils/normalize'
import { buildAlbumCards, filterAlbumCards } from '../utils/albums'
import { useGallery } from '../composables/useGallery'
import { useManifest } from '../composables/useManifest'
import { useUiStore } from '../stores/ui'
import { useUrlSync } from '../utils/useUrlSync'

const route = useRoute()
const ui = useUiStore()
useUrlSync()

const { data: manifest, error, refresh } = useManifest()
const { gallery, result } = useGallery(manifest, () => ui.query)
const loading = computed(() => !manifest.value && !error.value)

const LINK_CLASS = 'rounded px-1.5 py-0.5 hover:bg-neutral-100 dark:hover:bg-neutral-800'

const isAlbumsIndex = computed(() => route.path === '/album')
const activeAlbumId = computed(() =>
  'id' in route.params && typeof route.params.id === 'string'
    ? route.params.id
    : null,
)

watch(
  activeAlbumId,
  id => {
    ui.setAlbum(id)
  },
  { immediate: true },
)

const view = computed(() =>
  isAlbumsIndex.value
    ? 'albums'
    : ui.view === 'carousel' || ui.view === 'masonry'
      ? ui.view
      : 'grid',
)

const filtersOrSearchActive = computed(
  () => ui.hasActiveFilters || ui.text.trim() !== '',
)
const filterCount = computed(() => {
  const { dateFrom, dateTo, locations, people } = ui.filters
  return (
    Number(!!(dateFrom || dateTo)) +
    Number(!!locations?.length) +
    Number(!!people?.length)
  )
})

const filtersOpen = ref(false)
const isWide = useMediaQuery('(min-width: 48rem)')

const mobileDetailsOpen = ref(false)
const detailsOpen = computed(
  () =>
    view.value !== 'carousel' &&
    !isAlbumsIndex.value &&
    (isWide.value ? ui.sidebarOpen : mobileDetailsOpen.value),
)
function toggleDetails() {
  if (isWide.value) ui.toggleSidebar()
  else mobileDetailsOpen.value = !mobileDetailsOpen.value
}

const albumCards = computed(() =>
  gallery.value ? buildAlbumCards(gallery.value) : [],
)
const visibleAlbums = computed(() =>
  filterAlbumCards(albumCards.value, ui.text),
)
const crumbs = computed(() =>
  gallery.value && activeAlbumId.value
    ? albumPath(gallery.value, activeAlbumId.value)
    : [],
)

function clearAll() {
  ui.clearFilters()
  ui.setText('')
}

// Inside app/layouts/default.vue <script setup>
useHead({
  titleTemplate: (title) => (title ? `${title} · Bernd's Gallery` : "Bernd's Gallery"),
})

// Share computed gallery state with child pages
provideGalleryShell({
  gallery,
  result,
  visibleAlbums,
  albumCards,
  isWide,
  detailsOpen,
  filtersOrSearchActive,
  clearAll,
})
</script>

<template>
  <div class="flex h-dvh flex-col bg-white text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
    <header class="sticky top-0 z-30 shrink-0 border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
      <Navbar
        :view="view"
        :filters-open="filtersOpen"
        :filter-count="filterCount"
        :details-open="detailsOpen"
        @toggle-filters="filtersOpen = !filtersOpen"
        @toggle-details="toggleDetails"
      />

      <div class="flex items-center gap-2 px-3 py-1.5">
        <nav class="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto text-sm whitespace-nowrap" aria-label="Album path">
          <NuxtLink
            to="/"
            :class="[LINK_CLASS, route.path === '/' ? 'font-semibold' : '']"
            :aria-current="route.path === '/' ? 'page' : undefined"
          >
            All Photos
          </NuxtLink>

          <template v-if="isAlbumsIndex || activeAlbumId">
            <span class="text-neutral-500" aria-hidden="true">›</span>
            <NuxtLink
              to="/album"
              :class="[LINK_CLASS, isAlbumsIndex ? 'font-semibold' : '']"
              :aria-current="isAlbumsIndex ? 'page' : undefined"
            >
              Albums
            </NuxtLink>
          </template>

          <template v-for="a in crumbs" :key="a.id">
            <span class="text-neutral-500" aria-hidden="true">›</span>
            <NuxtLink
              :to="`/album/${a.id}`"
              :class="[LINK_CLASS, a.id === activeAlbumId ? 'font-semibold' : '']"
              :aria-current="a.id === activeAlbumId ? 'page' : undefined"
            >
              {{ a.title }}
            </NuxtLink>
          </template>
        </nav>

<span v-if="route.name !== 'slug'" class="shrink-0 text-xs whitespace-nowrap text-neutral-600 md:text-sm dark:text-neutral-300">
          {{
            isAlbumsIndex
              ? `${visibleAlbums.length} of ${albumCards.length} albums`
              : `${result.photos.length} of ${result.scopeCount}`
          }}
        </span>
      </div>

      <GalleryFilterDrawer
        v-model:open="filtersOpen"
        :gallery="gallery"
        :is-wide="isWide"
        :disabled="isAlbumsIndex || route.name === 'slug'"
        :filtered-count="result.photos.length"
        :scope-count="result.scopeCount"
        :has-active-filters="filtersOrSearchActive"
        :has-search-text="ui.text.trim() !== ''"
        @clear-all="clearAll"
      />
    </header>

<!-- In app/layouts/default.vue -->
<div v-if="loading" class="grid flex-1 place-items-center text-neutral-500">Loading…</div>

<div v-else-if="error" class="grid flex-1 place-items-center p-6 text-center">
  <div>
    <p class="mb-3">The gallery could not be loaded.</p>
    <button
      type="button"
      class="rounded border border-neutral-300 px-1.5 py-0.5 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
      @click="refresh()"
    >
      Try again
    </button>
  </div>
</div>

<!-- Always mounted so <NuxtPage /> renders immediately; hidden via v-show until gallery is ready -->
<main v-show="!loading && !error && gallery" class="flex min-h-0 flex-1">
  <slot />
</main>
    <AppFooter />

  </div>
</template>
