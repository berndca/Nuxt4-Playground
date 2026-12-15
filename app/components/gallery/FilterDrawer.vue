<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { dateRange, locationOptions, personOptions } from '../../utils/facets'
import type { Gallery } from '../../utils/normalize'

const props = defineProps<{
  gallery: Gallery | null
  isWide: boolean
  disabled?: boolean
  filteredCount: number
  scopeCount: number
  hasActiveFilters: boolean
  hasSearchText: boolean
}>()
// ...rest of script remains identical


const emit = defineEmits<{
  clearAll: []
}>()

const open = defineModel<boolean>('open', { default: false })
const dialogRef = ref<HTMLDialogElement>()

const locations = computed(() => (props.gallery ? locationOptions(props.gallery) : []))
const people = computed(() => (props.gallery ? personOptions(props.gallery) : []))
const range = computed(() => (props.gallery ? dateRange(props.gallery) : null))

function close() {
  dialogRef.value?.close()
  open.value = false
}

watch(
  [open, () => props.isWide, () => props.disabled],
  ([isOpen, wide, isDisabled]) => {
    if (isDisabled) {
      close()
      return
    }
    const dialog = dialogRef.value
    if (!dialog) return

    if (!wide && isOpen) {
      if (!dialog.open) dialog.showModal()
    } else if (dialog.open) {
      dialog.close()
    }
  },
)
</script>

<template>
  <!-- Desktop inline bar (teleported or rendered directly inside <header>) -->
  <section
    v-if="!disabled && isWide && open"
    aria-label="Photo filters"
    class="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
  >
    <GalleryFilterFields :locations="locations" :people="people" :range="range">
      <button
        v-if="hasActiveFilters"
        type="button"
        class="rounded px-1.5 py-0.5 underline hover:bg-neutral-100 dark:hover:bg-neutral-800"
        @click="emit('clearAll')"
      >
        {{ hasSearchText ? 'Clear search and filters' : 'Clear filters' }}
      </button>
    </GalleryFilterFields>
  </section>

  <!-- Mobile modal bottom sheet -->
  <dialog
    id="gallery-filters"
    ref="dialogRef"
    aria-labelledby="gallery-filters-title"
    class="fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none overflow-hidden rounded-t-2xl bg-white p-0 text-neutral-900 backdrop:bg-black/55 dark:bg-neutral-950 dark:text-neutral-100"
    @close="open = false"
    @click.self="close"
  >
    <div class="flex max-h-[85dvh] flex-col">
      <div class="flex shrink-0 items-center justify-between border-b border-neutral-200 px-4 py-1 dark:border-neutral-800">
        <div>
          <h2 id="gallery-filters-title">Filters</h2>
          <p aria-live="polite" class="text-xs text-neutral-600 dark:text-neutral-300">
            {{ filteredCount }} of {{ scopeCount }} photos
          </p>
        </div>
        <button
          type="button"
          aria-label="Close filters"
          autofocus
          class="grid size-11 place-items-center rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
          @click="close"
        >
          <AppIcon name="x" class="size-5" />
        </button>
      </div>
      <div class="grid min-h-0 grid-cols-2 gap-3 overflow-y-auto overscroll-contain p-4 text-sm">
        <GalleryFilterFields
          v-if="!isWide && open"
          :locations="locations"
          :people="people"
          :range="range"
          stacked
        />
      </div>
      <div class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-neutral-200 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-sm dark:border-neutral-800">
        <button
          type="button"
          :disabled="!hasActiveFilters"
          class="min-h-11 rounded px-2 underline disabled:opacity-50"
          @click="emit('clearAll')"
        >
          {{ hasSearchText ? 'Clear search and filters' : 'Clear filters' }}
        </button>
        <button type="button" class="min-h-11 rounded-lg bg-primary px-4 font-semibold text-white" @click="close">
          Done
        </button>
      </div>
    </div>
  </dialog>
</template>
