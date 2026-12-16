<script setup lang="ts">
import { useGallery } from '../composables/useGallery'

const { data: manifest } = useManifest()
const { gallery } = useGallery(manifest, () => ({
  albumId: null,
  recursive: false,
  filters: {},
  text: '',
  groupBy: 'none',
  sort: 'date-desc',
}))
</script>

<template>
    <footer class="border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low">
      <div class="max-w-7xl mx-auto px-gutter-md md:px-page-margin py-gutter-lg flex flex-col sm:flex-row items-center justify-between gap-gutter-md">
        <span data-design-text-token="label-md" class="font-label text-label-md uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Gran Canaria Photographic Archive · Nuxt 4 &amp; NuxtUI</span>
        <span data-design-text-token="label-md" class="font-label text-label-md uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
        {{ gallery?.albums.size ?? 24 }} Albums · {{ gallery?.photos.length ?? 268 }} Photographs · AI &amp; Caption Search</span>
      </div>
    </footer>
</template>

