import type { Manifest } from '../types/manifest'

/**
 * Loads the manifest the Worker picked for the current session (public or one group set).
 * Set `runtimeConfig.public.manifestUrl` in nuxt.config.ts, default '/api/manifest'.
 * After login/logout call `refresh()` to get the other audience's manifest.
 *
 * Do not add `credentials: 'include'`: same-origin requests already send cookies, and a credentialed
 * cross-origin request is rejected by browsers when the server answers `Access-Control-Allow-Origin: *`
 * (which is how a public R2 bucket answers).
 */
export function useManifest() {
  const url = (useRuntimeConfig().public.manifestUrl as string | undefined) || '/api/manifest'
  return useAsyncData<Manifest>(
    'manifest',
    () => $fetch<Manifest>(url),
    { server: false, deep: false }, // SPA, and keep the large payload out of Vue's deep reactivity
  )
}