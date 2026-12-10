// Mirrors what manifest_export.py writes. Keep in sync with SCHEMA_VERSION.

export type Visibility = 'public' | 'restricted'

export interface ImageConfig {
  public: string
  restricted?: string // absent in the public manifest
  variants: string[]  // e.g. ['thumb', 'medium', 'full_res']
  ext: string         // 'avif'
}

export interface Person {
  id: number
  name: string
}

export interface Camera {
  id: number
  model: string
  owner?: number // Person id; omitted if the exporter hides owners
}

export type LocationKind = 'continent' | 'country' | 'region' | 'admin2' | 'place' | 'poi'

export interface Location {
  id: number
  name: string
  familiar?: string
  kind?: LocationKind
  parent?: number
  lat?: number
  lon?: number
}

export type TagCategory =
  | 'location'
  | 'activity'
  | 'subject'
  | 'trip'
  | 'general'

export interface Tag {
  pk: number
  name: string
  slug: string
  category: TagCategory
}

export interface Album {
  id: string
  title: string
  comment?: string
  description?: string
  cover?: string        // photo id, only present if that photo is in the manifest
  vis: Visibility
  photos: string[]      // photo ids in album order
  related?: string[]     // album ids, only present if those albums are in the manifest
  tags?: number[]         // tag pks
}

export interface Photo {
  id: string
  w: number
  h: number
  created: string // 'YYYY-MM-DDTHH:mm:ss', local time of the shot, NO timezone
  caption?: string
  desc?: string   // free text + AI tags
  lat?: number
  lon?: number
  loc?: number
  cam: number
  rating: number
  focal?: [number, number] // 0..1 fractions of width/height
  vis: Visibility
  rev: number              // modified, epoch seconds (cache buster)
  people?: number[]        // restricted manifests only
  sizes?: number // how many image sizes exist (first N of images.variants); absent = all
  }

export interface Manifest {
  schema: 1
  generated: string
  scope: Visibility
  images: ImageConfig
  people: Person[]
  cameras: Camera[]
  locations: Location[]
  tags?: Tag[]
  albums: Album[]
  photos: Photo[] // ordered by created
}
