import { defineEventHandler } from 'h3'

export default defineEventHandler(async (event) => {
  const { R2_BUCKET } = event.context.cloudflare.env
  const userEmail = event.context.userEmail

  // Example: List files in R2
  const list = await R2_BUCKET.list()

  // Example: Call another internal Cloudflare Worker via Service Binding
  // const workerRes = await MY_WORKER.fetch(new Request('http://internal/status'))

  return {
    user: userEmail,
    files: list.objects.map(obj => obj.key)
  }
})
