import { defineEventHandler, createError, setHeader } from 'h3'
import type {
  Album,
  Manifest,
  Photo,
  PrivateManifest,
  UserPermissions,
} from '../../app/types/manifest'
import { requireAuthEmail } from '../utils/auth'

export default defineEventHandler(async (event): Promise<Manifest> => {
  const { PRIVATE_BUCKET } = event.context.cloudflare.env
  const userEmail = requireAuthEmail(event)

  const privateObj = await PRIVATE_BUCKET.get('manifests/private.json')
  if (!privateObj) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Missing manifests/private.json',
    })
  }

  // Reading as text + JSON.parse avoids stream/content-encoding quirks in Wrangler's remote R2 proxy
  const rawText = await privateObj.text()
  const rawManifest = JSON.parse(rawText) as PrivateManifest

  // 1. Look up user groups in userPermissions (default to ["PUBLIC"] if none found)
  const normalizedEmail = userEmail.toLowerCase().trim()
  const matchedUser = rawManifest.userPermissions.find(
    (u) => u.email.toLowerCase().trim() === normalizedEmail
  )

  const groups =
    matchedUser && matchedUser.groups.length > 0
      ? matchedUser.groups
      : ['PUBLIC']

  const user: UserPermissions = {
    email: userEmail,
    groups,
  }

  // 2. Look up allowed album IDs for the user's groups in permissions
  const allowedAlbumIds = new Set<string>()
  for (const perm of rawManifest.permissions) {
    if (groups.includes(perm.group)) {
      for (const albumId of perm.albums) {
        allowedAlbumIds.add(albumId)
      }
    }
  }

  // 3. Collect permitted albums and deduplicate photos into a single array
  const albums: Album[] = []
  const photosMap = new Map<string, Photo>()

  for (const albumId of allowedAlbumIds) {
    const entry = rawManifest.albums[albumId]
    if (!entry) continue

    albums.push(entry.album)

    for (const photo of entry.photos) {
      if (!photosMap.has(photo.id)) {
        photosMap.set(photo.id, photo)
      }
    }
  }

  // Keep album.related consistent with albums actually present in the output manifest
  const accessibleAlbumIds = new Set(albums.map((a) => a.id))
  for (const album of albums) {
    if (album.related) {
      album.related = album.related.filter((id) => accessibleAlbumIds.has(id))
    }
  }

  // 4. Set response and debug headers (matching original)
  setHeader(event, 'Cache-Control', 'private, no-store')
  setHeader(event, 'X-Debug-User', userEmail)
  setHeader(event, 'X-Debug-Groups', groups.join(','))

  // 5. Discard userPermissions, permissions, scope, and raw albums map; return Manifest
  const {
    userPermissions: _userPermissions,
    permissions: _permissions,
    albums: _albumsMap,
    scope: _scope,
    ...baseManifest
  } = rawManifest

  return {
    ...baseManifest,
    user,
    albums,
    photos: Array.from(photosMap.values()),
  }
})
