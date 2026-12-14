import { defineEventHandler, getRouterParam, createError, setHeader, isError } from 'h3'
import { requireAuthEmail } from '../../../utils/auth'

const ALLOWED_SIZES = new Set(['533', '1065', '2160'])

export default defineEventHandler(async (event) => {
  // 1. Safely handle auth errors so they don't throw unhandled 500s
  try {
    requireAuthEmail(event)
  } catch (err) {
    if (isError(err)) throw err
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }

  const size = getRouterParam(event, 'size')
  const key = getRouterParam(event, 'key')

  if (!size || !ALLOWED_SIZES.has(size) || !key || key.includes('..')) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid image path' })
  }

  const bucket = event.context.cloudflare?.env?.PRIVATE_BUCKET
  if (!bucket) {
    throw createError({ statusCode: 500, statusMessage: 'Storage binding missing' })
  }

  // 2. Catch R2 network/binding errors cleanly
  let object
  try {
    object = await bucket.get(`avif/${size}/${key}`)
  } catch (err) {
    console.error(`R2 fetch failed for avif/${size}/${key}:`, err)
    throw createError({ statusCode: 502, statusMessage: 'Failed to retrieve image' })
  }

  if (!object || !object.body) {
    throw createError({ statusCode: 404, statusMessage: 'Photo not found' })
  }

  // 3. Set proper headers so the browser closes/reuses connections efficiently
  setHeader(event, 'Content-Type', object.httpMetadata?.contentType || 'image/avif')
  setHeader(event, 'Content-Length', object.size)
  setHeader(event, 'ETag', object.httpEtag)
  setHeader(event, 'Cache-Control', 'private, max-age=3600')

  return object.body
})
