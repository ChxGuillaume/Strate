<script setup lang="ts">
const props = defineProps<{ disks: any[] }>()
const act = useAct()
const confirm = useConfirm()
const raids = useFbx<any[]>('/storage/raid/', 5000, v => v || [])
const creating = ref(false)
const form = ref<Dict>({ name: 'Freebox', level: 'raid1', members: [] })
const used = computed(() => new Set((raids.data || []).flatMap(r => (r.members || []).map((m: any) => m.id))))
const free = computed(() => props.disks.filter(d => !used.value.has(d.id) && !raids.data?.some(r => r.disk_id === d.id)).map(d => ({ value: d.id, label: `${d.model || d.id} (${bytes(d.total_bytes)})` })))
const extra = ref<Record<number, number[]>>({})
const run = (path: string, method: 'POST' | 'PUT' | 'DELETE', body: Dict | undefined, message: string) => act(() => fbx(`/storage/raid/${path}`, { method, body }), message).then((ok) => { raids.refresh(); return ok })
const members = (ids: number[]) => ({ members: ids.map(id => ({ id })) })
async function create() {
  if (await confirm('Create this array?', 'Everything on the chosen disks is lost.', 'Create array') && await run('', 'POST', { name: form.value.name, level: form.value.level, ...members(form.value.members) }, 'Array created')) creating.value = false
}
async function drop(r: any) {
  if (await confirm(`Delete array ${r.name}?`, 'All its data is lost.', 'Delete array')) run(`${r.id}`, 'DELETE', undefined, 'Array deleted')
}
async function stop(r: any) {
  if (await confirm(`Stop array ${r.name}?`, 'Its files are unavailable until you start it again.', 'Stop')) run(`${r.id}`, 'PUT', { id: r.id, state: 'stopped' }, 'Array stopping')
}
</script>

<template>
  <Section title="RAID arrays" description="Combine several disks for safety or space." wide><template #actions><UButton size="sm" color="neutral" variant="outline" icon="i-lucide-plus" label="Create array" @click="creating = true" /></template><Loadable :q="raids" empty="No array."><span class="sr-only">{{ raids.data?.length }} arrays</span></Loadable></Section>
  <Section v-for="r in raids.data" :key="r.id" :title="r.name" :description="`${r.level.toUpperCase()}, ${bytes(r.array_size)}`">
    <template #actions>
      <UButton v-if="r.state === 'stopped'" size="sm" label="Start" @click="run(`${r.id}`, 'PUT', { id: r.id, state: 'running' }, 'Array starting')" /><UButton v-if="r.state === 'running'" size="sm" color="neutral" variant="outline" label="Stop" @click="stop(r)" /><UButton v-if="r.state === 'error'" size="sm" color="warning" label="Force start" @click="run(`${r.id}/forcestart`, 'POST', undefined, 'Array starting')" /><UButton size="sm" color="error" variant="ghost" label="Delete" @click="drop(r)" />
    </template>
    <Facts :items="[['State', r.degraded ? `${label(r.state)}, degraded` : label(r.state)], ['Activity', label(r.sync_action)], ['Progress', r.sync_action === 'idle' ? null : `${r.sync_completed_percent}% at ${byteRate(r.sync_speed)}`], ['Last check', date(r.last_check)]]" />
    <ul class="mt-4 divide-y divide-default text-sm"><li v-for="m in r.members" :key="m.id" class="flex justify-between gap-4 py-2"><span class="truncate">{{ m.disk?.model || `Member ${m.id}` }} <span class="text-xs text-muted">{{ m.device_location }}</span></span><span class="shrink-0 text-xs text-muted">{{ label(m.role) }}, {{ m.disk?.temp }} °C, {{ m.corrected_read_errors }} read errors</span></li></ul>
    <div v-if="r.state !== 'running'" class="mt-4 flex flex-wrap items-center gap-2">
      <UButton v-if="r.members?.some((m: any) => m.role === 'faulty')" size="sm" color="neutral" variant="outline" label="Remove faulty disks" @click="run(`${r.id}/members/faulty`, 'DELETE', undefined, 'Faulty disks removed')" /><UButton v-if="r.members?.some((m: any) => m.role === 'spare')" size="sm" color="neutral" variant="outline" label="Re-add spares" @click="run(`${r.id}/members/addspares`, 'POST', undefined, 'Spares added')" />
      <USelect v-model="extra[r.id]" multiple size="sm" class="w-56" placeholder="Choose replacement disks" :items="free" /><UButton size="sm" color="neutral" variant="outline" label="Add disks" :disabled="!extra[r.id]?.length" @click="run(`${r.id}/members`, 'PUT', members(extra[r.id]!), 'Disks added')" />
    </div>
  </Section>
  <UModal v-model:open="creating" title="Create an array" description="The chosen disks are erased.">
    <template #body><Fields :form="form" :fields="[{ key: 'name', label: 'Name' }, { key: 'level', label: 'Level', type: 'select', options: ['basic', 'raid0', 'raid1', 'raid5', 'raid10'].map(value => ({ value, label: value.toUpperCase() })) }, { key: 'members', label: 'Disks', type: 'multi', options: free }]" /></template>
    <template #footer><UButton label="Create array" :disabled="!form.members.length" @click="create" /></template>
  </UModal>
</template>
