<script setup lang="ts">
const TABS = [{ value: 'disks', label: 'Disks' }, { value: 'raid', label: 'RAID' }, { value: 'settings', label: 'Settings' }]
const act = useAct()
const confirm = useConfirm()
const disks = useFbx<any[]>('/storage/disk/', 5000)
const TYPES: Record<string, string> = { internal: 'Internal', usb: 'USB', sata: 'SATA', nvme: 'NVMe' }
const FSCK: Record<string, string> = { no_run_yet: 'Never checked', running: 'Checking', fs_clean: 'Healthy', fs_corrected: 'Errors were repaired', fs_needs_correction: 'Needs repair', failed: 'Check failed' }
const formatting = ref<any>(null)
const form = ref<Dict>({})
const typed = ref('')
const progress = (o: any) => o ? ((o.done_steps || 0) + (o.percent || 0) / 100) / (o.max_steps || 1) * 100 : null
async function startFormat(d: any) {
  form.value = { label: 'Disk', fs_type: 'ext4', table_type: 'gpt' }
  typed.value = ''
  formatting.value = d
  const advice = await fbx(`/storage/disk/${d.id}/fsadvice?dedicated_disk=false`).catch(() => null)
  if (advice?.fstype) form.value = { ...form.value, fs_type: advice.fstype, table_type: advice.table_type }
}
async function format() {
  if (await act(() => fbx(`/storage/disk/${formatting.value.id}/format/`, { method: 'PUT', body: form.value }), 'Formatting started')) formatting.value = null
  disks.refresh()
}
const setDisk = (d: any, state: string) => act(() => fbx(`/storage/disk/${d.id}`, { method: 'PUT', body: { state } }), state === 'disabled' ? 'You can unplug the disk' : 'Disk enabled').then(disks.refresh)
const setPart = (p: any, state: string) => act(() => fbx(`/storage/partition/${p.id}`, { method: 'PUT', body: { state } })).then(disks.refresh)
async function check(p: any, mode: string) {
  if (await confirm(mode === 'rw' ? `Repair ${p.label}?` : `Check ${p.label}?`, 'The partition is unavailable while this runs.', mode === 'rw' ? 'Repair' : 'Check')) act(() => fbx(`/storage/partition/${p.id}/check/`, { method: 'PUT', body: { checkmode: mode } }), 'Check started').then(disks.refresh)
}
</script>

<template>
  <Page v-slot="{ tab }" title="Storage" :tabs="TABS">
    <Loadable v-if="tab === 'disks'" :q="disks" empty="No disk is connected.">
      <Section v-for="d in disks.data" :key="d.id" :title="d.model || `Disk ${d.id}`" :description="`${TYPES[d.type] || d.type}, ${bytes(d.total_bytes)}${d.temp ? `, ${d.temp} °C` : ''}`">
        <template #actions>
          <UButton v-if="d.type !== 'internal' && d.state !== 'formatting'" size="sm" color="neutral" variant="outline" :label="d.state === 'disabled' ? 'Enable' : 'Eject'" @click="setDisk(d, d.state === 'disabled' ? 'enabled' : 'disabled')" /><UButton size="sm" color="error" variant="ghost" label="Format" :disabled="d.state === 'formatting'" @click="startFormat(d)" />
        </template>
        <div v-for="p in d.partitions" :key="p.id" class="mb-8">
          <div class="flex flex-wrap items-baseline justify-between gap-2"><h3 class="font-medium text-highlighted">{{ p.label || 'Unnamed' }}</h3><span class="num text-xs text-muted">{{ bytes(p.used_bytes) }} used, {{ bytes(p.free_bytes) }} free</span></div>
          <UProgress class="my-3" :color="p.used_bytes / p.total_bytes > 0.9 ? 'warning' : 'secondary'" :model-value="p.used_bytes" :max="p.total_bytes || 1" :aria-label="`${p.label} usage`" />
          <div class="flex flex-wrap items-center gap-2 text-xs text-muted"><span class="mr-auto">{{ p.fstype }}, {{ label(p.state) }}, {{ FSCK[p.fsck_result] || p.fsck_result }}<template v-if="p.operation_pct && p.state !== 'mounted'"> ({{ progress(p.operation_pct)?.toFixed(0) }}%)</template></span>
            <UButton size="xs" color="neutral" variant="outline" :label="p.state === 'mounted' ? 'Unmount' : 'Mount'" @click="setPart(p, p.state === 'mounted' ? 'umounted' : 'mounted')" /><UButton size="xs" color="neutral" variant="outline" label="Check" @click="check(p, 'ro')" /><UButton size="xs" color="neutral" variant="outline" label="Repair" @click="check(p, 'rw')" /></div>
        </div>
        <Facts :items="[['State', label(d.state)], ['Spinning', d.spinning], ['Idle for', d.idle ? duration(d.idle_duration) : null], ['Partition table', d.table_type], ['Firmware', d.firmware], ['Serial', d.serial], ['Read errors', d.read_error_requests], ['Write errors', d.write_error_requests], ['Format progress', d.state === 'formatting' ? `${progress(d.operation_pct)?.toFixed(0)}%` : null]]" />
      </Section>
    </Loadable>
    <RaidPanel v-else-if="tab === 'raid'" :disks="disks.data || []" />
    <template v-else>
      <Settings title="External disks" path="/storage/config/" :fields="[{ key: 'external_pm_enabled', label: 'Let idle disks spin down', type: 'switch' }, { key: 'external_pm_idle_before_spindown', label: 'After', type: 'number', min: 1, unit: 'min' }]" />
      <Settings title="Main storage" path="/system/" :fields="[{ key: 'user_main_storage', label: 'Partition used for your data', type: 'select', options: (disks.data || []).flatMap(d => d.partitions || []).map((p: any) => ({ value: p.label, label: p.label })) }]" />
    </template>
    <UModal :open="!!formatting" title="Format this disk" :description="formatting && `Everything on ${formatting.model || 'it'} (${bytes(formatting.total_bytes)}) will be erased.`" @update:open="o => { if (!o) formatting = null }">
      <template #body>
        <div class="space-y-5">
          <Fields v-if="formatting?.type !== 'internal'" :form="form" :fields="[{ key: 'label', label: 'Name' }, { key: 'fs_type', label: 'File system', type: 'select', options: options('ext4', 'xfs', 'exfat', 'ntfs', 'vfat', 'hfsplus') }, { key: 'table_type', label: 'Partition table', type: 'select', options: options('gpt', 'msdos', 'superfloppy') }]" />
          <UFormField label="Type ERASE to confirm"><UInput v-model="typed" class="w-full" autocomplete="off" /></UFormField>
        </div>
      </template>
      <template #footer><UButton color="error" label="Erase and format" :disabled="typed !== 'ERASE'" @click="format" /></template>
    </UModal>
  </Page>
</template>
