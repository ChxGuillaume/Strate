<script setup lang="ts">
const task = defineModel<any>({ required: true })
const act = useAct()
const tab = ref('files')
const data = ref<any>()
const error = ref<any>()
const extra = ref('')
const TABS = computed(() => (task.value?.type === 'bt' ? ['files', 'trackers', 'peers', 'pieces', 'blacklist', 'log'] : ['files', 'log']).map(value => ({ value, label: label(value) })))
async function load() {
  if (!task.value) return
  const wanted = `${task.value.id}/${tab.value}`
  data.value = error.value = undefined
  try {
    const res = await fbx(`/downloads/${wanted}`)
    if (wanted === `${task.value?.id}/${tab.value}`) data.value = res ?? []
  } catch (e) {
    error.value = e
  }
}
watch(() => task.value?.id, () => tab.value = 'files')
watch([() => task.value?.id, tab], load)
const call = (path: string, options: Parameters<typeof fbx>[1], message: string) => act(() => fbx(`/downloads/${path}`, options), message).then(load)
const pieces = computed(() => {
  const text = String(data.value || '')
  const size = Math.max(1, Math.ceil(text.length / 400))
  return Array.from({ length: Math.ceil(text.length / size) }, (_, i) => {
    const part = text.slice(i * size, (i + 1) * size)
    return part.split('').filter(c => c === 'X').length / part.length
  })
})
</script>

<template>
  <USlideover :open="!!task" :title="task?.name" :description="task && `${label(task.type)}, added ${date(task.created_ts)}`" :ui="{ content: 'max-w-xl' }" @update:open="o => { if (!o) task = null }">
    <template #body>
      <p v-if="task" class="num mb-4 text-xs text-muted">{{ decodePath(task.download_dir) }}</p>
      <UTabs v-model="tab" :items="TABS" :content="false" size="xs" color="neutral" class="mb-4" />
      <Loadable :q="{ data, error, refresh: load }">
        <ul v-if="tab === 'files'" class="divide-y divide-default text-sm">
          <li v-for="f in data" :key="f.id" class="flex items-center justify-between gap-3 py-2"><span class="min-w-0"><span class="block truncate">{{ f.name }}</span><span class="num text-xs text-muted">{{ bytes(f.rx) }} of {{ bytes(f.size) }}</span></span><USelect size="sm" class="w-32" :aria-label="`Priority of ${f.name}`" :model-value="f.priority" :items="[{ value: 'no_dl', label: 'Skip' }, ...options('low', 'normal', 'high')]" @update:model-value="call(`${task.id}/files/${f.id}`, { method: 'PUT', body: { priority: $event } }, 'Priority changed')" /></li>
        </ul>
        <ul v-else-if="tab === 'trackers'" class="divide-y divide-default text-sm">
          <li v-for="t in data" :key="t.announce" class="flex items-center justify-between gap-3 py-2"><span class="min-w-0"><span class="block truncate">{{ t.announce }}</span><span class="text-xs text-muted">{{ label(t.status) }}, {{ t.nseeders }} seeders, {{ t.nleechers }} leechers</span></span><span class="flex items-center gap-1"><USwitch v-if="t.is_enabled !== undefined" size="sm" aria-label="Use tracker" :model-value="t.is_enabled" @update:model-value="call(`${task.id}/trackers/${encodeURIComponent(t.announce)}`, { method: 'PUT', body: { announce: t.announce, is_enabled: $event } }, 'Tracker saved')" /><UButton size="sm" color="neutral" variant="ghost" icon="i-lucide-trash-2" aria-label="Remove tracker" @click="call(`${task.id}/trackers/${encodeURIComponent(t.announce)}`, { method: 'DELETE' }, 'Tracker removed')" /></span></li>
        </ul>
        <ul v-else-if="tab === 'peers'" class="divide-y divide-default text-sm">
          <li v-for="p in data" :key="p.host + p.port" class="flex items-center justify-between gap-3 py-2"><span class="min-w-0"><span class="num block text-xs">{{ p.host }} {{ p.country_code }}</span><span class="block truncate text-xs text-muted">{{ p.client }}, {{ p.progress }}%</span></span><span class="num shrink-0 text-xs">↓ {{ byteRate(p.rx_rate) }} ↑ {{ byteRate(p.tx_rate) }}</span><UButton size="sm" color="neutral" variant="ghost" label="Ban" @click="call('blacklist', { method: 'POST', body: { host: p.host, expire: 3600 } }, 'Peer banned for an hour')" /></li>
        </ul>
        <div v-else-if="tab === 'pieces'" class="flex flex-wrap gap-0.5" role="img" :aria-label="`${pieces.filter(p => p === 1).length} of ${pieces.length} blocks complete`"><span v-for="(p, i) in pieces" :key="i" class="size-3 rounded-xs bg-accented"><span class="block size-full rounded-xs bg-secondary" :style="{ opacity: p }" /></span></div>
        <div v-else-if="tab === 'blacklist'" class="space-y-3 text-sm">
          <UButton size="sm" color="neutral" variant="outline" label="Empty blacklist" @click="call(`${task.id}/blacklist/empty`, { method: 'DELETE' }, 'Blacklist emptied')" />
          <ul class="divide-y divide-default"><li v-for="b in data" :key="b.host" class="flex items-center justify-between py-2"><span><span class="num text-xs">{{ b.host }}</span> <span class="text-xs text-muted">{{ label(b.reason) }}, {{ duration(b.expire) }} left</span></span><UButton size="sm" color="neutral" variant="ghost" label="Unban" @click="call(`blacklist/${encodeURIComponent(b.host)}`, { method: 'DELETE' }, 'Peer unbanned')" /></li></ul>
        </div>
        <pre v-else class="num overflow-x-auto text-xs whitespace-pre-wrap">{{ data }}</pre>
      </Loadable>
      <form v-if="tab === 'trackers' || tab === 'blacklist'" class="mt-4 flex gap-2" @submit.prevent="call(tab === 'trackers' ? `${task.id}/trackers` : 'blacklist', { method: 'POST', body: tab === 'trackers' ? { announce: extra } : { host: extra, expire: 3600 } }, 'Added'); extra = ''">
        <UInput v-model="extra" required class="flex-1" :placeholder="tab === 'trackers' ? 'udp://tracker…' : 'IP to ban for an hour'" :aria-label="tab === 'trackers' ? 'Tracker address' : 'IP to ban'" /><UButton type="submit" color="neutral" variant="outline" label="Add" />
      </form>
    </template>
  </USlideover>
</template>
