<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useDocumentVisibility } from '@vueuse/core'
import { useUiStore } from '../../stores/ui'
import type { ImageConfig, Photo } from '../../types/manifest'
import { imageUrl, previewVariant } from '../../utils/images'
import { stepPhotoId } from '../../utils/nav'
import { CAROUSEL_DELAY } from '../../utils/prefs'

const props = defineProps<{ photos: Photo[]; images: ImageConfig }>()
const ui = useUiStore()
const viewerDialog = ref<HTMLDialogElement>()
const fullscreenButton = ref<HTMLButtonElement>()
const fullscreen = ref(false)
const fullscreenError = ref('')
const loop = ref(true)
const playing = ref(false)
const settledImage = ref('')
const visibility = useDocumentVisibility()

const index = computed(() => Math.max(0, props.photos.findIndex(p => p.id === ui.photoId)))
const photo = computed(() => props.photos[index.value])
const src = computed(() => {
  if (!photo.value) return ''
  const preview = previewVariant(props.images)
  const variant = fullscreen.value ? (props.images.variants.at(-1) ?? preview) : preview
  return imageUrl(props.images, photo.value, variant)
})
const canStep = (delta: number) => props.photos.length > 1 && (
  loop.value || (delta < 0 ? index.value > 0 : index.value < props.photos.length - 1)
)
const canPlay = computed(() => ui.carouselDelay > 0 && canStep(1))

function step(delta: number) {
  if (!canStep(delta)) return
  const id = stepPhotoId(props.photos, photo.value?.id ?? null, delta, loop.value)
  if (id) ui.selectPhoto(id)
}

function onKey(e: KeyboardEvent) {
  if (e.target instanceof HTMLInputElement || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
  const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!delta) return
  e.preventDefault()
  step(delta)
}

function setDelay(e: Event) {
  const input = e.target as HTMLInputElement
  if (Number.isFinite(input.valueAsNumber)) ui.updatePrefs({ carouselDelay: input.valueAsNumber })
  input.value = String(ui.carouselDelay)
}

function onImageSettled(e: Event) {
  const image = e.currentTarget as HTMLImageElement
  if (image.getAttribute('src') === src.value) settledImage.value = src.value
}

watch([playing, canPlay, () => ui.carouselDelay, src, settledImage, visibility], (_, __, onCleanup) => {
  if (!canPlay.value) playing.value = false
  if (!playing.value || visibility.value !== 'visible' || src.value !== settledImage.value) return
  const timer = window.setTimeout(() => step(1), ui.carouselDelay * 1000)
  onCleanup(() => window.clearTimeout(timer))
})

async function toggleFullscreen() {
  fullscreenError.value = ''
  const dialog = viewerDialog.value
  if (!dialog) return
  if (fullscreen.value) {
    dialog.close()
    return
  }
  fullscreen.value = true
  await nextTick()
  try {
    dialog.showModal()
  } catch {
    fullscreen.value = false
    fullscreenError.value = 'The full screen viewer could not be opened.'
  }
}

async function onViewerClosed() {
  fullscreen.value = false
  await nextTick()
  fullscreenButton.value?.focus()
}

onBeforeUnmount(() => {
  if (viewerDialog.value?.open) viewerDialog.value.close()
})

const CONTROL = 'rounded border border-neutral-400 px-3 py-1.5 hover:bg-white/15 disabled:opacity-40'
</script>

<template>
  <dialog ref="viewerDialog" class="viewer-dialog" aria-label="Full screen photo carousel" @close="onViewerClosed" />
  <Teleport :to="viewerDialog ?? 'body'" :disabled="!fullscreen">
  <section
    aria-label="Photo carousel"
    tabindex="0"
    class="carousel flex flex-col overflow-hidden bg-neutral-950 text-neutral-50"
    :class="fullscreen ? 'h-full w-full' : 'mb-5 h-[min(72dvh,52rem)] min-h-72 rounded-lg'"
    @keydown="onKey"
  >
    <div v-if="photo" class="flex min-h-0 flex-1 items-center justify-center px-2 pt-2">
      <img
        :key="src"
        :src="src"
        :alt="photo.caption ?? 'Gallery photo'"
        :width="photo.w"
        :height="photo.h"
        class="h-full w-full object-contain"
        @load="onImageSettled"
        @error="onImageSettled"
      />
    </div>
    <div class="shrink-0 space-y-2 p-2 text-center text-sm">
      <p :aria-live="playing ? 'off' : 'polite'" aria-atomic="true" class="truncate px-2">
        {{ index + 1 }} of {{ photos.length }}<template v-if="photo?.caption"> · {{ photo.caption }}</template>
      </p>
      <div class="flex flex-wrap items-center justify-center gap-2">
        <button type="button" :class="CONTROL" :disabled="!canStep(-1)" @click="step(-1)">Previous</button>
        <button type="button" :class="CONTROL" :disabled="!canStep(1)" @click="step(1)">Next</button>
        <button type="button" :class="CONTROL" :disabled="!canPlay && !playing" @click="playing = !playing">
          {{ playing ? 'Pause' : 'Play slideshow' }}
        </button>
        <label class="flex items-center gap-1.5">
          <input v-model="loop" type="checkbox" />
          Loop
        </label>
        <label class="flex items-center gap-1.5">
          Delay (seconds)
          <input
            type="number"
            :min="CAROUSEL_DELAY.min"
            :max="CAROUSEL_DELAY.max"
            :value="ui.carouselDelay"
            class="w-16 rounded border border-neutral-400 bg-neutral-900 px-1 py-1"
            @change="setDelay"
          />
        </label>
        <button ref="fullscreenButton" type="button" :class="CONTROL" @click="toggleFullscreen">
          {{ fullscreen ? 'Exit full screen' : 'Full screen' }}
        </button>
      </div>
      <p v-if="fullscreenError" role="status">{{ fullscreenError }}</p>
    </div>
  </section>
  </Teleport>
</template>

<style scoped>
.viewer-dialog {
  position: fixed;
  inset: 0;
  margin: 0;
  padding: 0;
  border: 0;
  width: 100%;
  height: 100dvh;
  max-width: none;
  max-height: none;
  background: #0a0a0a;
}
</style>
