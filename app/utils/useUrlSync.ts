import { watch } from 'vue'
import { watchDebounced } from '@vueuse/core'
import { useUiStore } from '../stores/ui'
import { locationKey, locationToState, stateKey, stateToLocation } from '../utils/urlState'

/**
 * Keeps the UI store query parameters and the URL query string in step.
 * Route paths (/, /album, /album/:id) are owned directly by Nuxt's file-based router.
 */
export function useUrlSync() {
  const route = useRoute()
  const router = useRouter()
  const ui = useUiStore()

  const fromRoute = () => locationToState(route.query)

  ui.applyShareable(fromRoute())

  watch(
    () => route.query,
    () => {
      const incoming = fromRoute()
      if (stateKey(incoming) !== stateKey(ui.shareable)) ui.applyShareable(incoming)
    },
  )

  watchDebounced(
    () => ui.shareable,
    state => {
      const query = stateToLocation(state)
      const current = stateToLocation(fromRoute())
      if (locationKey(query) === locationKey(current)) return
      void router.replace({ query })
    },
    { debounce: 150, maxWait: 600 },
  )
}
