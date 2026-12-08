import type { H3Event } from 'h3'
import { getHeader, createError } from 'h3'

export function requireAuthEmail(event: H3Event): string {
  if (import.meta.dev) {
    return 'berndca@gmail.com'
  }

  const userEmail = getHeader(event, 'cf-access-authenticated-user-email')
  if (!userEmail) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }

  return userEmail.toLowerCase().trim()
}
