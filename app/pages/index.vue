<script setup lang="ts">
import { computed, ref } from 'vue'
import { useManifest } from '../composables/useManifest'
import { useGallery } from '../composables/useGallery'
import { imageUrl, previewVariant } from '../utils/images'
import { locationLabel } from '../utils/normalize'

definePageMeta({
  layout: 'landing',
})

useSeoMeta({
  title: 'Gran Canaria · Photo Archive',
  description: 'Featured photographs and curated albums from Gran Canaria.',
})

const { data: manifest } = useManifest()
const { gallery } = useGallery(manifest, () => ({
  albumId: null,
  recursive: false,
  filters: {},
  text: '',
  groupBy: 'none',
  sort: 'date-desc',
}))

const activeSlide = ref(0)

// Pull up to 5 featured photos from the gallery (or customize how featured photos are chosen)
const featuredSlides = computed(() => {
  const g = gallery.value
  if (!g) return []

  return g.photos.slice(0, 5).map(photo => {
    const locId = photo.locChain[0]
    const loc = locId !== undefined ? g.locations.get(locId) : undefined

    return {
      id: photo.id,
      eyebrow: loc ? locationLabel(loc) : undefined,
      title: photo.caption || 'Untitled photograph',
      src: imageUrl(g.manifest.images, photo, previewVariant(g.manifest.images)),
      photo,
    }
  })
})
</script>

<template>
  <main class="mx-auto max-w-7xl px-gutter-md py-gutter-lg md:px-page-margin">
    <FeaturedCarousel
      v-if="featuredSlides.length"
      v-model="activeSlide"
      :slides="featuredSlides"
      :autoplay="6000"
    >
      <template #default="{ slide, isFullscreen }">
        <img
          :src="slide.src"
          :alt="slide.title"
          :class="
            isFullscreen
              ? 'max-h-full max-w-full object-contain'
              : 'aspect-video w-full object-cover'
          "
        />
      </template>
    </FeaturedCarousel>
  </main>
</template>
