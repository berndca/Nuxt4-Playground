<script setup lang="ts" generic="T extends CarouselSlide">
import { computed, ref, useId } from 'vue'
import { useIntervalFn, usePreferredReducedMotion } from '@vueuse/core'

export interface CarouselSlide {
  id?: string | number
  eyebrow?: string
  title: string
}

const props = withDefaults(
  defineProps<{
    slides: T[]
    loop?: boolean
    /** Auto-advance interval in ms (0 or undefined disables autoplay). */
    autoplay?: number
    prevLabel?: string
    nextLabel?: string
    tablistLabel?: string
  }>(),
  {
    loop: true,
    autoplay: 0,
    prevLabel: 'Previous featured photograph',
    nextLabel: 'Next featured photograph',
    tablistLabel: 'Select featured slide',
  },
)

const activeIndex = defineModel<number>({ default: 0 })
const baseId = useId()
const isPaused = ref(false)
const reducedMotion = usePreferredReducedMotion()

const count = computed(() => props.slides.length)
const currentIndex = computed(() => {
  if (!count.value) return 0
  return Math.min(Math.max(0, activeIndex.value), count.value - 1)
})
const currentSlide = computed(() => props.slides[currentIndex.value] ?? null)

const canPrev = computed(() => count.value > 1 && (props.loop || currentIndex.value > 0))
const canNext = computed(() => count.value > 1 && (props.loop || currentIndex.value < count.value - 1))

const shouldAutoplay = computed(
  () =>
    !!props.autoplay &&
    props.autoplay > 0 &&
    count.value > 1 &&
    !isPaused.value &&
    reducedMotion.value !== 'reduce',
)

useIntervalFn(
  () => {
    if (!shouldAutoplay.value) return
    if (canNext.value) next()
    else goTo(0)
  },
  computed(() => (props.autoplay && props.autoplay > 0 ? props.autoplay : 5000)),
  { immediate: true },
)

function goTo(index: number) {
  if (!count.value) return
  if (props.loop) {
    activeIndex.value = (index + count.value) % count.value
  } else {
    activeIndex.value = Math.min(Math.max(0, index), count.value - 1)
  }
}

function prev() {
  if (canPrev.value) goTo(currentIndex.value - 1)
}

function next() {
  if (canNext.value) goTo(currentIndex.value + 1)
}

function onTabKeydown(e: KeyboardEvent) {
  if (e.key === 'ArrowRight') {
    e.preventDefault()
    next()
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault()
    prev()
  } else if (e.key === 'Home') {
    e.preventDefault()
    goTo(0)
  } else if (e.key === 'End') {
    e.preventDefault()
    goTo(count.value - 1)
  }
}

function formatIndex(index: number): string {
  return String(index + 1).padStart(2, '0')
}
</script>

<template>
  <div
    v-if="slides.length"
    class="space-y-gutter-sm"
    @mouseenter="isPaused = true"
    @mouseleave="isPaused = false"
    @focusin="isPaused = true"
    @focusout="isPaused = false"
  >
    <!-- Optional slot for the active slide image / stage -->
    <div
      v-if="$slots.default && currentSlide"
      :id="`${baseId}-panel-${currentIndex}`"
      role="tabpanel"
      :aria-labelledby="`${baseId}-tab-${currentIndex}`"
    >
      <slot :slide="currentSlide" :index="currentIndex" :total="count" />
    </div>

    <!-- Navigation bar & slide selector tabs -->
    <div class="flex items-center gap-gutter-sm">
      <button
        type="button"
        :aria-label="prevLabel"
        :disabled="!canPrev"
        class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface transition-colors duration-state-change hover:border-light-primary disabled:pointer-events-none disabled:opacity-40 dark:border-dark-outline-variant dark:bg-dark-surface-container-low dark:text-dark-on-surface dark:hover:border-dark-primary"
        @click="prev"
      >
        <span class="material-symbols-outlined text-title-md" aria-hidden="true">chevron_left</span>
      </button>

      <div
        class="grid flex-1 grid-cols-2 gap-gutter-sm sm:grid-cols-5"
        role="tablist"
        :aria-label="tablistLabel"
        @keydown="onTabKeydown"
      >
        <button
          v-for="(slide, idx) in slides"
          :id="`${baseId}-tab-${idx}`"
          :key="slide.id ?? idx"
          type="button"
          role="tab"
          :aria-selected="idx === currentIndex"
          :aria-controls="$slots.default ? `${baseId}-panel-${idx}` : undefined"
          :tabindex="idx === currentIndex ? 0 : -1"
          :class="[
            'slide-tab border bg-light-surface-container-lowest p-gutter-sm text-left transition-colors duration-state-change dark:bg-dark-surface-container-low',
            idx === currentIndex
              ? 'border-light-primary dark:border-dark-primary'
              : 'border-light-outline-variant hover:border-light-primary dark:border-dark-outline-variant dark:hover:border-dark-primary',
          ]"
          @click="goTo(idx)"
        >
          <span
            v-if="slide.eyebrow"
            data-design-text-token="label-md"
            :class="[
              'block font-label text-label-md uppercase tabular-nums',
              idx === currentIndex
                ? 'text-light-primary dark:text-dark-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant',
            ]"
          >
            {{ formatIndex(idx) }} · {{ slide.eyebrow }}
          </span>
          <span
            data-design-text-token="body-sm"
            class="block font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
          >
            {{ slide.title }}
          </span>
        </button>
      </div>

      <button
        type="button"
        :aria-label="nextLabel"
        :disabled="!canNext"
        class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface transition-colors duration-state-change hover:border-light-primary disabled:pointer-events-none disabled:opacity-40 dark:border-dark-outline-variant dark:bg-dark-surface-container-low dark:text-dark-on-surface dark:hover:border-dark-primary"
        @click="next"
      >
        <span class="material-symbols-outlined text-title-md" aria-hidden="true">chevron_right</span>
      </button>
    </div>
  </div>
</template>
