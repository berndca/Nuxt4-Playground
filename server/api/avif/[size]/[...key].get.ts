import { defineEventHandler, getRouterParam, createError, setHeader } from 'h3'
import { requireAuthEmail } from '../../../utils/auth'

const ALLOWED_SIZES = new Set(['533', '1065', '2160'])

export default defineEventHandler(async (event) => {
  const { PRIVATE_BUCKET } = event.context.cloudflare.env
  const size = getRouterParam(event, 'size')
  const key = getRouterParam(event, 'key')
  requireAuthEmail(event)

  if (!size || !ALLOWED_SIZES.has(size) || !key || key.includes('..')) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid image path' })
  }

  const object = await PRIVATE_BUCKET.get(`avif/${size}/${key}`)
  if (!object) {
    throw createError({ statusCode: 404, statusMessage: 'Photo not found' })
  }

  setHeader(event, 'Content-Type', 'image/avif')
  setHeader(event, 'Cache-Control', 'private, max-age=3600')
  return object.body
})

