<script setup lang="ts">
import { imageUrl, tileVariant } from '../../utils/images'
import type { PhotoRec } from '../../utils/normalize'
import { useUiStore } from '../../stores/ui'

const ui = useUiStore()
const shell = useGalleryShell()

useSeoMeta({
  title: 'Albums',
  description: () =>
    shell.gallery.value
      ? `Explore ${shell.albumCards.value.length} photo albums in Bernd's Gallery.`
      : "Explore photo albums in Bernd's Gallery.",
})

function thumb(p: PhotoRec): string {
  const images = shell.gallery.value?.manifest.images
  return images ? imageUrl(images, p, tileVariant(images, ui.tileZoom)) : ''
}
</script>


<template>
  <section class="min-w-0 flex-1 overflow-y-auto p-3" aria-label="Albums">
    <div v-if="shell.visibleAlbums.value.length === 0" class="grid place-items-center py-16 text-center text-neutral-500">
      <div>
        <p class="mb-3">{{ ui.text.trim() ? 'No albums match your search.' : 'No albums available.' }}</p>
        <button
          v-if="ui.text.trim()"
          type="button"
          class="rounded px-1.5 py-0.5 underline hover:bg-neutral-100 dark:hover:bg-neutral-800"
          @click="ui.setText('')"
        >
          Clear search
        </button>
      </div>
    </div>
    <div v-else class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-4">
      <NuxtLink
        v-for="card in shell.visibleAlbums.value"
        :key="card.album.id"
        :to="`/album/${card.album.id}`"
        class="flex min-w-0 flex-col overflow-hidden rounded-lg border border-neutral-200 text-left hover:border-neutral-400 focus-visible:outline-2 focus-visible:outline-primary dark:border-neutral-700 dark:hover:border-neutral-500"
        @click="ui.setText('')"
      >
        <img
          v-if="card.cover"
          :src="thumb(card.cover)"
          alt=""
          class="aspect-square w-full bg-neutral-200 object-cover dark:bg-neutral-800"
          loading="lazy"
          decoding="async"
        />
        <div v-else class="grid aspect-square w-full place-items-center bg-neutral-100 text-sm text-neutral-500 dark:bg-neutral-800">
          No cover
        </div>
        <div class="space-y-2 p-3">
          <h2 class="wrap-break-word">{{ card.album.title }}</h2>
          <p class="text-sm text-neutral-600 dark:text-neutral-300">
            {{ card.album.photos.length }} {{ card.album.photos.length === 1 ? 'photo' : 'photos' }}
          </p>
          <p v-if="card.album.description" class="line-clamp-2 text-sm text-neutral-600 dark:text-neutral-300">
            {{ card.album.description }}
          </p>
          <div v-if="card.tags.length" class="flex flex-wrap gap-1">
            <span
              v-for="tag in card.tags"
              :key="tag.pk"
              class="rounded-full bg-neutral-100 px-2 py-0.5 text-xs dark:bg-neutral-800"
            >
              {{ tag.name }}
            </span>
          </div>
        </div>
      </NuxtLink>
    </div>
  </section>
</template>
