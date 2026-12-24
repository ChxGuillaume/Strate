<script setup lang="ts">
const TABS = [{ value: 'players', label: 'Players' }, { value: 'planned', label: 'Planned recordings' }, { value: 'recorded', label: 'Recorded' }, { value: 'settings', label: 'Settings' }]
const players = useFbx<any[]>('/player')
const media = useFbx<any[]>('/pvr/media/')
const quota = useFbx('/pvr/quota/')
const act = useAct()
const mediaOptions = computed(() => (media.data || []).map(m => ({ value: m.media, label: m.media })))
const planFields = computed<Field[]>(() => [
  { key: 'name', label: 'Name', required: true }, { key: 'subname', label: 'Episode' }, { key: 'channel_uuid', label: 'Channel id', required: true, help: 'Such as uuid-webtv-201 for France 2' }, { key: 'channel_quality', label: 'Quality', type: 'select', options: options('auto', 'hd', 'sd', 'ld', '3d') },
  { key: 'start', label: 'Starts', type: 'datetime', required: true }, { key: 'end', label: 'Ends', type: 'datetime', required: true }, { key: 'media', label: 'Disk', type: 'select', options: mediaOptions.value }, { key: 'path', label: 'Folder' }
])
const when = (v: number, r: any) => `${date(v)}, ${duration(r.end - r.start)}`
const askQuota = () => act(() => fbx('/pvr/quota/', { method: 'PUT', body: { cur_tresh: quota.data.needed_tresh } }), 'Quota raised').then(quota.refresh)
</script>

<template>
  <Page v-slot="{ tab }" title="TV" :tabs="TABS">
    <Loadable v-if="tab === 'players'" :q="players" empty="No Freebox Player on this network."><PlayerRemote v-for="p in players.data" :key="p.id" :player="p" /></Loadable>
    <Resource
      v-else-if="tab === 'planned'" title="Planned recordings" noun="recording" path="/pvr/programmed/" :fields="planFields" :defaults="{ channel_quality: 'auto', path: 'Enregistrements', start: Math.floor(Date.now() / 1000) + 3600, end: Math.floor(Date.now() / 1000) + 7200, media: mediaOptions[0]?.value }"
      :columns="[{ key: 'name', label: 'Programme' }, { key: 'channel_name', label: 'Channel' }, { key: 'start', label: 'When', format: when }, { key: 'state', label: 'State', format: (v, r) => r.conflict ? `${label(v)}, conflict` : label(v) }]"
    />
    <Resource
      v-else-if="tab === 'recorded'" title="Recorded" noun="recording" path="/pvr/finished/" :create="false" :fields="[{ key: 'name', label: 'Name' }, { key: 'subname', label: 'Episode' }]"
      :columns="[{ key: 'name', label: 'Programme' }, { key: 'channel_name', label: 'Channel' }, { key: 'start', label: 'When', format: when }, { key: 'byte_size', label: 'Size', format: bytes }, { key: 'state', label: 'State', format: (v, r) => r.error !== 'none' ? label(r.error) : label(v) }]"
    />
    <template v-else>
      <Settings title="Recording margins" path="/pvr/config/" :fields="[{ key: 'margin_before', label: 'Start early by', type: 'number', min: 0 }, { key: 'margin_after', label: 'Stop late by', type: 'number', min: 0 }]" />
      <Section title="Space for recordings">
        <Loadable :q="media"><Facts :items="media.data!.map((m): [string, any] => [m.media, `${bytes(m.free_bytes)} free, about ${duration(m.record_time?.iptv?.hd)} in HD`])" /></Loadable>
        <div v-if="quota.data?.quota_exceeded" class="mt-4 flex items-center justify-between gap-4 rounded-md bg-elevated px-4 py-3 text-sm">Your recordings exceed the {{ quota.data.cur_tresh }} h quota.<UButton size="sm" color="neutral" variant="outline" :label="`Raise to ${quota.data.needed_tresh} h`" @click="askQuota" /></div>
      </Section>
    </template>
  </Page>
</template>
