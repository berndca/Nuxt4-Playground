import tailwindcss from '@tailwindcss/vite';

const isPublicBuild = process.env.NUXT_PUBLIC_IS_PRIVATE === 'false'

export default defineNuxtConfig({
  compatibilityDate: '2026-09-01',
  css: ['~/assets/css/main.css'],
  devtools: { enabled: true },
  ssr: false,
  nitro: {
    preset: isPublicBuild ? 'static' : 'cloudflare-module'
  },
  future: {
    compatibilityVersion: 5,
  },
  experimental: {
    // https://nuxt.com/blog/v4-5#%EF%B8%8F-forwarded-preload-hints-on-prefetch
    prefetchPreloadTags: true,
    early404: false
  },
  
  image: {
    domains: ['images.gr-assets.com', 's.gr-assets.com'],
    quality: 82,
  },
  modules: isPublicBuild ? ['@nuxt/image', '@nuxtjs/color-mode', '@nuxt/eslint', '@pinia/nuxt', '@vueuse/nuxt'] : 
      ['nitro-cloudflare-dev', '@nuxt/image', '@nuxtjs/color-mode', '@nuxt/eslint', '@pinia/nuxt', '@vueuse/nuxt'],
  runtimeConfig: { public: { 
    isPrivate: true,
    baseUrl: 'https://pub-79a214f2d3e8456ca7760f61da9e18ae.r2.dev/manifests',
    publicCdnUrl: 'https://pub-79a214f2d3e8456ca7760f61da9e18ae.r2.dev/avif',
    imageBaseUrl: isPublicBuild ? 'https://pub-79a214f2d3e8456ca7760f61da9e18ae.r2.dev/avif' : '/api/avif',
    manifestUrl: isPublicBuild ? 'https://pub-79a214f2d3e8456ca7760f61da9e18ae.r2.dev/manifests/public.json' : '/api/manifest'
   } 
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
