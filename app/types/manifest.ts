// Mirrors what manifest_export.py writes. Keep in sync with SCHEMA_VERSION.

export type Visibility = 'public' | 'restricted'

export interface ImageConfig {
  public: string
  restricted?: string // absent in the public manifest
  variants: string[]  // e.g. ['thumb', 'medium', 'full_res']
  ext: string         // 'avif'
}

export interface PublicImageConfig extends Omit<ImageConfig, 'restricted'> {}

export interface Person {
  id: number
  name: string
}

export interface Camera {
  id: number
  model: string
  owner?: number // Person id; omitted if the exporter hides owners
}

export type LocationKind = 'continent' | 'country' | 'region' | 'province' | 'place' | 'island' | 'other'

export interface Location {
  id: number
  name: string
  familiar?: string
  kind?: LocationKind
  parent?: number
  lat?: number
  lon?: number
}

export const TAG_CATEGORIES = [
  'location',
  'activity',
  'subject',
  'trip',
  'date',
  'general',
] as const

export type TagCategory = (typeof TAG_CATEGORIES)[number]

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

export interface UserPermissions {
  email: string
  groups: string[]
}

interface PublicPhoto extends Omit<Photo, 'vis' | 'people' | 'cam' | 'created'| 'rating' > {
  vis: 'public'
}

interface PublicAlbum extends Omit<Album, 'vis' | 'photos'> {
  vis: 'public'
  photos: string[]
}

interface AlbumsAndPhotos {
  album: Album
  photos: Photo[]
}

interface AlbumPermissions {
  group: string
  albums: string[] // album ids
}

export interface PrivateManifest {
  schema: 1
  generated: string
  scope: "restricted"
  images: ImageConfig
  people: Person[]
  cameras: Camera[]
  locations: Location[]
  tags?: Tag[]
  userPermissions: UserPermissions[]
  permissions: AlbumPermissions[]
  albums: Record<string, AlbumsAndPhotos>
}

export interface PublicManifest {
  schema: 1
  generated: string
  scope: "public"
  images: PublicImageConfig
  people: []
  cameras: []
  locations: []
  tags?: Tag[]
  albums: PublicAlbum[]
  photos: PublicPhoto[]}

export interface Manifest {
  schema: 1
  generated: string
  user?: UserPermissions
  images: ImageConfig
  people: Person[]
  cameras: Camera[]
  locations: Location[]
  tags?: Tag[]
  albums: Album[]
  photos: Photo[]
}


export type UserGroupList = UserPermissions[];
