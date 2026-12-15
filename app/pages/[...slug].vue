<script setup lang="ts">
const route = useRoute()

// Ensure SSR/Nitro returns an actual 404 HTTP status code
if (import.meta.server) {
  const event = useRequestEvent()
  if (event) setResponseStatus(event, 404)
}

useSeoMeta({
  title: 'Page Not Found',
  robots: 'noindex',
})
</script>

<template>
  <section class="grid flex-1 place-items-center p-6 text-center" aria-labelledby="not-found-title">
    <div class="max-w-md space-y-4">
      <p class="text-sm font-semibold tracking-wider text-neutral-500 uppercase">404</p>
      <h1 id="not-found-title" class="text-2xl font-semibold">Page not found</h1>
      <p class="text-sm text-neutral-600 dark:text-neutral-300">
        No gallery page exists at <code class="rounded bg-neutral-100 px-1.5 py-0.5 text-xs dark:bg-neutral-800">{{ route.path }}</code>.
      </p>
      <div class="flex flex-wrap items-center justify-center gap-2 pt-2 text-sm">
        <NuxtLink
          to="/"
          class="rounded-lg bg-primary px-4 py-2 font-semibold text-white hover:opacity-90"
        >
          All photos
        </NuxtLink>
        <NuxtLink
          to="/albums"
          class="rounded-lg border border-neutral-300 px-4 py-2 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          Browse albums
        </NuxtLink>
      </div>
    </div>
  </section>
</template>
