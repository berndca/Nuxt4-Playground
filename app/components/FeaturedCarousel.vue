<script setup lang="ts" generic="T extends CarouselSlide">
import { computed, ref, useId, watch } from 'vue'
import {
  useEventListener,
  useIntervalFn,
  usePreferredReducedMotion,
  useScrollLock,
  useSwipe,
} from '@vueuse/core'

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
const isFullscreen = ref(false)
const stageRef = ref<HTMLElement | null>(null)
const reducedMotion = usePreferredReducedMotion()

// Lock background page scroll while in full-viewport mode
const isLocked = useScrollLock(import.meta.client ? document.body : null)
watch(isFullscreen, val => {
  isLocked.value = val
})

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
    !isFullscreen.value &&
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

// Horizontal touch swipe gestures on the slide stage (allows vertical page scroll)
const { isSwiping } = useSwipe(stageRef, {
  threshold: 40,
  onSwipeStart() {
    isPaused.value = true
  },
  onSwipeEnd(_e, direction) {
    if (direction === 'left') next()
    else if (direction === 'right') prev()
    isPaused.value = false
  },
})

function toggleFullscreen() {
  isFullscreen.value = !isFullscreen.value
}

// Escape exits fullscreen; Left/Right arrows also work anywhere while in fullscreen
useEventListener('keydown', (e: KeyboardEvent) => {
  if (!isFullscreen.value) return
  if (e.key === 'Escape') {
    e.preventDefault()
    isFullscreen.value = false
  } else if (e.key === 'ArrowRight') {
    e.preventDefault()
    next()
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault()
    prev()
  }
})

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
    :class="[
      isFullscreen
        ? 'fixed inset-0 z-50 flex flex-col justify-between bg-light-surface p-gutter-sm pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:bg-dark-surface'
        : 'space-y-gutter-sm',
    ]"
    @mouseenter="isPaused = true"
    @mouseleave="isPaused = false"
    @focusin="isPaused = true"
    @focusout="isPaused = false"
  >
    <!-- Active slide stage with touch swipe & fullscreen button -->
<div
    v-if="slides.length"
    :class="[
      isFullscreen
        ? 'fixed inset-0 z-50 flex flex-col justify-between bg-light-surface p-gutter-sm pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:bg-dark-surface'
        : 'space-y-gutter-sm',
    ]"
    @mouseenter="isPaused = true"
    @mouseleave="isPaused = false"
    @focusin="isPaused = true"
    @focusout="isPaused = false"
  >
    <!-- Active slide stage with transition, touch swipe & fullscreen button -->
    <div
      v-if="$slots.default && currentSlide"
      :id="`${baseId}-panel-${currentIndex}`"
      ref="stageRef"
      role="tabpanel"
      :aria-labelledby="`${baseId}-tab-${currentIndex}`"
      :class="[
        'group relative touch-pan-y overflow-hidden select-none',
        isSwiping ? 'cursor-grabbing' : '',
        isFullscreen ? 'flex min-h-0 flex-1 items-center justify-center' : '',
      ]"
    >
      <Transition name="slide-fade" mode="out-in">
        <div
          :key="currentSlide.id ?? currentIndex"
          :class="isFullscreen ? 'flex h-full w-full items-center justify-center' : 'w-full'"
        >
          <slot
            :slide="currentSlide"
            :index="currentIndex"
            :total="count"
            :is-fullscreen="isFullscreen"
          />
        </div>
      </Transition>

      <!-- Always visible on mobile; hover/focus-revealed on desktop -->
      <button
        type="button"
        :aria-label="isFullscreen ? 'Exit fullscreen' : 'View slide in fullscreen'"
        :aria-pressed="isFullscreen"
        :class="[
          'absolute top-3 right-3 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest/90 text-light-on-surface backdrop-blur-xs transition-all duration-state-change hover:border-light-primary focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-light-primary md:h-10 md:w-10 dark:border-dark-outline-variant dark:bg-dark-surface-container-low/90 dark:text-dark-on-surface dark:hover:border-dark-primary dark:focus-visible:outline-dark-primary',
          isFullscreen
            ? 'opacity-100'
            : 'opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100',
        ]"
        @click="toggleFullscreen"
      >
        <span class="material-symbols-outlined text-title-md" aria-hidden="true">
          {{ isFullscreen ? 'fullscreen_exit' : 'fullscreen' }}
        </span>
      </button>
    </div>

    <!-- Navigation bar & slide selector tabs (unchanged) -->
    <!-- ... -->
  </div>

    <!-- Navigation bar & slide selector tabs -->
    <div class="flex shrink-0 items-center gap-gutter-sm">
      <button
        type="button"
        :aria-label="prevLabel"
        :disabled="!canPrev"
        class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface transition-colors duration-state-change hover:border-light-primary disabled:pointer-events-none disabled:opacity-40 md:h-10 md:w-10 dark:border-dark-outline-variant dark:bg-dark-surface-container-low dark:text-dark-on-surface dark:hover:border-dark-primary"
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
            'slide-tab min-h-11 border bg-light-surface-container-lowest p-gutter-sm text-left transition-colors duration-state-change dark:bg-dark-surface-container-low',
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
        class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface transition-colors duration-state-change hover:border-light-primary disabled:pointer-events-none disabled:opacity-40 md:h-10 md:w-10 dark:border-dark-outline-variant dark:bg-dark-surface-container-low dark:text-dark-on-surface dark:hover:border-dark-primary"
        @click="next"
      >
        <span class="material-symbols-outlined text-title-md" aria-hidden="true">chevron_right</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.slide-fade-enter-active,
.slide-fade-leave-active {
  transition:
    opacity 220ms cubic-bezier(0.2, 0, 0, 1),
    transform 220ms cubic-bezier(0.2, 0, 0, 1);
}

.slide-fade-enter-from {
  opacity: 0;
  transform: scale(0.99);
}

.slide-fade-leave-to {
  opacity: 0;
  transform: scale(1.01);
}

@media (prefers-reduced-motion: reduce) {
  .slide-fade-enter-active,
  .slide-fade-leave-active {
    transition: none;
  }

  .slide-fade-enter-from,
  .slide-fade-leave-to {
    transform: none;
  }
}
</style>