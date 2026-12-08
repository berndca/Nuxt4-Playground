export default defineNuxtPlugin(() => {
  globalThis.$fetch = $fetch.create({
    onResponseError({ response }) {
      if (response.status === 401 || response.type === 'opaqueredirect') {
        window.location.reload()
      }
    }
  })
})
