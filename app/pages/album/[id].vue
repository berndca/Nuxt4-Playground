<script setup lang="ts">
import { computed } from 'vue'
import { imageUrl, previewVariant } from '../../utils/images'

const route = useRoute()
const shell = useGalleryShell()

const albumId = computed(() =>
  'id' in route.params && typeof route.params.id === 'string'
    ? route.params.id
    : null,
)

const album = computed(() =>
  shell.gallery.value && albumId.value
    ? (shell.gallery.value.albums.get(albumId.value) ?? null)
    : null,
)

const albumMissing = computed(
  () => !!shell.gallery.value && albumId.value !== null && !album.value,
)

const coverImage = computed(() => {
  const g = shell.gallery.value
  const a = album.value
  if (!g || !a) return undefined
  const coverId = a.cover ?? a.photos[0]
  const photo = coverId ? g.photoById.get(coverId) : undefined
  return photo ? imageUrl(g.manifest.images, photo, previewVariant(g.manifest.images)) : undefined
})

useSeoMeta({
  title: () => (albumMissing.value ? 'Album Not Found' : (album.value?.title ?? 'Album')),
  description: () =>
    album.value?.description ||
    (album.value ? `${album.value.photos.length} photos in ${album.value.title}.` : undefined),
  ogTitle: () => album.value?.title ?? "Bernd's Gallery",
  ogDescription: () => album.value?.description || undefined,
  ogImage: () => coverImage.value,
})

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
