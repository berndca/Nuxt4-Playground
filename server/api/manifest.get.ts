import { defineEventHandler, createError, setHeader } from 'h3'
import type { Manifest } from '../../app/types/manifest'
import { requireAuthEmail } from '../utils/auth'

// Supports either { "user@example.com": ["family", "vip"] }
// or { "users": { "user@example.com": ["family", "vip"] } }
type UsersConfig = Record<string, string[]> | { users: Record<string, string[]> }

/**
 * Merges a list of partial/group manifests into a single normalized Manifest.
 * Deduplicates collections by ID/key so overlapping photos, albums, people,
 * locations, and cameras across permission groups do not duplicate in the UI.
 */
function mergeManifests(manifests: Manifest[]): Manifest {
  const base = structuredClone(manifests[0]!)

  // Track seen IDs for array-based collections (if your Manifest uses arrays)
  const mergeById = <T extends { id: string | number }>(target: T[], incoming: T[] = []) => {
    const map = new Map(target.map(item => [item.id, item]))
    for (const item of incoming) {
      map.set(item.id, item)
    }
    return Array.from(map.values())
  }

  for (const next of manifests.slice(1)) {
    if (Array.isArray(base.photos) && Array.isArray(next.photos)) {
      base.photos = mergeById(base.photos, next.photos)
    }
    if (Array.isArray(base.albums) && Array.isArray(next.albums)) {
      base.albums = mergeById(base.albums, next.albums)
    } else if (base.albums && next.albums && typeof base.albums === 'object') {
      base.albums = { ...base.albums, ...next.albums }
    }
    if (Array.isArray(base.locations) && Array.isArray(next.locations)) {
      base.locations = mergeById(base.locations, next.locations)
    } else if (base.locations && next.locations && typeof base.locations === 'object') {
      base.locations = { ...base.locations, ...next.locations }
    }
    if (Array.isArray(base.people) && Array.isArray(next.people)) {
      base.people = mergeById(base.people, next.people)
    } else if (base.people && next.people && typeof base.people === 'object') {
      base.people = { ...base.people, ...next.people }
    }
    if (Array.isArray(base.cameras) && Array.isArray(next.cameras)) {
      base.cameras = mergeById(base.cameras, next.cameras)
    } else if (base.cameras && next.cameras && typeof base.cameras === 'object') {
      base.cameras = { ...base.cameras, ...next.cameras }
    }
  }

  return base
}

export default defineEventHandler(async (event): Promise<Manifest> => {
  const { PRIVATE_BUCKET } = event.context.cloudflare.env
const userEmail = requireAuthEmail(event)

  const usersObj = await PRIVATE_BUCKET.get('manifests/users.json')
  if (!usersObj) {
    throw createError({ statusCode: 500, statusMessage: 'Missing manifests/users.json' })
  }

  const usersRaw = await usersObj.json<Record<string, unknown>>()
  // Handle both { "berndca@gmail.com": ["g1"] } and { "users": { "berndca@gmail.com": ["g1"] } }
  const userMap = (
    usersRaw.users && typeof usersRaw.users === 'object' && !Array.isArray(usersRaw.users)
      ? usersRaw.users
      : usersRaw
  ) as Record<string, string[]>

  // Case-insensitive email lookup
  const matchedKey = Object.keys(userMap).find(
    k => k.toLowerCase().trim() === userEmail.toLowerCase().trim()
  )
  const groups = matchedKey ? userMap[matchedKey] ?? [] : []

  if (groups.length === 0) {
    throw createError({
      statusCode: 403,
      statusMessage: `No groups matched for "${userEmail}". Keys in users.json: ${Object.keys(userMap).join(', ')}`
    })
  }

  const [richPublicObj, ...groupObjs] = await Promise.all([
    PRIVATE_BUCKET.get('manifests/public.json'),
    ...groups.map(group => PRIVATE_BUCKET.get(`manifests/${group}.json`)),
  ])

  if (!richPublicObj) {
    throw createError({ statusCode: 500, statusMessage: 'Missing private manifests/public.json' })
  }

  // Fail loudly if any permitted group manifest is missing at manifests/<group>.json
  groupObjs.forEach((obj, idx) => {
    if (!obj) {
      throw createError({
        statusCode: 500,
        statusMessage: `Missing group manifest at manifests/${groups[idx]}.json`
      })
    }
  })

  const richPublic = await richPublicObj.json<Manifest>()
  const groupManifests = await Promise.all(
    groupObjs.map(obj => obj!.json<Manifest>())
  )

  setHeader(event, 'Cache-Control', 'private, no-store')
  setHeader(event, 'X-Debug-User', userEmail)
  setHeader(event, 'X-Debug-Groups', groups.join(','))

  return mergeManifests([richPublic, ...groupManifests])
})

