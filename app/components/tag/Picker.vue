<script setup lang="ts">
import type { Tag, TagCategory } from '~/types/manifest'


const props = withDefaults(
  defineProps<{
    /** Default category assigned when quick-creating a tag inline */
    defaultCategory?: TagCategory
    /** Available categories passed down to the optional TagManagerModal */
    categories?: readonly TagCategory[]
    apiBase?: string
    placeholder?: string
    disabled?: boolean
  }>(),
  {
    defaultCategory: 'general',
    categories: () => TAG_CATEGORIES,
    apiBase: '/api/tags',
    placeholder: 'Search or select tags...',
    disabled: false,
  }
)


/** Binds directly to an array of Tag primary keys (e.g. album.tag_pks) */
const selectedPks = defineModel<number[]>({ default: () => [] })

const toast = useToast()
const isManagerOpen = ref(false)
const creating = ref(false)

const {
  data: allTags,
  status,
  refresh,
} = await useFetch<Tag[]>(props.apiBase, {
  default: () => [],
})

const selectItems = computed(() =>
  allTags.value.map((tag) => ({
    label: tag.name,
    value: tag.pk,
    category: tag.category,
    slug: tag.slug,
  }))
)

const selectedTags = computed(() => {
  const pkSet = new Set(selectedPks.value)
  return allTags.value.filter((tag) => pkSet.has(tag.pk))
})

function removeTag(pk: number) {
  selectedPks.value = selectedPks.value.filter((id) => id !== pk)
}

async function handleQuickCreate(name: string) {
  const trimmed = name.trim()
  if (!trimmed || creating.value) return

  creating.value = true
  try {
    const created = await $fetch<Tag>(props.apiBase, {
      method: 'POST',
      body: {
        name: trimmed,
        category: props.defaultCategory,
      },
    })
    allTags.value.push(created)
    allTags.value.sort((a, b) => a.name.localeCompare(b.name))

    if (!selectedPks.value.includes(created.pk)) {
      selectedPks.value = [...selectedPks.value, created.pk]
    }
    toast.add({ title: `Created & selected "${created.name}"`, color: 'success' })
  } catch (err: any) {
    toast.add({
      title: err?.data?.error || 'Failed to create tag',
      color: 'error',
    })
  } finally {
    creating.value = false
  }
}

async function onModalChanged() {
  await refresh()
  // Prune any selected PKs if those tags were deleted inside the modal
  const validPks = new Set(allTags.value.map((t) => t.pk))
  selectedPks.value = selectedPks.value.filter((pk) => validPks.has(pk))
}
</script>

<template>
  <div class="space-y-2.5">
    <!-- Multi-Select Dropdown + Manage Button -->
    <div class="flex items-center gap-2">
      <USelectMenu
        v-model="selectedPks"
        :items="selectItems"
        value-key="value"
        multiple
        :loading="status === 'pending' || creating"
        :disabled="disabled"
        :placeholder="placeholder"
        :create-item="{ position: 'bottom', when: 'empty' }"
        icon="i-lucide-tag"
        class="flex-1"
        @create="handleQuickCreate"
      >
        <template #item-label="{ item }">
          <div class="flex items-center gap-2">
            <span>{{ item.label }}</span>
            <UBadge color="neutral" variant="subtle" size="xs" class="capitalize">
              {{ item.category }}
            </UBadge>
          </div>
        </template>
      </USelectMenu>

      <UTooltip text="Manage all tags">
        <UButton
          type="button"
          color="neutral"
          variant="outline"
          icon="i-lucide-settings-2"
          aria-label="Manage tags"
          :disabled="disabled"
          @click="isManagerOpen = true"
        />
      </UTooltip>
    </div>

    <!-- Selected Tags Pills -->
    <div v-if="selectedTags.length > 0" class="flex flex-wrap gap-1.5">
      <UBadge
        v-for="tag in selectedTags"
        :key="tag.pk"
        color="primary"
        variant="subtle"
        size="md"
        class="gap-1.5 pr-1"
      >
        <span>{{ tag.name }}</span>
        <span class="text-[10px] opacity-70">({{ tag.category }})</span>
        <button
          type="button"
          class="rounded-full p-0.5 hover:bg-primary/20"
          :aria-label="`Remove ${tag.name}`"
          :disabled="disabled"
          @click="removeTag(tag.pk)"
        >
          <UIcon name="i-lucide-x" class="size-3" />
        </button>
      </UBadge>
    </div>

    <!-- Integrated Tag Manager Modal -->
    <TagManagerModal
      v-model:open="isManagerOpen"
      :categories="categories"
      :api-base="apiBase"
      @changed="onModalChanged"
    />
  </div>
</template>
