import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useLocalStorage } from '@vueuse/core'
import { mergeFilters, type Filters } from '../utils/filter'
import type { GroupBy } from '../utils/group'
import type { GalleryQuery, SortMode } from '../utils/query'
import { DEFAULT_PREFS, sanitizePrefs, type Prefs } from '../utils/prefs'
import { defaultState, type ShareableState, type ViewMode } from '../utils/urlState'

/**
 * All UI state. Two kinds:
 *  - shareable: query-mirrored view state (filters, view, selected photo ...). Mirrored to URL query params
 *    by useUrlSync(), while the active album comes from the route (/ vs /album/:id).
 *  - prefs: per-browser settings (tile zoom, slideshow delay, sidebar, slideshow meta). Kept in localStorage.
 */
export const useUiStore = defineStore('ui', () => {
  const d = defaultState()

  // ---- route-driven scope ------------------------------------------------
  const albumId = ref<string | null>(null)

  // ---- shareable query state ---------------------------------------------
  const recursive = ref(d.recursive)
  const text = ref(d.text)
  const filters = ref<Filters>({ ...d.filters })
  const groupBy = ref<GroupBy>(d.groupBy)
  const sort = ref<SortMode>(d.sort)
  const view = ref<ViewMode>(d.view)
  const photoId = ref<string | null>(d.photoId)

  const shareable = computed<ShareableState>(() => ({
    recursive: recursive.value,
    text: text.value,
    filters: filters.value,
    groupBy: groupBy.value,
    sort: sort.value,
    view: view.value,
    photoId: photoId.value,
  }))

  /** Input for useGallery(). */
  const query = computed<GalleryQuery>(() => ({
    albumId: albumId.value,
    recursive: recursive.value,
    filters: filters.value,
    text: text.value,
    groupBy: groupBy.value,
    sort: sort.value,
  }))

  const hasActiveFilters = computed(() => Object.keys(filters.value).length > 0)

  /** Replace all query-shareable state at once (used when URL query params change). */
  function applyShareable(s: ShareableState) {
    recursive.value = s.recursive
    text.value = s.text
    filters.value = { ...s.filters }
    groupBy.value = s.groupBy
    sort.value = s.sort
    view.value = s.view
    photoId.value = s.photoId
  }

  /** Set active album scope from the route (or null for "all photos"). Clears selected photo when switching albums. */
  function setAlbum(id: string | null) {
    if (id === albumId.value) return
    albumId.value = id
    photoId.value = null
  }
  function setRecursive(v: boolean) { recursive.value = v }
  function setText(v: string) { text.value = v }
  function setFilters(patch: Filters) { filters.value = mergeFilters(filters.value, patch) }
  function clearFilters() { filters.value = {} }
  function setGroupBy(v: GroupBy) { groupBy.value = v }
  function setSort(v: SortMode) { sort.value = v }
  function setView(v: ViewMode) { view.value = v }
  function selectPhoto(id: string | null) { photoId.value = id }

  // ---- per-browser preferences -------------------------------------------
  const prefs = useLocalStorage<Prefs>('gallery.prefs', DEFAULT_PREFS, { mergeDefaults: true })
  prefs.value = sanitizePrefs(prefs.value)

  const tileZoom = computed(() => prefs.value.tileZoom)
  const carouselDelay = computed(() => prefs.value.carouselDelay)
  const sidebarOpen = computed(() => prefs.value.sidebarOpen)
  const carouselMeta = computed(() => prefs.value.carouselMeta)

  function updatePrefs(patch: Partial<Prefs>) {
    prefs.value = sanitizePrefs({ ...prefs.value, ...patch })
  }
  function toggleSidebar() { updatePrefs({ sidebarOpen: !prefs.value.sidebarOpen }) }

  return {
    // shareable & route scope
    albumId, recursive, text, filters, groupBy, sort, view, photoId,
    shareable, query, hasActiveFilters,
    applyShareable, setAlbum, setRecursive, setText, setFilters, clearFilters,
    setGroupBy, setSort, setView, selectPhoto,
    // prefs
    prefs, tileZoom, carouselDelay, sidebarOpen, carouselMeta, updatePrefs, toggleSidebar,
  }
})
