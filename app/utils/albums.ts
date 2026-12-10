import type { Album, Tag } from '../types/manifest'
import type { Gallery, PhotoRec } from './normalize'
import { normalizeTerm } from './searchDocs'

export interface AlbumCard {
  album: Album
  cover: PhotoRec | null
  tags: Tag[]
}

/** Resolve album references once, before applying search terms. */
export function buildAlbumCards(gallery: Gallery): AlbumCard[] {
  const tagsById = new Map((gallery.manifest.tags ?? []).map(tag => [tag.pk, tag]))
  return gallery.manifest.albums.map(album => ({
    album,
    cover: (album.cover && gallery.photoById.get(album.cover))
      || album.photos.map(id => gallery.photoById.get(id)).find(Boolean)
      || null,
    tags: (album.tags ?? []).flatMap(id => {
      const tag = tagsById.get(id)
      return tag ? [tag] : []
    }),
  }))
}

/** Match every search term across title, description, and associated tag names. */
export function filterAlbumCards(cards: AlbumCard[], text: string): AlbumCard[] {
  const terms = normalizeTerm(text.trim()).split(/\s+/).filter(Boolean)
  if (!terms.length) return cards
  return cards.filter(({ album, tags }) => {
    const haystack = normalizeTerm([album.title, album.description ?? '', ...tags.map(tag => tag.name)].join(' '))
    return terms.every(term => haystack.includes(term))
  })
}
