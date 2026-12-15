<script setup lang="ts">
import { computed, inject } from 'vue'

const route = useRoute()
const shell = inject<any>('galleryShell')!

const albumId = computed(() =>
  'id' in route.params && typeof route.params.id === 'string'
    ? route.params.id
    : null,
)

const albumMissing = computed(
  () =>
    !!shell.gallery.value &&
    albumId.value !== null &&
    !shell.gallery.value.albums.has(albumId.value),
)
</script>


<template>
  <div v-if="albumMissing" class="grid flex-1 place-items-center text-center">
    <div>
      <p class="mb-3">This album does not exist, or you do not have access to it.</p>
      <NuxtLink
        to="/"
        class="rounded border border-neutral-300 px-1.5 py-0.5 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
      >
        Show all photos
      </NuxtLink>
    </div>
  </div>

  <GalleryPhotoBrowser
    v-else-if="shell.gallery.value"
    :gallery="shell.gallery.value"
    :result="shell.result.value"
    :is-wide="shell.isWide.value"
    :details-open="shell.detailsOpen.value"
    :filters-or-search-active="shell.filtersOrSearchActive.value"
    @clear-all="shell.clearAll"
  />
</template>
