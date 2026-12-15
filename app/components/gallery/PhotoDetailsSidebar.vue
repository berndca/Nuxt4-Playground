<script setup lang="ts">
import { computed } from 'vue'
import { formatCreated } from '../../utils/format'
import { imageUrl, previewVariant } from '../../utils/images'
import { locationLabel, type Gallery, type PhotoRec } from '../../utils/normalize'

const props = defineProps<{
  gallery: Gallery
  photo: PhotoRec | null
}>()

const emit = defineEmits<{
  selectAlbum: [id: string]
}>()

const detail = computed(() => {
  const g = props.gallery
  const p = props.photo
  if (!p) return null

  return {
    photo: p,
    src: imageUrl(g.manifest.images, p, previewVariant(g.manifest.images)),
    created: formatCreated(p.created),
    places: [...p.locChain].reverse().map(id => locationLabel(g.locations.get(id)!)),
    people: (p.people ?? []).map(id => g.people.get(id)?.name).filter((n): n is string => !!n),
    camera: g.cameras.get(p.cam)?.model ?? null,
    owner: p.owner !== undefined ? (g.people.get(p.owner)?.name ?? null) : null,
    albums: (g.albumsOfPhoto.get(p.id) ?? []).map(id => ({
      id,
      title: g.albums.get(id)?.title ?? id,
    })),
  }
})
</script>


<template>
  <aside
    class="w-full min-w-0 shrink-0 overflow-y-auto p-3 md:w-80 md:border-l md:border-neutral-200 dark:md:border-neutral-800"
    aria-label="Photo details"
  >
    <p v-if="!detail" class="text-sm text-neutral-500">Select a photo to see its details.</p>
    <div v-else class="space-y-3 text-sm">
      <img :src="detail.src" :alt="detail.photo.caption ?? ''" class="w-full rounded" />
      <h2 v-if="detail.photo.caption" class="text-base font-semibold">{{ detail.photo.caption }}</h2>
      <dl class="space-y-2">
        <div>
          <dt class="text-xs text-neutral-500">Taken</dt>
          <dd>{{ detail.created }}</dd>
        </div>
        <div v-if="detail.places.length">
          <dt class="text-xs text-neutral-500">Place</dt>
          <dd>{{ detail.places.join(' › ') }}</dd>
        </div>
        <div v-if="detail.people.length">
          <dt class="text-xs text-neutral-500">People</dt>
          <dd>{{ detail.people.join(', ') }}</dd>
        </div>
        <div v-if="detail.camera">
          <dt class="text-xs text-neutral-500">Camera</dt>
          <dd>{{ detail.camera }}<template v-if="detail.owner"> · {{ detail.owner }}</template></dd>
        </div>
        <div>
          <dt class="text-xs text-neutral-500">Size</dt>
          <dd>{{ detail.photo.w }} × {{ detail.photo.h }}</dd>
        </div>
        <div v-if="detail.albums.length">
          <dt class="text-xs text-neutral-500">Albums</dt>
          <dd class="flex flex-wrap gap-1">
            <button
              v-for="a in detail.albums"
              :key="a.id"
              type="button"
              class="rounded px-1.5 py-0.5 underline hover:bg-neutral-100 dark:hover:bg-neutral-800"
              @click="emit('selectAlbum', a.id)"
            >
              {{ a.title }}
            </button>
          </dd>
        </div>
        <div v-if="detail.photo.desc">
          <dt class="text-xs text-neutral-500">Description</dt>
          <dd class="wrap-break-word whitespace-pre-wrap">{{ detail.photo.desc }}</dd>
        </div>
      </dl>
    </div>
  </aside>
</template>
