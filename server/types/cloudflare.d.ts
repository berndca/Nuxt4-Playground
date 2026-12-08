/// <reference path="../../.nuxt/types/nitro-imports.d.ts" />
/// <reference path="../../worker-configuration.d.ts" />

declare module 'h3' {
  interface H3EventContext {
    userEmail: string
    cloudflare: {
      env: Cloudflare.Env & {
        PRIVATE_BUCKET: R2Bucket
      }
      context: ExecutionContext
    }
  }
}

export {}
