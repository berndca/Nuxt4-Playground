<script setup lang="ts">
import { inject } from 'vue'
import { useUiStore } from '../stores/ui'

definePageMeta({ key: 'photo-browser' })

const ui = useUiStore()
const shell = inject<any>('galleryShell')!

ui.setAlbum(null)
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

