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

const featuredSlides = computed(() => {
  const g = gallery.value
  if (!g) return []

  const images = g.manifest.images
  const inlineVar = previewVariant(images)
  // Pick the largest available variant (e.g., 2160h) for 4K / Retina fullscreen
  const fullVar = images.variants.at(-1) ?? inlineVar

  return g.photos.slice(0, 5).map(photo => {
    const locId = photo.locChain[0]
    const loc = locId !== undefined ? g.locations.get(locId) : undefined
    const aspect = photo.w / photo.h

    return {
      id: photo.id,
      eyebrow: loc ? locationLabel(loc) : undefined,
      title: photo.caption || 'Untitled photograph',
      src: imageUrl(images, photo, inlineVar),
      fullSrc: imageUrl(images, photo, fullVar),
      previewWidth: Math.round(1065 * aspect),
      fullWidth: Math.round(2160 * aspect),
      photo,
    }
  })
})

</script>
<template>
  <main class="mx-auto max-w-7xl space-y-section px-gutter-md py-gutter-lg md:px-page-margin">
    <!-- Top editorial header bar with bottom divider -->
    <section
      aria-labelledby="hero-title"
      class="flex flex-col justify-between gap-gutter-lg border-b border-light-outline-variant pb-gutter-lg md:flex-row md:items-end dark:border-dark-outline-variant"
    >
      <div class="flex max-w-2xl flex-col gap-gutter-sm">
        <h1
          id="hero-title"
          class="font-display text-display-lg-mobile font-normal tracking-normal text-balance text-light-on-surface uppercase md:text-display-lg dark:text-dark-on-surface"
        >
          Gran Canaria
        </h1>
        <p class="font-body text-body-md text-pretty text-light-on-surface-variant md:text-body-lg dark:text-dark-on-surface-variant">
          Volcanic ridges, ancient pine forests, Atlantic dunes, and carved stone courtyards—a
          {{ gallery?.photos.length ?? 268 }}-photograph introduction to the island across
          {{ gallery?.albums.size ?? 24 }} curated albums.
        </p>
      </div>

      <div class="flex shrink-0 flex-col items-start gap-gutter-md sm:flex-row sm:items-center">
        <NuxtLink
          to="/album"
          class="inline-flex cursor-pointer items-center justify-center gap-gutter-sm rounded-full bg-light-primary-container px-gutter-xl py-gutter-md whitespace-nowrap text-light-on-primary transition-colors duration-150 hover:bg-light-primary dark:bg-dark-primary dark:text-dark-on-primary"
        >
          <span class="font-label text-label-lg uppercase">Find Out More · Explore Albums</span>
          <svg
            xmlns="http://w3.org"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.75"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="h-4 w-4 shrink-0"
            aria-hidden="true"
          >
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
          </svg>
        </NuxtLink>
      </div>
    </section>

    <!-- Featured Carousel -->
    <FeaturedCarousel
      v-if="featuredSlides.length"
      v-model="activeSlide"
      :slides="featuredSlides"
      :autoplay="6000"
    >
      <template #default="{ slide, isFullscreen }">
        <img
          :src="slide.src"
          :srcset="`${slide.src} ${slide.previewWidth}w, ${slide.fullSrc} ${slide.fullWidth}w`"
          :sizes="isFullscreen ? '100vw' : '(max-width: 1280px) 100vw, 1280px'"
          :alt="slide.title"
          :class="
            isFullscreen
              ? 'h-full w-full object-contain'
              : 'aspect-video w-full object-cover'
          "
        />
      </template>
    </FeaturedCarousel>

    <!-- Island Photography Themes (Three Chapters) -->
    <section aria-labelledby="chapters-heading" class="flex flex-col gap-gutter-lg">
      <div class="flex flex-wrap items-baseline justify-between gap-gutter-md border-b border-light-outline-variant pb-gutter-sm dark:border-dark-outline-variant">
        <h2
          id="chapters-heading"
          data-design-text-token="headline-md"
          class="font-headline text-headline-md font-normal tracking-normal text-light-on-surface dark:text-dark-on-surface"
        >
          A Miniature Continent in Three Chapters
        </h2>
        <NuxtLink
          to="/album"
          class="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-primary uppercase hover:underline dark:text-dark-primary"
        >
          <span data-design-text-token="label-md">View All {{ gallery?.albums.size ?? 24 }} Albums</span>
          <span class="material-symbols-outlined text-title-md" aria-hidden="true">arrow_forward</span>
        </NuxtLink>
      </div>

      <div class="grid grid-cols-1 items-stretch gap-gutter-lg md:grid-cols-3">
        <article class="flex flex-col justify-between gap-gutter-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg dark:border-dark-outline-variant dark:bg-dark-surface-container-low">
          <div class="flex flex-col gap-gutter-sm">
            <span data-design-text-token="label-md" class="font-label text-label-md text-light-primary uppercase dark:text-dark-primary">
              01 · Highlands &amp; Flora
            </span>
            <h3
              data-design-text-token="title-lg"
              class="font-title text-title-lg font-medium tracking-normal text-light-on-surface dark:text-dark-on-surface"
            >
              Volcanic Peaks &amp; Wildflowers
            </h3>
            <p data-design-text-token="body-md" class="font-body text-body-md text-pretty text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Basalt monoliths at Roque Nublo, trade-wind pine forests in Tamadaba, and spring almond blossoms across terraced Tejeda valleys.
            </p>
          </div>
          <span data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface-variant uppercase tabular-nums dark:text-dark-on-surface-variant">
            9 Albums · 108 Photographs
          </span>
        </article>

        <article class="flex flex-col justify-between gap-gutter-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg dark:border-dark-outline-variant dark:bg-dark-surface-container-low">
          <div class="flex flex-col gap-gutter-sm">
            <span data-design-text-token="label-md" class="font-label text-label-md text-light-primary uppercase dark:text-dark-primary">
              02 · Built Heritage
            </span>
            <h3
              data-design-text-token="title-lg"
              class="font-title text-title-lg font-medium tracking-normal text-light-on-surface dark:text-dark-on-surface"
            >
              Cave Dwellings &amp; Courtyards
            </h3>
            <p data-design-text-token="body-md" class="font-body text-body-md text-pretty text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Pre-Hispanic granary caves at Cenobio de Valerón, whitewashed troglodyte homes in Guayadeque, and carved timber balconies in Vegueta.
            </p>
          </div>
          <span data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface-variant uppercase tabular-nums dark:text-dark-on-surface-variant">
            8 Albums · 86 Photographs
          </span>
        </article>

        <article class="flex flex-col justify-between gap-gutter-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg dark:border-dark-outline-variant dark:bg-dark-surface-container-low">
          <div class="flex flex-col gap-gutter-sm">
            <span data-design-text-token="label-md" class="font-label text-label-md text-light-primary uppercase dark:text-dark-primary">
              03 · Atlantic Edges
            </span>
            <h3
              data-design-text-token="title-lg"
              class="font-title text-title-lg font-medium tracking-normal text-light-on-surface dark:text-dark-on-surface"
            >
              Dunes, Harbors &amp; Sea Cliffs
            </h3>
            <p data-design-text-token="body-md" class="font-body text-body-md text-pretty text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Wind-sculpted Maspalomas sand dunes, northwestern basalt sea cliffs at Agaete, and quiet blue-trimmed canals in Puerto de Mogán.
            </p>
          </div>
          <span data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface-variant uppercase tabular-nums dark:text-dark-on-surface-variant">
            7 Albums · 74 Photographs
          </span>
        </article>
      </div>
    </section>
  </main>
</template>
