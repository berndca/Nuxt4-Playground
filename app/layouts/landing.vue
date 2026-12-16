<script setup lang="ts">
import { computed, ref } from 'vue'

const route = useRoute()
const colorMode = useColorMode()

const mobileMenuOpen = ref(false)
const nextMode = computed(() => (colorMode.value === 'dark' ? 'light' : 'dark'))

const navItems = [
  { label: 'Home', to: '/' },
  { label: 'Albums', to: '/album' },
  { label: 'Grid', to: '/photos?view=grid' },
  { label: 'Masonry', to: '/photos?view=masonry' },
  { label: 'Slideshow', to: '/photos?view=carousel' },
  { label: 'Filmstrip', to: '/photos?view=filmstrip' },
] as const

function isActive(to: string): boolean {
  if (to === '/') return route.path === '/'
  const [path, query] = to.split('?')
  if (route.path !== path) return false
  if (!query) return true
  const targetView = new URLSearchParams(query).get('view')
  return (route.query.view ?? 'grid') === targetView
}
</script>

<template>
  <div id="top" class="flex min-h-dvh flex-col bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface">
    <header class="sticky top-0 z-30 border-b border-light-outline-variant bg-light-surface dark:border-dark-outline-variant dark:bg-dark-surface">
      <div class="mx-auto flex h-16 max-w-7xl items-center justify-between gap-gutter-lg px-gutter-md md:px-page-margin">
        <NuxtLink to="/" class="flex shrink-0 items-baseline gap-gutter-md">
          <span
            data-design-text-token="title-lg"
            class="font-display text-title-lg tracking-tight text-light-on-surface uppercase dark:text-dark-on-surface"
          >
            Gran Canaria
          </span>
          <span
            data-design-text-token="label-md"
            class="hidden font-label text-label-md text-light-on-surface-variant uppercase sm:inline dark:text-dark-on-surface-variant"
          >
            Photo Archive
          </span>
        </NuxtLink>

        <nav aria-label="Primary navigation" class="hidden items-center gap-gutter-lg md:flex">
          <NuxtLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            :aria-current="isActive(item.to) ? 'page' : undefined"
            :class="[
              'py-gutter-xs font-label text-label-md uppercase transition-colors duration-state-change',
              isActive(item.to)
                ? 'border-b-2 border-light-primary text-light-primary dark:border-dark-primary dark:text-dark-primary'
                : 'text-light-on-surface-variant hover:text-light-primary dark:text-dark-on-surface-variant dark:hover:text-dark-primary',
            ]"
          >
            <span data-design-text-token="label-md">{{ item.label }}</span>
          </NuxtLink>
        </nav>

        <div class="flex shrink-0 items-center gap-gutter-sm">
          <NuxtLink
            to="/photos"
            data-component-id="button-with-icon"
            data-component-type="button"
            data-component-variant="with-icon"
            class="hidden items-center gap-gutter-sm rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-xs text-light-on-surface transition-colors duration-state-change ease-state-change hover:border-light-primary sm:inline-flex dark:border-dark-outline-variant dark:bg-dark-surface-container-low dark:text-dark-on-surface dark:hover:border-dark-primary"
          >
            <span class="material-symbols-outlined text-title-md" aria-hidden="true">grid_view</span>
            <span data-design-text-token="label-md" class="font-label text-label-md uppercase">All Photos</span>
          </NuxtLink>

          <button
            type="button"
            :aria-label="`Switch to ${nextMode} mode`"
            data-component-id="button-icon"
            data-component-type="button"
            data-component-variant="icon"
            class="inline-flex h-10 w-10 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface transition-colors duration-state-change ease-state-change hover:border-light-primary dark:border-dark-outline-variant dark:bg-dark-surface-container-low dark:text-dark-on-surface dark:hover:border-dark-primary"
            @click="colorMode.preference = nextMode"
          >
            <span class="material-symbols-outlined text-title-md" aria-hidden="true">
              {{ nextMode === 'dark' ? 'light_mode' : 'dark_mode' }}
            </span>
          </button>

          <!-- Mobile menu toggle -->
          <button
            type="button"
            aria-label="Toggle navigation menu"
            :aria-expanded="mobileMenuOpen"
            class="inline-flex h-10 w-10 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface transition-colors duration-state-change hover:border-light-primary md:hidden dark:border-dark-outline-variant dark:bg-dark-surface-container-low dark:text-dark-on-surface dark:hover:border-dark-primary"
            @click="mobileMenuOpen = !mobileMenuOpen"
          >
            <span class="material-symbols-outlined text-title-md" aria-hidden="true">
              {{ mobileMenuOpen ? 'close' : 'menu' }}
            </span>
          </button>
        </div>
      </div>

      <!-- Mobile navigation drawer -->
      <nav
        v-if="mobileMenuOpen"
        aria-label="Mobile navigation"
        class="border-t border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm md:hidden dark:border-dark-outline-variant dark:bg-dark-surface"
      >
        <div class="flex flex-col gap-gutter-xs">
          <NuxtLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            :aria-current="isActive(item.to) ? 'page' : undefined"
            :class="[
              'py-gutter-xs font-label text-label-md uppercase',
              isActive(item.to)
                ? 'text-light-primary dark:text-dark-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant',
            ]"
            @click="mobileMenuOpen = false"
          >
            {{ item.label }}
          </NuxtLink>
        </div>
      </nav>
    </header>
    <div class="flex-1">
      <slot />
    </div>
        <AppFooter />
  </div>
</template>
