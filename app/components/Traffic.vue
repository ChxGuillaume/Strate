<script setup lang="ts">
const props = defineProps<{ line?: number }>()
const range = ref(86400)
const rows = ref<{ time: number, [key: string]: number }[]>([])
const week = ref<{ time: number, [key: string]: number }[]>([])
const error = ref('')
const FIELDS = ['rate_down', 'rate_up']
watch(range, async (seconds) => {
  const loaded = await loadHistory('net', FIELDS, seconds).then((r) => { error.value = ''; return r }, (e) => { error.value = e.message; return [] })
  if (range.value === seconds) rows.value = loaded
}, { immediate: true })
onMounted(async () => { week.value = await loadHistory('net', FIELDS, 604800).catch(() => []) })
const mean = (key: string) => rows.value.reduce((sum, r) => sum + (r[key] || 0), 0) / (rows.value.length || 1)
const span = computed(() => rows.value.length > 1 ? rows.value.at(-1)!.time - rows.value[0]!.time : 0)
const figures = computed(() => [
  { label: 'Fastest download', value: rate(Math.max(0, ...rows.value.map(r => r.rate_down || 0))), tone: 'var(--b3)' },
  { label: 'Downloaded', value: bytes(mean('rate_down') * span.value), tone: 'var(--b2)' },
  { label: 'Uploaded', value: bytes(mean('rate_up') * span.value), tone: 'var(--b2)' },
  { label: props.line ? `Average use of ${bits(props.line)}` : 'Average download', value: props.line ? `${(mean('rate_down') * 800 / props.line).toFixed(1)} %` : rate(mean('rate_down')), tone: 'var(--b1)' }
])
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const heat = computed(() => {
  const cells = Array.from({ length: 168 }, () => ({ sum: 0, n: 0 }))
  for (const r of week.value) {
    const when = new Date(r.time * 1000)
    const cell = cells[(when.getDay() + 6) % 7 * 24 + when.getHours()]!
    cell.sum += r.rate_down || 0
    cell.n++
  }
  const values = cells.map(c => c.n ? c.sum / c.n : null)
  const top = Math.max(1, ...values.map(v => v || 0))
  return values.map((v, i) => ({ title: `${DAYS[Math.floor(i / 24)]} ${toClock(i % 24 * 60)}, ${v == null ? 'no data' : rate(v)}`, tone: v == null ? 'transparent' : `var(--b${1 + Math.min(5, Math.floor(Math.sqrt(v / top) * 6))})` }))
})
</script>

<template>
  <Section title="Traffic" wide>
    <template #actions><UTabs v-model="range" :items="RANGES" :content="false" size="sm" /></template>
    <p v-if="error" role="alert" class="text-sm text-muted">{{ error }}</p>
    <p v-else-if="!rows.length" class="text-sm text-muted">The Freebox has no samples for this period.</p>
    <template v-else>
      <LineChart strata :rows="rows" :series="[{ key: 'rate_down', label: 'Download', color: 'var(--flow-down)' }]" :format="rate" :height="240" />
      <LineChart strata class="mt-6" :rows="rows" :series="[{ key: 'rate_up', label: 'Upload', color: 'var(--flow-up)' }]" :format="rate" :height="130" />
      <dl class="mt-8 grid grid-cols-2 overflow-hidden rounded-[1.75rem] lg:grid-cols-4"><div v-for="f in figures" :key="f.label" class="px-5 py-5 text-highlighted" :style="{ background: f.tone }"><dt class="text-sm">{{ f.label }}</dt><dd class="font-display text-3xl font-black tracking-tight tabular-nums">{{ f.value }}</dd></div></dl>
    </template>
  </Section>
  <Section v-if="week.length" title="Busiest hours this week" description="Average download speed for each hour. Brighter or stronger means busier." wide>
    <div class="grid grid-cols-[2.25rem_repeat(24,minmax(0,1fr))] items-center gap-px text-xs text-muted sm:gap-1" role="img" aria-label="Average download speed for each hour of the week">
      <template v-for="(day, d) in DAYS" :key="day"><span>{{ day }}</span><span v-for="h in 24" :key="h" class="h-7 rounded-[3px] ring ring-default/40 sm:rounded-md" :style="{ background: heat[d * 24 + h - 1]!.tone }" :title="heat[d * 24 + h - 1]!.title" /></template>
      <span /><span v-for="h in 24" :key="h" class="num whitespace-nowrap">{{ (h - 1) % 6 ? '' : `${h - 1}h` }}</span>
    </div>
  </Section>
</template>
