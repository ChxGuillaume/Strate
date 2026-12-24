<script setup lang="ts">
const props = defineProps<{ title: string, description?: string, db: string, series: { key: string, label: string, color: string }[], format: (v: number) => string, scale?: number }>()
const range = ref(86400)
const rows = ref<any[]>([])
const error = ref('')
async function load() {
  try {
    rows.value = await loadHistory(props.db, props.series.map(x => x.key), range.value, props.scale)
    error.value = ''
  } catch (e: any) {
    error.value = e.message
  }
}
watch([range, () => props.series.map(s => s.key).join()], load, { immediate: true })
</script>

<template>
  <Section :title="title" :description="description" wide>
    <template #actions><UTabs v-model="range" :items="RANGES" :content="false" size="xs" color="neutral" /></template>
    <p v-if="error" class="text-sm text-muted">{{ error }}</p>
    <p v-else-if="!rows.length" class="text-sm text-muted">The Freebox has no samples for this period.</p>
    <LineChart v-else :rows="rows" :series="series" :format="format" />
  </Section>
</template>
