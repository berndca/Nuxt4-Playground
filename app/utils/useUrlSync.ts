import { watch } from 'vue'
import { watchDebounced } from '@vueuse/core'
import { useUiStore } from '../stores/ui'
import { locationKey, locationToState, stateKey, stateToLocation } from '../utils/urlState'

export function useUrlSync() {
  const route = useRoute()
  const router = useRouter()
  const ui = useUiStore()

  const fromRoute = () => locationToState(route.query)

  // Hydrate store immediately on initial load / bookmarked URL
  ui.applyShareable(fromRoute())

  // URL -> Store (Back/Forward buttons or external link clicks)
  watch(
    () => route.query,
    () => {
      const incoming = fromRoute()
      if (stateKey(incoming) !== stateKey(ui.shareable)) {
        ui.applyShareable(incoming)
      }
    },
  )

  // Store -> URL (Push discrete view/photo/filter changes; replace only when search text changes)
  watchDebounced(
    () => ui.shareable,
    (state, prevState) => {
      const query = stateToLocation(state)
      const current = stateToLocation(fromRoute())
      if (locationKey(query) === locationKey(current)) return

      const onlyTextChanged =
        prevState !== undefined &&
        state.text !== prevState.text &&
        state.view === prevState.view &&
        state.photoId === prevState.photoId &&
        state.groupBy === prevState.groupBy &&
        state.sort === prevState.sort &&
        state.recursive === prevState.recursive &&
        JSON.stringify(state.filters) === JSON.stringify(prevState.filters)

      void router[onlyTextChanged ? 'replace' : 'push']({ query })
    },
    { debounce: 150, maxWait: 600 },
  )
}
