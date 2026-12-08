<script setup lang="ts">
import { computed } from 'vue'
import { useUiStore } from '../stores/ui'
import type { LocationOption, PersonOption } from '../utils/facets'
import { GROUP_BYS, type GroupBy } from '../utils/group'
import type { SortMode } from '../utils/query'

const props = defineProps<{
  locations: LocationOption[]
  people: PersonOption[]
  range: { min: string; max: string } | null
  showZoom: boolean
  stacked?: boolean
}>()

const ui = useUiStore()
const sortValue = computed(() => (ui.albumId === null && ui.sort === 'album' ? 'date-asc' : ui.sort))
const label = computed(() => props.stacked ? 'flex min-w-0 flex-col gap-1' : 'flex min-w-0 items-center gap-1.5')
const field = computed(() => [
  'min-w-0 rounded border border-neutral-300 bg-white px-2 py-1 dark:border-neutral-700 dark:bg-neutral-900',
  props.stacked && 'min-h-11 w-full text-base',
])

const GROUP_LABELS: Record<GroupBy, string> = {
  none: 'No grouping', day: 'Day', week: 'Week', month: 'Month', year: 'Year',
  author: 'Photographer', camera: 'Camera', continent: 'Continent', country: 'Country', region: 'Region', city: 'City',
}

const inputValue = (e: Event) => (e.target as HTMLInputElement | HTMLSelectElement).value
const onGroup = (e: Event) => ui.setGroupBy(inputValue(e) as GroupBy)
const onSort = (e: Event) => ui.setSort(inputValue(e) as SortMode)
const onZoom = (e: Event) => ui.updatePrefs({ tileZoom: Number(inputValue(e)) })
const onDateFrom = (e: Event) => ui.setFilters({ dateFrom: inputValue(e) || undefined })
const onDateTo = (e: Event) => ui.setFilters({ dateTo: inputValue(e) || undefined })
function onLocation(e: Event) {
  const value = inputValue(e)
  ui.setFilters({ locations: value ? [Number(value)] : undefined })
}
function togglePerson(id: number) {
  const current = ui.filters.people ?? []
  ui.setFilters({ people: current.includes(id) ? current.filter(x => x !== id) : [...current, id] })
}
</script>

<template>
  <label :class="label">
    Group by
    <select :class="field" :value="ui.groupBy" @change="onGroup">
      <option v-for="g in GROUP_BYS" :key="g" :value="g">{{ GROUP_LABELS[g] }}</option>
    </select>
  </label>
  <label :class="label">
    Sort
    <select :class="field" :value="sortValue" @change="onSort">
      <option v-if="ui.albumId !== null" value="album">Album order</option>
      <option value="date-asc">Oldest first</option>
      <option value="date-desc">Newest first</option>
    </select>
  </label>
  <label v-if="showZoom" :class="[label, stacked && 'col-span-2']">
    Zoom
    <input type="range" min="1" max="6" step="1" :value="ui.tileZoom" @input="onZoom" />
  </label>
  <label :class="label">
    From
    <input type="date" :class="field" :min="range?.min" :max="range?.max" :value="ui.filters.dateFrom ?? ''" @change="onDateFrom" />
  </label>
  <label :class="label">
    To
    <input type="date" :class="field" :min="range?.min" :max="range?.max" :value="ui.filters.dateTo ?? ''" @change="onDateTo" />
  </label>
  <label v-if="locations.length" :class="[label, stacked ? 'col-span-2' : 'max-w-full']">
    Place
    <select :class="[field, !stacked && 'max-w-72']" :value="ui.filters.locations?.[0] ?? ''" @change="onLocation">
      <option value="">Anywhere</option>
      <option v-for="l in locations" :key="l.id" :value="l.id">
        {{ '\u2003'.repeat(l.depth) }}{{ l.label }} ({{ l.count }})
      </option>
    </select>
  </label>
  <slot />
  <div v-if="people.length" :class="stacked ? 'col-span-2' : 'flex basis-full flex-wrap items-center gap-2'">
    <p class="text-neutral-600 dark:text-neutral-300">People</p>
    <div class="flex flex-wrap gap-2" :class="{ 'mt-2': stacked }">
      <button
        v-for="person in people"
        :key="person.id"
        type="button"
        :aria-pressed="ui.filters.people?.includes(person.id) ?? false"
        :class="[
          'max-w-full rounded-full border px-2.5 text-left wrap-anywhere',
          stacked ? 'min-h-11' : 'py-0.5 text-xs',
          ui.filters.people?.includes(person.id)
            ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900'
            : 'border-neutral-300 dark:border-neutral-700',
        ]"
        @click="togglePerson(person.id)"
      >
        {{ person.name }} <span class="opacity-60">{{ person.count }}</span>
      </button>
    </div>
  </div>
</template>
