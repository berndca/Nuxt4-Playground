<script setup lang="ts">
import { inject } from 'vue'

definePageMeta({ key: 'photo-browser' })

const shell = inject<any>('galleryShell')!

</script>

<template>
  <GalleryPhotoBrowser
    v-if="shell.gallery.value"
    :gallery="shell.gallery.value"
    :result="shell.result.value"
    :is-wide="shell.isWide.value"
    :details-open="shell.detailsOpen.value"
    :filters-or-search-active="shell.filtersOrSearchActive.value"
    @clear-all="shell.clearAll"
  />
</template>

