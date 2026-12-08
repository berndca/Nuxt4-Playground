import type { Gallery } from './normalize'

/** What gets indexed per photo. Everything is resolved to plain text here. */
export interface SearchDoc {
  id: string
  caption: string
  desc: string    // free text and AI tags
  place: string   // whole location chain, e.g. 'Playa del Inglés Maspalomas Canarias Spain Europe'
  people: string  // people in the photo
  albums: string  // titles of the albums the photo is in
  camera: string  // camera model and photographer
}

/** Lowercase and strip diacritics so 'Münster', 'munster' and 'MUNSTER' all match. */
export function normalizeTerm(term: string): string {
  return term.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
}

export function buildSearchDocs(g: Gallery): SearchDoc[] {
  return g.photos.map(p => {
    const place = p.locChain.flatMap(id => {
      const l = g.locations.get(id)
      return l ? (l.familiar ? [l.familiar, l.name] : [l.name]) : []
    })
    const camera = [g.cameras.get(p.cam)?.model, p.owner !== undefined ? g.people.get(p.owner)?.name : undefined]
    return {
      id: p.id,
      caption: p.caption ?? '',
      desc: p.desc ?? '',
      place: place.join(' '),
      people: (p.people ?? []).map(id => g.people.get(id)?.name ?? '').join(' '),
      albums: (g.albumsOfPhoto.get(p.id) ?? []).map(id => g.albums.get(id)?.title ?? '').join(' '),
      camera: camera.filter(Boolean).join(' '),
    }
  })
}
