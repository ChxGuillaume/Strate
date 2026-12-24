<script setup lang="ts">
useHead({ title: 'Overview · Strate' })
const act = useAct()
const connection = useFbx('/connection/', 2000)
const system = useFbx('/system/', 15000)
const disks = useFbx<any[]>('/storage/disk/')
const downloads = useFbx('/downloads/stats', 5000)
const calls = useFbx<any[]>('/call/log/')
const pause = useFbx('/wifi/temp_disable', 15000)
const peers = usePeers(10000)
const selected = ref<Peer | null>(null)
const samples = useSamples()
watch(() => connection.data, (c) => {
  if (c) samples.value = [...samples.value.slice(1 - POINTS), { time: Date.now() / 1000, rate_down: c.rate_down, rate_up: c.rate_up }]
}, { immediate: true })
onMounted(async () => {
  if (samples.value.length > 5) return
  const rows = fillLive(await loadHistory('net', ['rate_down', 'rate_up'], 2 * POINTS).catch(() => []), 2)
  const first = samples.value[0]?.time ?? Infinity
  samples.value = [...rows.filter(r => r.time < first).map(r => ({ time: r.time, rate_down: r.rate_down || 0, rate_up: r.rate_up || 0 })), ...samples.value].slice(-POINTS)
})
const range = ref(0)
const past = shallowRef<{ time: number, [key: string]: number }[]>([])
const pastError = ref('')
watch(range, async (seconds) => {
  past.value = []
  pastError.value = ''
  if (!seconds) return
  const rows = await loadHistory('net', ['rate_down', 'rate_up'], seconds).catch((e) => { pastError.value = e.message; return [] })
  if (range.value === seconds) past.value = rows
})
const rows = computed(() => range.value ? past.value : samples.value)
const line = (key: string) => resample(rows.value.map(r => (r as any)[key] || 0), POINTS, !range.value)
const down = computed(() => line('rate_down'))
const up = computed(() => line('rate_up'))
const times = computed(() => line('time'))
const at = ref<number | null>(null)
const shown = (values: number[], live?: number) => rate(at.value == null ? live : values[at.value]).split(' ')
const ports = useFbx<any[]>('/switch/status/', 10000)
const wired = ref<number>()
watch(() => ports.data, async (list) => {
  const stats = await Promise.all((list || []).filter(p => p.link === 'up').map(p => fbx(`/switch/port/${p.id}/stats`).catch(() => null)))
  wired.value = stats.reduce((sum, s) => sum + (s?.rx_bytes_rate || 0) + (s?.tx_bytes_rate || 0), 0)
})
const rates = computed(() => {
  const totals: Record<string, number> = wired.value == null ? {} : { wired: wired.value }
  for (const p of peers.data || []) if (p.station) totals[p.link] = (totals[p.link] || 0) + (p.station.tx_rate || 0) + (p.station.rx_rate || 0)
  return totals
})
const trends = useTrends()
watch(rates, (now) => {
  trends.value = Object.fromEntries(Object.entries(now).map(([link, value]) => [link, [...(trends.value[link] || []).slice(-19), value]]))
})
const free = computed(() => (disks.data || []).flatMap(d => d.partitions || []).reduce((sum, p) => sum + (p.free_bytes || 0), 0))
const hottest = computed(() => Math.max(0, ...(system.data?.sensors || []).map((s: any) => s.value)))
const missed = computed(() => (calls.data || []).filter(c => c.type === 'missed' && c.new).length)
const online = computed(() => peers.data?.filter(p => p.host.active).length)
const facts = computed(() => [
  { label: 'Devices online', value: online.value ?? '–', to: '/devices' },
  { label: 'Hottest sensor', value: hottest.value ? `${hottest.value} °C` : '–', to: '/system' },
  { label: 'Downloads', value: downloads.data ? downloads.data.nb_tasks_downloading ? byteRate(downloads.data.rx_rate) : 'None' : '–', to: '/downloads' },
  { label: 'Missed calls', value: calls.data ? missed.value || 'None' : '–', to: '/phone' },
  ...(free.value ? [{ label: 'Free space', value: bytes(free.value), to: '/storage' }] : [])
])
const LIVE = [{ value: 0, label: 'Live' }, ...RANGES.slice(0, 3)]
async function pauseWifi(seconds: number) {
  await act(() => fbx('/wifi/temp_disable', { method: 'POST', body: { duration: seconds } }), seconds ? 'Wi-Fi paused' : 'Wi-Fi resumed')
  pause.refresh()
}
</script>

<template>
  <div class="relative lg:h-dvh lg:min-h-[38rem] lg:overflow-hidden max-lg:pb-28">
    <h1 class="sr-only">Overview</h1>
    <LayersMap
      v-model:at="at" class="block w-full max-lg:h-[max(31rem,80vw)] lg:absolute lg:inset-0 lg:h-full" :peers="peers.data || []" :down="down" :up="up" :times="times" :online="connection.data?.state !== 'down'" :rates="rates" :trends="trends"
      @select="selected = $event"
    />
    <div class="flex flex-wrap items-center justify-end gap-2 max-lg:absolute max-lg:inset-x-3 max-lg:top-3 lg:absolute lg:top-6 lg:right-10">
      <UTabs v-model="range" :items="LIVE" :content="false" size="sm" :ui="{ list: 'bg-default' }" />
      <UButton v-if="pause.data?.remaining" color="warning" icon="i-lucide-wifi" :label="`Resume Wi-Fi (${duration(pause.data.remaining)})`" @click="pauseWifi(0)" />
      <UDropdownMenu v-else :items="[{ label: 'For 15 minutes', onSelect: () => pauseWifi(900) }, { label: 'For 1 hour', onSelect: () => pauseWifi(3600) }, { label: 'For 8 hours', onSelect: () => pauseWifi(28800) }]">
        <UButton color="neutral" variant="ghost" class="bg-default" icon="i-lucide-wifi-off" aria-label="Pause Wi-Fi" title="Pause Wi-Fi" />
      </UDropdownMenu>
    </div>
    <div class="pointer-events-none grid grid-cols-2 gap-4 px-4 lg:absolute lg:inset-x-10 lg:top-[27%] lg:flex lg:justify-between lg:px-0">
      <p v-for="s in [{ name: 'down', values: down, live: connection.data?.rate_down }, { name: 'up', values: up, live: connection.data?.rate_up }]" :key="s.name" class="text-highlighted" :class="s.name === 'up' && 'lg:text-right'">
        <span class="huge block text-6xl xl:text-8xl 2xl:text-9xl">{{ shown(s.values, s.live)[0] }}</span>
        <span class="mt-2 block font-display text-xl font-extrabold tracking-tight xl:text-2xl">{{ shown(s.values, s.live)[1] }} {{ s.name }}</span>
        <span class="mt-1 block text-sm">Peak {{ rate(Math.max(...s.values)) }}</span>
      </p>
    </div>
    <p v-if="peers.error || pastError" role="alert" class="mx-4 mt-4 w-fit rounded-full bg-default px-5 py-2.5 text-sm lg:absolute lg:top-24 lg:right-10 lg:m-0">{{ pastError || peers.error?.message }}</p>
    <ul class="mx-4 mt-6 divide-y divide-default rounded-[1.75rem] bg-default px-5 py-1 lg:absolute lg:bottom-24 lg:left-1/2 lg:m-0 lg:flex lg:-translate-x-1/2 lg:divide-y-0 lg:rounded-full lg:px-3 lg:py-0">
      <li v-for="f in facts" :key="f.label"><NuxtLink :to="f.to" class="flex items-center justify-between gap-2 py-3 text-sm whitespace-nowrap hover:underline focus-visible:outline-3 focus-visible:outline-primary lg:px-3">{{ f.label }}<strong class="font-display text-base font-extrabold text-highlighted">{{ f.value }}</strong></NuxtLink></li>
    </ul>
    <HostPanel v-model="selected" @changed="peers.refresh()" />
  </div>
</template>
