import { watch } from 'vue'
import { watchDebounced } from '@vueuse/core'
import { useUiStore } from '../stores/ui'
import { locationKey, locationToState, stateKey, stateToLocation } from '../utils/urlState'

/**
 * Keeps the UI store and the URL in step. Call once, in app.vue (or the single catch-all page).
 *
 *   URL -> store   on load, back/forward, pasted links
 *   store -> URL   whenever the shareable state changes (debounced, so typing in search is one history entry)
 *
 * Both directions compare canonical keys, so a change that came from the other side is recognized
 * and never echoed back (no loops). An album change is pushed (Back returns to the previous album);
 * every other change replaces the current entry (typing, filters, and the carousel advancing don't flood history).
 */
export function useUrlSync() {
  const route = useRoute()
  const router = useRouter()
  const ui = useUiStore()

  const fromRoute = () => locationToState(route.path, route.query)

  ui.applyShareable(fromRoute())

  watch(
    () => route.fullPath,
    () => {
      const incoming = fromRoute()
      if (stateKey(incoming) !== stateKey(ui.shareable)) ui.applyShareable(incoming)
    },
  )

  watchDebounced(
    () => ui.shareable,
    state => {
      const target = stateToLocation(state)
      const current = stateToLocation(fromRoute())
      if (locationKey(target) === locationKey(current)) return
      void router[target.path !== current.path ? 'push' : 'replace']({ path: target.path, query: target.query })
    },
    { debounce: 150, maxWait: 600 },
  )
}
