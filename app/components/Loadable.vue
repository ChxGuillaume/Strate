<script setup lang="ts">
const props = defineProps<{ q: { data: any, error: any, refresh: () => any }, empty?: string }>()
const isEmpty = computed(() => props.q.data == null || (Array.isArray(props.q.data) && !props.q.data.length))
const settled = computed(() => props.q.data !== undefined)
</script>

<template>
  <div v-if="q.error && !q.data" class="loadable flex items-center justify-between gap-4 rounded-md bg-elevated px-4 py-3 text-sm">
    <span class="flex items-center gap-2 text-toned"><UIcon name="i-lucide-triangle-alert" class="size-4 shrink-0 text-warning" />{{ q.error.cause?.message || q.error.message }}</span>
    <UButton size="xs" color="neutral" variant="outline" label="Try again" @click="q.refresh()" />
  </div>
  <div v-else-if="!settled" class="loadable space-y-3" aria-busy="true">
    <USkeleton class="h-5 w-2/3" /><USkeleton class="h-5 w-1/2" />
  </div>
  <p v-else-if="isEmpty" class="loadable text-sm text-muted">{{ empty || 'Nothing here yet.' }}</p>
  <slot v-else :data="q.data" />
</template>
