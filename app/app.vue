<script setup lang="ts">
const runtimeConfig = useRuntimeConfig();
const colorMode = useColorMode();
const description =
  'A photo gallery with photos from the Canary Islands.';
const themeColor = computed(() => (colorMode.value === 'dark' ? '#121212' : '#fafafa'));

useHead({
  bodyAttrs: {
    class: 'bg-surface dark:bg-surface-dark text-black antialiased dark:text-white',
  },
  htmlAttrs: { lang: 'en' },
  link: [{ href: '/logo.svg', rel: 'icon', type: 'image/svg+xml' }],
  meta: [
    { content: themeColor, name: 'theme-color' },
    { content: 'cover', name: 'viewport-fit' },
  ],
  titleTemplate: title => (title ? `${title} · Bernds Photos` : 'Bernds Photos'),
});

useSeoMeta({
  description,
  ogDescription: description,
  ogSiteName: 'Bernds Photos',
  ogTitle: 'Bernds Photos',
  ogType: 'website',
  ogUrl: 'https://berndmeyer.com/',
});
</script>

<template>
  <div>
    <NuxtLayout>
      <NuxtPage keepalive />
    </NuxtLayout>
    <OfflineIndicator />
    <AppToaster />
  </div>
</template>
