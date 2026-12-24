<script setup lang="ts">
const props = defineProps<{ feed: any }>()
const act = useAct()
const base = computed(() => `/downloads/feeds/${props.feed.id}`)
const q = useFbx<any[]>(() => `${base.value}/items/`)
const run = (path: string, message: string, method: 'POST' | 'PUT' = 'POST', body?: Dict) => act(() => fbx(base.value + path, { method, body }), message).then(q.refresh)
</script>

<template>
  <Section :title="feed.title || feed.url" wide>
    <template #actions><UButton size="sm" color="neutral" variant="outline" label="Check now" @click="run('/fetch', 'Checking feed')" /><UButton size="sm" color="neutral" variant="outline" label="Mark all as read" @click="run('/items/mark_all_as_read', 'Marked as read')" /></template>
    <Loadable :q="q">
      <ul class="divide-y divide-default text-sm">
        <li v-for="i in q.data" :key="i.id" class="flex items-center justify-between gap-4 py-2">
          <span class="min-w-0"><span class="block truncate" :class="i.is_read ? 'text-muted' : 'font-medium text-highlighted'">{{ i.title }}</span><span class="text-xs text-muted">{{ date(i.pub_ts) }}</span></span>
          <span class="flex shrink-0 gap-1"><UButton v-if="!i.is_read" size="sm" color="neutral" variant="ghost" label="Mark as read" @click="run(`/items/${i.id}`, 'Marked as read', 'PUT', { is_read: true })" /><UButton size="sm" color="neutral" variant="ghost" icon="i-lucide-download" aria-label="Download" @click="run(`/items/${i.id}/download`, 'Download added')" /></span>
        </li>
      </ul>
    </Loadable>
  </Section>
</template>
