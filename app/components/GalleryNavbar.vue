<script setup lang="ts">
import { computed } from 'vue'
import type { DropdownMenuItem  } from '@nuxt/ui'
import type { SortMode } from '../utils/query'
import { useUiStore } from '../stores/ui'
import { GROUP_BYS, type GroupBy } from '../utils/group'

const props = defineProps<{
  view: 'grid' | 'masonry' | 'carousel' | 'albums'
  filtersOpen: boolean
  filterCount: number
  detailsOpen: boolean
}>()

const router = useRouter()

function selectView(value: (typeof viewOptions)[number]['value']) {
  if (value === 'albums') {
    void router.push('/album')
    return
  }
  ui.setView(value)
  if (props.view === 'albums') {
    void router.push('/')
  }
}

function goHome() {
  if (props.view === 'albums') {
    ui.setText('')
  }
  void router.push('/')
}

defineEmits<{ toggleFilters: []; toggleDetails: [] }>()

interface ToolbarMenu {
  key: string
  label: string
  current: string
  items: DropdownMenuItem[]
}

const menus = computed<ToolbarMenu[]>(() => [
  {
    key: 'views',
    label: 'Views',
    current: viewOptions.find(option => option.value === props.view)?.short ?? '',
    items: viewOptions.map(option => ({
      label: option.label,
      type: 'checkbox' as const,
      checked: option.value === props.view,
      onSelect: () => selectView(option.value),
    })),
  },
  ...(props.view === 'albums'
    ? []
    : [
        {
          key: 'sort',
          label: 'Sort',
          current: sortOptions.find(option => option.value === sortValue.value)?.short ?? '',
          items: sortOptions
            .filter(option => option.value !== 'album' || ui.albumId !== null)
            .map(option => ({
              label: option.label,
              type: 'checkbox' as const,
              checked: option.value === sortValue.value,
              onSelect: () => ui.setSort(option.value),
            })),
        },
        {
          key: 'group',
          label: 'Order by',
          current: GROUP_LABELS[ui.groupBy],
          items: GROUP_BYS.map(group => ({
            label: GROUP_LABELS[group],
            type: 'checkbox' as const,
            checked: group === ui.groupBy,
            onSelect: () => ui.setGroupBy(group),
          })),
        },
      ]),
])

const ui = useUiStore()
const colorMode = useColorMode()
const nextMode = computed(() => colorMode.value === 'dark' ? 'light' : 'dark')
const themeLabel = computed(() => `Switch to ${nextMode.value} mode`)

const GROUP_LABELS: Record<GroupBy, string> = {
  none: 'None', day: 'Day', week: 'Week', month: 'Month', year: 'Year',
  author: 'Photographer', camera: 'Camera',
  continent: 'Continent', country: 'Country', region: 'Region', province: 'Province', place: 'Place',
}



const FIELD = 'min-h-11 min-w-0 rounded-md border border-neutral-200 bg-neutral-50 text-base text-neutral-900 focus-visible:outline-2 focus-visible:outline-primary md:min-h-9 md:text-sm dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100'
const ICON_BUTTON = 'relative inline-grid size-11 shrink-0 place-items-center rounded-md text-neutral-600 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-primary aria-expanded:bg-blue-50 aria-expanded:text-blue-700 md:size-9 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:aria-expanded:bg-blue-950 dark:aria-expanded:text-blue-200'

const inputValue = (event: Event) => (event.target as HTMLInputElement | HTMLSelectElement).value

const viewOptions = [
  { value: 'grid', label: 'Square grid', short: 'Grid' },
  { value: 'masonry', label: 'Masonry', short: 'Masonry' },
  { value: 'carousel', label: 'Carousel', short: 'Carousel' },
  { value: 'albums', label: 'Album View', short: 'Albums' },
] as const
const sortOptions: { value: SortMode; label: string; short: string }[] = [
  { value: 'album', label: 'Album order', short: 'Album' },
  { value: 'date-asc', label: 'Oldest first', short: 'Oldest' },
  { value: 'date-desc', label: 'Newest first', short: 'Newest' },
]
const sortValue = computed(() => ui.albumId === null && ui.sort === 'album' ? 'date-asc' : ui.sort)
// const menuItems = computed<NavigationMenuItem[]>(() => [
//   {
//     label: 'Views',
//     current: viewOptions.find(option => option.value === props.view)?.short ?? '',
//     children: viewOptions.map(option => ({
//       label: option.label, 'aria-pressed': option.value === props.view,
//       class: option.value === props.view ? 'rounded-md bg-neutral-100 dark:bg-neutral-800' : '',
//       onSelect: () => ui.setView(option.value),
//     })),
//   },
//   ...(props.view === 'albums' ? [] : [{
//     label: 'Sort',
//     current: sortOptions.find(option => option.value === sortValue.value)?.short ?? '',
//     children: sortOptions.filter(option => option.value !== 'album' || ui.albumId !== null).map(option => ({
//       label: option.label, 'aria-pressed': option.value === sortValue.value,
//       class: option.value === sortValue.value ? 'rounded-md bg-neutral-100 dark:bg-neutral-800' : '',
//       onSelect: () => ui.setSort(option.value),
//     })),
//   },
//   {
//     label: 'Order by',
//     current: GROUP_LABELS[ui.groupBy],
//     children: GROUP_BYS.map(group => ({
//       label: GROUP_LABELS[group], 'aria-pressed': group === ui.groupBy,
//       class: group === ui.groupBy ? 'rounded-md bg-neutral-100 dark:bg-neutral-800' : '',
//       onSelect: () => ui.setGroupBy(group),
//     })),
//   }]),
// ])
</script>

<template>
  <nav
    aria-label="Gallery navigation"
    class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-neutral-200 px-3 py-2 xl:grid-cols-[auto_minmax(0,1fr)_auto] xl:gap-x-4 dark:border-neutral-800"
  >
    <button
      type="button"
      class="flex min-h-11 min-w-0 items-center gap-2 rounded-md text-left font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-primary"
      @click="goHome"
    >
      <img src="/logo.svg" alt="" class="size-9 shrink-0" />
      <span class="truncate">Bernd's Gallery</span>
    </button>

    <div class="col-start-2 row-start-1 flex items-center gap-0.5 xl:col-start-3">
      <button
        v-if="view !== 'albums'"
        type="button"
        :class="ICON_BUTTON"
        :aria-label="filterCount ? `Filters, ${filterCount} active` : 'Filters'"
        :aria-expanded="filtersOpen"
        title="Filters"
        @click="$emit('toggleFilters')"
      >
        <AppIcon name="sliders-horizontal" class="size-5" />
        <span v-if="filterCount" aria-hidden="true" class="absolute top-1 right-0.5 rounded-full bg-primary px-1 text-[0.625rem] text-white">{{ filterCount }}</span>
      </button>
      <button
        v-if="view !== 'carousel' && view !== 'albums'"
        type="button"
        :class="ICON_BUTTON"
        aria-label="Details"
        :aria-expanded="detailsOpen"
        title="Details"
        @click="$emit('toggleDetails')"
      >
        <AppIcon name="panel-right" class="size-5" />
      </button>
      <span v-else aria-hidden="true" class="hidden size-9 shrink-0 lg:block" />
      <button
        type="button"
        :class="ICON_BUTTON"
        :aria-label="themeLabel"
        :title="themeLabel"
        @click="colorMode.preference = nextMode"
      >
        <AppIcon :name="nextMode === 'dark' ? 'moon' : 'sun'" class="size-5" />
      </button>
    </div>

    <div class="col-span-2 grid min-w-0 grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap xl:col-span-1 xl:col-start-2 xl:row-start-1">
      <div class="col-span-2 flex min-w-0 justify-center sm:min-w-48 sm:flex-1 sm:px-3 xl:px-6">
        <label class="relative w-full max-w-xl min-w-0">
          <span class="sr-only">{{ view === 'albums' ? 'Search albums' : 'Search photos' }}</span>
          <AppIcon name="search" class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-neutral-500" />
          <input
            type="search"
            :placeholder="view === 'albums' ? 'Search albums…' : 'Search photos…'"
            :class="[FIELD, 'w-full py-1.5 pr-2 pl-8']"
            :value="ui.text"
            @input="ui.setText(inputValue($event))"
          />
        </label>
      </div>
      <div
        role="group"
        aria-label="Views, sort, and order by"
        class="col-span-2 flex w-full items-center gap-1 sm:w-auto sm:shrink-0"
      >
        <UDropdownMenu
          v-for="menu in menus"
          :key="menu.key"
          :items="menu.items"
          :content="{ align: 'start', sideOffset: 4 }"
          :ui="{
            content: 'w-44',
            item: 'min-h-11 items-center md:min-h-9',
          }"
        >
          <button
            type="button"
            class="flex min-h-11 flex-1 items-center justify-between gap-2 rounded-md px-2.5 py-1 text-left text-neutral-900 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-primary sm:flex-none md:min-h-9 dark:text-neutral-100 dark:hover:bg-neutral-800"
          >
            <span class="flex flex-col items-start leading-none">
              <span class="text-[0.6875rem] font-normal text-neutral-500 dark:text-neutral-400">{{ menu.label }}</span>
              <span class="mt-0.5 text-sm font-medium">{{ menu.current }}</span>
            </span>
            <AppIcon name="chevron-down" class="size-4 shrink-0 text-neutral-500" />
          </button>
        </UDropdownMenu>
      </div>

      <label
        class="col-span-2 min-h-11 min-w-0 items-center gap-2 px-1 text-xs text-neutral-600 sm:col-span-1 md:min-h-9 dark:text-neutral-300"
        :class="view === 'carousel' || view === 'albums' ? 'hidden lg:invisible lg:flex' : 'flex'"
      >
        Zoom
        <input class="min-w-0 sm:w-20" type="range" min="1" max="6" step="1" :value="ui.tileZoom" @input="ui.updatePrefs({ tileZoom: Number(inputValue($event)) })" />
      </label>
    </div>
  </nav>
</template>
