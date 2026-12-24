<script setup lang="ts">
const peer = defineModel<Peer | null>({ required: true })
const emit = defineEmits<{ changed: [] }>()
const act = useAct()
const form = ref<Dict>({})
const wolPassword = ref('')
const types = useFbx<any[]>('/lan/browser/types/')
const host = computed(() => peer.value?.host)
watch(host, h => form.value = h ? { primary_name: hostName(h), host_type: h.host_type, domain_name: h.domain_name || '', persistent: !!h.persistent } : {}, { immediate: true })
const fields = computed<Field[]>(() => [
  { key: 'primary_name', label: 'Name' },
  { key: 'host_type', label: 'Type', type: 'select', options: (types.data || []).map(t => ({ value: t.type, label: t.name })) },
  { key: 'domain_name', label: 'Local domain', help: 'Ends with .home, or empty for none' },
  { key: 'persistent', label: 'Always list this device', type: 'switch' }
])
const hostUrl = () => `/lan/browser/${host.value.interface}/${encodeURIComponent(host.value.id)}/`
async function save() {
  const before = { primary_name: hostName(host.value), host_type: host.value.host_type, domain_name: host.value.domain_name || '', persistent: !!host.value.persistent }
  if (await act(() => fbx(hostUrl(), { method: 'PUT', body: { id: host.value.id, ...diff(before, form.value) } }), 'Device saved')) emit('changed')
}
const wake = () => act(() => fbx(`/lan/wol/${host.value.interface}/`, { method: 'POST', body: { mac: host.value.l2ident.id, password: wolPassword.value } }), 'Wake-up packet sent')
const pinIp = () => act(() => fbx('/dhcp/static_lease/', { method: 'POST', body: { mac: host.value.l2ident.id, ip: hostIp(host.value) } }), 'Address reserved')
const filter = () => act(() => fbx('/wifi/mac_filter/', { method: 'POST', body: { mac: host.value.l2ident.id, type: 'blacklist', comment: hostName(host.value) } }), 'Added to the Wi-Fi blacklist')
const details = computed(() => Object.entries(host.value?.info || {}).map(([source, values]) => ({ source, rows: Object.entries(values as Dict).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })) })).filter(g => g.rows.length))
</script>

<template>
  <USlideover :open="!!peer" :title="host ? hostName(host) : ''" :description="host?.vendor_name || 'Unknown manufacturer'" @update:open="open => { if (!open) peer = null }">
    <template #body>
      <div v-if="host" class="space-y-8">
        <Facts
          class="sm:grid-cols-1!"
          :items="[
            ['Status', host.active ? 'Online' : `Last seen ${ago(host.last_activity)}`], ['IPv4', hostIp(host)], ['IPv6', hostIp(host, 'ipv6')], ['MAC', host.l2ident?.id],
            ['Link', peer!.station ? BANDS[peer!.link] : host.active ? 'Wired' : null], ['Signal', peer!.station && `${peer!.station.signal} dBm`],
            ['Receiving', peer!.station && rate(peer!.station.tx_rate)], ['Sending', peer!.station && rate(peer!.station.rx_rate)],
            ['Connected for', peer!.station && duration(peer!.station.conn_duration)], ['Profile', host.network_control?.name], ['First seen', host.first_activity ? date(host.first_activity) : null]
          ]"
        />
        <form class="space-y-5" @submit.prevent="save"><Fields :form="form" :fields="fields" /><UButton type="submit" label="Save device" /></form>
        <div class="flex flex-wrap gap-2">
          <UButton color="neutral" variant="outline" icon="i-lucide-pin" label="Reserve this IP" :disabled="!hostIp(host)" @click="pinIp" />
          <UButton color="neutral" variant="outline" icon="i-lucide-wifi-off" label="Blacklist on Wi-Fi" @click="filter" />
        </div>
        <UFormField label="Wake on LAN" help="Password is optional">
          <div class="flex gap-2"><UInput v-model="wolPassword" placeholder="Password" autocomplete="off" /><UButton color="neutral" variant="outline" icon="i-lucide-power" label="Wake" @click="wake" /></div>
        </UFormField>
        <table v-if="details.length" class="w-full table-fixed text-left text-sm">
          <caption class="pb-2 text-left font-display text-lg font-black tracking-tight text-highlighted">Details</caption>
          <thead class="sr-only"><tr><th class="w-2/5">Name</th><th>Value</th></tr></thead>
          <tbody v-for="g in details" :key="g.source">
            <tr><th colspan="2" scope="rowgroup" class="rounded-md bg-elevated px-2 py-1.5 text-xs font-semibold text-highlighted uppercase">{{ g.source }}</th></tr>
            <tr v-for="[name, value] in g.rows" :key="name" class="border-b border-default align-baseline last:border-0">
              <th scope="row" class="w-2/5 px-2 py-2 font-normal wrap-anywhere text-muted">{{ name }}</th>
              <td class="num px-2 py-2 text-xs wrap-anywhere text-highlighted">{{ value }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </USlideover>
</template>
