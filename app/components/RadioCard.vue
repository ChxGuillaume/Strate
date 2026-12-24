<script setup lang="ts">
const props = defineProps<{ ap: any, twin?: boolean }>()
const emit = defineEmits<{ changed: [] }>()
const act = useAct()
const confirm = useConfirm()
const form = ref<Dict>({})
watch(() => props.ap, ap => form.value = clone(ap.config), { immediate: true })
const combos = useFbx<any[]>(() => `/wifi/ap/${props.ap.id}/allowed_channel_comb`)
const usage = useFbx<any[]>(() => `/wifi/ap/${props.ap.id}/channel_usage/`)
const neighbors = useFbx<any[]>(() => `/wifi/ap/${props.ap.id}/neighbors/`)
const survey = useFbx<any[]>(() => `/wifi/ap/${props.ap.id}/channel_survey_history/${Date.now() - Date.now() % 3600000 - 3600000}`)
const surveyRows = computed(() => (survey.data || []).map(s => ({ time: s.timestamp / 1000, busy: s.busy_percent, tx: s.tx_percent, rx: s.rx_bss_percent })))
const usable = computed(() => (combos.data || []).filter(c => !c.need_dfs || form.value.dfs_enabled))
const widths = computed(() => [...new Set(usable.value.map(c => String(c.channel_width)))].sort((a, b) => Number(a) - Number(b)).map(value => ({ value, label: `${value} MHz` })))
const channels = computed(() => [{ value: '0-0', label: 'Automatic' }, ...usable.value.filter(c => String(c.channel_width) === String(form.value.channel_width)).map(c => ({ value: `${c.primary}-${c.secondary}`, label: `${c.primary}${c.secondary ? ` + ${c.secondary}` : ''}${c.need_dfs ? ', shared with radar' : ''}${c.psc ? ', preferred' : ''}` }))])
const channel = computed({
  get: () => `${form.value.primary_channel}-${form.value.primary_channel ? form.value.secondary_channel : 0}`,
  set: value => [form.value.primary_channel, form.value.secondary_channel] = value.split('-').map(Number)
})
const flags = computed(() => ([['dfs_enabled', 'Use channels shared with radar (DFS)'], ['ht.ht_enabled', 'Wi-Fi 4 (802.11n)'], ['ht.ac_enabled', 'Wi-Fi 5 (802.11ac)'], ['he.enabled', 'Wi-Fi 6 (802.11ax)'], ['eht.enabled', 'Wi-Fi 7 (802.11be)']] as const).filter(([k]) => getPath(props.ap.config, k) !== undefined).map(([key, label]): Field => ({ key, label, type: 'switch' })))
const background = computed(() => {
  const layer = LAYERS.findIndex(l => l.link === props.ap.config.band)
  const fill = LAYERS[layer]?.fill || 'var(--b2)'
  return props.twin ? `color-mix(in srgb, ${fill}, ${LAYERS[layer + 1]?.fill || 'var(--sheet)'})` : fill
})
const changes = computed(() => diff(props.ap.config, form.value))
const peak = computed(() => Math.max(...(usage.data || []).map(u => u.rx_busy_percent), 1))
async function save() {
  if (await act(() => fbx(`/wifi/ap/${props.ap.id}`, { method: 'PUT', body: { config: changes.value } }), 'Radio saved')) emit('changed')
}
async function restart() {
  if (await confirm(`Restart the ${BANDS[props.ap.config.band]} radio?`, 'Its devices disconnect for a moment.', 'Restart')) act(() => fbx(`/wifi/ap/${props.ap.id}/restart`, { method: 'POST' }), 'Radio restarting')
}
async function scan() {
  if (await confirm('Scan for nearby networks?', 'Wi-Fi drops for a few seconds on this band.', 'Scan') && await act(() => fbx(`/wifi/ap/${props.ap.id}/neighbors/scan`, { method: 'POST' }), 'Scan started')) setTimeout(() => { neighbors.refresh(); usage.refresh() }, 8000)
}
</script>

<template>
  <Section :title="`${BANDS[ap.config.band] || ap.name}`" class="band -mx-4 -mt-8 rounded-t-[2.25rem] border-0 px-4 pb-16 first:mt-6 last:rounded-b-[2.25rem] sm:mx-0 sm:px-8" :style="{ background }" :description="`${label(ap.status.state)} on channel ${ap.status.primary_channel}, ${ap.status.channel_width} MHz`">
    <template #actions>
      <UButton size="sm" color="neutral" variant="outline" label="Scan" @click="scan" />
      <UButton size="sm" color="neutral" variant="outline" label="Restart" @click="restart" />
    </template>
    <form class="space-y-6" @submit.prevent="save">
      <div class="grid gap-5 sm:grid-cols-2">
        <UFormField label="Channel width"><USelect class="w-full" :items="widths" :model-value="String(form.channel_width)" @update:model-value="form.channel_width = $event; channel = '0-0'" /></UFormField>
        <UFormField label="Channel"><USelect v-model="channel" class="w-full" :items="channels" /></UFormField>
      </div>
      <Fields :form="form" :fields="flags.filter(f => f.key === 'dfs_enabled')" />
      <Fields :form="form" :fields="flags.filter(f => f.key !== 'dfs_enabled')" class="flex! flex-wrap" />
      <UButton v-if="Object.keys(changes).length" type="submit" label="Save radio" />
    </form>
    <div v-if="usage.data?.length" class="mt-8">
      <h3 class="mb-3 text-sm font-medium text-highlighted">How busy each channel is</h3>
      <div class="flex h-28 items-end gap-0.5 overflow-x-auto">
        <div v-for="u in usage.data" :key="u.channel" class="flex h-full min-w-5 max-w-8 flex-1 flex-col items-center justify-end" :title="`Channel ${u.channel}: ${u.rx_busy_percent}% busy, noise ${u.noise_level} dBm`">
          <span class="w-full max-w-6 rounded-t bg-(--flow-down)" :style="{ height: `${Math.max(2, u.rx_busy_percent / peak * 80)}%` }" /><span class="num mt-1 text-[0.6rem]" :class="u.channel === ap.status.primary_channel ? 'font-bold text-highlighted' : 'text-muted'">{{ u.channel }}</span>
        </div>
      </div>
    </div>
    <div v-if="surveyRows.length > 1" class="mt-8">
      <h3 class="mb-3 text-sm font-medium text-highlighted">Airtime in the last hour</h3>
      <LineChart :rows="surveyRows" :height="120" :format="v => `${Math.round(v)}%`" :series="[{ key: 'busy', label: 'Channel busy', color: 'var(--ui-text-muted)' }, { key: 'rx', label: 'Received', color: 'var(--flow-down)' }, { key: 'tx', label: 'Sent', color: 'var(--flow-up)' }]" />
    </div>
    <details v-if="neighbors.data?.length" class="mt-8 text-sm">
      <summary class="cursor-pointer font-medium text-highlighted">{{ neighbors.data.length }} nearby networks</summary>
      <ul class="mt-2 divide-y divide-default">
        <li v-for="n in neighbors.data" :key="n.bssid" class="flex justify-between gap-4 py-1.5"><span class="truncate">{{ n.ssid || 'Hidden network' }}</span><span class="num shrink-0 text-xs text-muted">ch {{ n.channel }} · {{ n.signal }} dBm</span></li>
      </ul>
    </details>
  </Section>
</template>
