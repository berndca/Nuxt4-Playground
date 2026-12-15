<script setup lang="ts">
import type { Tag, TagCategory } from '~/types/manifest'


const props = withDefaults(
  defineProps<{
    categories?: readonly TagCategory[]
    apiBase?: string
  }>(),
  {
    categories: () => TAG_CATEGORIES,
    apiBase: '/api/tags',
  }
)

const open = defineModel<boolean>('open', { default: false })

const emit = defineEmits<{
  changed: []
}>()

const toast = useToast()

const tags = ref<Tag[]>([])
const loading = ref(false)
const submitting = ref(false)
const errorMessage = ref<string | null>(null)

const searchQuery = ref('')
const selectedCategoryFilter = ref<string>('all')

const newName = ref('')
const newCategory = ref<TagCategory>(props.categories[0] ?? 'general')

const editingPk = ref<number | null>(null)
const editForm = reactive<{
  name: string
  slug: string
  category: TagCategory
}>({
  name: '',
  slug: '',
  category: 'general',
})

const categoryItems = computed(() =>
  props.categories.map((cat) => ({
    label: cat.charAt(0).toUpperCase() + cat.slice(1),
    value: cat,
  }))
)

const filterCategoryItems = computed(() => [
  { label: 'All Categories', value: 'all' },
  ...categoryItems.value,
])

watch(
  open,
  (isOpen) => {
    if (isOpen) {
      errorMessage.value = null
      cancelEdit()
      fetchTags()
    }
  },
  { immediate: true }
)

const filteredTags = computed(() => {
  return tags.value.filter((tag) => {
    const matchesCategory =
      selectedCategoryFilter.value === 'all' || tag.category === selectedCategoryFilter.value
    const q = searchQuery.value.trim().toLowerCase()
    const matchesSearch =
      !q || tag.name.toLowerCase().includes(q) || tag.slug.toLowerCase().includes(q)
    return matchesCategory && matchesSearch
  })
})

function extractError(err: any, fallback: string): string {
  return err?.data?.error || err?.message || fallback
}

async function fetchTags() {
  loading.value = true
  errorMessage.value = null
  try {
    tags.value = await $fetch<Tag[]>(props.apiBase)
  } catch (err) {
    errorMessage.value = extractError(err, 'Failed to load tags.')
  } finally {
    loading.value = false
  }
}

async function handleCreate() {
  const name = newName.value.trim()
  if (!name || submitting.value) return

  submitting.value = true
  errorMessage.value = null
  try {
    const created = await $fetch<Tag>(props.apiBase, {
      method: 'POST',
      body: {
        name,
        category: newCategory.value,
      },
    })
    tags.value.push(created)
    tags.value.sort((a, b) => a.name.localeCompare(b.name))
    newName.value = ''
    toast.add({ title: `Added tag "${created.name}"`, color: 'success' })
    emit('changed')
  } catch (err) {
    errorMessage.value = extractError(err, 'Failed to create tag.')
  } finally {
    submitting.value = false
  }
}

function startEdit(tag: Tag) {
  editingPk.value = tag.pk
  editForm.name = tag.name
  editForm.slug = tag.slug
  editForm.category = tag.category
  errorMessage.value = null
}

function cancelEdit() {
  editingPk.value = null
}

async function handleUpdate(pk: number) {
  if (!editForm.name.trim() || submitting.value) return

  submitting.value = true
  errorMessage.value = null
  try {
    const updated = await $fetch<Tag>(`${props.apiBase}/${pk}`, {
      method: 'PATCH',
      body: {
        name: editForm.name.trim(),
        slug: editForm.slug.trim(),
        category: editForm.category,
      },
    })
    const idx = tags.value.findIndex((t) => t.pk === pk)
    if (idx !== -1) {
      tags.value[idx] = updated
    }
    editingPk.value = null
    toast.add({ title: `Updated tag "${updated.name}"`, color: 'success' })
    emit('changed')
  } catch (err) {
    errorMessage.value = extractError(err, 'Failed to update tag.')
  } finally {
    submitting.value = false
  }
}

async function handleDelete(tag: Tag) {
  if (!confirm(`Delete tag "${tag.name}" (${tag.category})?`)) return

  errorMessage.value = null
  try {
    await $fetch(`${props.apiBase}/${tag.pk}`, {
      method: 'DELETE',
    })
    tags.value = tags.value.filter((t) => t.pk !== tag.pk)
    if (editingPk.value === tag.pk) {
      editingPk.value = null
    }
    toast.add({ title: `Deleted tag "${tag.name}"`, color: 'neutral' })
    emit('changed')
  } catch (err) {
    errorMessage.value = extractError(err, 'Failed to delete tag.')
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Manage Tags"
    description="Create, edit, or delete gallery tags across categories."
    :ui="{ content: 'sm:max-w-2xl' }"
  >
    <template #body>
      <div class="space-y-4">
        <!-- Error Alert -->
        <UAlert
          v-if="errorMessage"
          color="error"
          variant="subtle"
          icon="i-lucide-circle-alert"
          :title="errorMessage"
          :close="{ onClick: () => (errorMessage = null) }"
        />

        <!-- Create New Tag Form -->
        <form class="flex flex-col gap-2 sm:flex-row" @submit.prevent="handleCreate">
          <UInput
            v-model="newName"
            placeholder="New tag name..."
            class="flex-1"
            required
          />
          <USelect
            v-model="newCategory"
            :items="categoryItems"
            class="sm:w-40"
          />
          <UButton
            type="submit"
            icon="i-lucide-plus"
            :loading="submitting"
            :disabled="!newName.trim()"
          >
            Add Tag
          </UButton>
        </form>

        <USeparator />

        <!-- Search & Category Filter -->
        <div class="flex flex-col gap-2 sm:flex-row">
          <UInput
            v-model="searchQuery"
            icon="i-lucide-search"
            placeholder="Filter tags by name or slug..."
            class="flex-1"
          />
          <USelect
            v-model="selectedCategoryFilter"
            :items="filterCategoryItems"
            class="sm:w-44"
          />
        </div>

        <!-- Tag List -->
        <div class="max-h-80 overflow-y-auto pr-1">
          <div v-if="loading" class="space-y-2 py-4">
            <USkeleton v-for="i in 4" :key="i" class="h-10 w-full" />
          </div>

          <div
            v-else-if="filteredTags.length === 0"
            class="py-10 text-center text-sm text-muted"
          >
            No tags found matching your filter.
          </div>

          <ul v-else class="divide-y divide-default">
            <li
              v-for="tag in filteredTags"
              :key="tag.pk"
              class="flex flex-col justify-between gap-2 py-2.5 sm:flex-row sm:items-center"
            >
              <!-- Inline Edit Mode -->
              <template v-if="editingPk === tag.pk">
                <div class="flex flex-1 flex-col gap-2 sm:flex-row">
                  <UInput
                    v-model="editForm.name"
                    size="sm"
                    placeholder="Name"
                    class="flex-1"
                  />
                  <UInput
                    v-model="editForm.slug"
                    size="sm"
                    placeholder="Slug"
                    class="flex-1 font-mono"
                  />
                  <USelect
                    v-model="editForm.category"
                    size="sm"
                    :items="categoryItems"
                    class="sm:w-32"
                  />
                </div>
                <div class="flex items-center gap-1.5">
                  <UButton
                    size="xs"
                    color="success"
                    icon="i-lucide-check"
                    :loading="submitting"
                    @click="handleUpdate(tag.pk)"
                  >
                    Save
                  </UButton>
                  <UButton
                    size="xs"
                    color="neutral"
                    variant="ghost"
                    icon="i-lucide-x"
                    @click="cancelEdit"
                  >
                    Cancel
                  </UButton>
                </div>
              </template>

              <!-- Display Mode -->
              <template v-else>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-medium">{{ tag.name }}</span>
                  <UBadge color="neutral" variant="soft" size="sm" class="font-mono">
                    {{ tag.slug }}
                  </UBadge>
                  <UBadge color="primary" variant="subtle" size="sm" class="capitalize">
                    {{ tag.category }}
                  </UBadge>
                </div>
                <div class="flex items-center gap-1">
                  <UButton
                    size="xs"
                    color="neutral"
                    variant="ghost"
                    icon="i-lucide-pencil"
                    aria-label="Edit tag"
                    @click="startEdit(tag)"
                  />
                  <UButton
                    size="xs"
                    color="error"
                    variant="ghost"
                    icon="i-lucide-trash-2"
                    aria-label="Delete tag"
                    @click="handleDelete(tag)"
                  />
                </div>
              </template>
            </li>
          </ul>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full items-center justify-between">
        <span class="text-xs text-muted">
          {{ filteredTags.length }} of {{ tags.length }} tags shown
        </span>
        <UButton color="neutral" variant="outline" @click="open = false">
          Done
        </UButton>
      </div>
    </template>
  </UModal>
</template>
