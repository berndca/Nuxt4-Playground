import { defineVitestConfig } from '@nuxt/test-utils/config'

export default defineVitestConfig({
  test: {
    environment: 'nuxt',
    hookTimeout: 60000, // 60 seconds for Nuxt to boot
    testTimeout: 30000,
    disableConsoleIntercept: true
  },
})
