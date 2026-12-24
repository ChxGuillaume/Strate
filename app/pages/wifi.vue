<script setup lang="ts">
const TABS = [{ value: 'networks', label: 'Networks' }, { value: 'clients', label: 'Clients' }, { value: 'radio', label: 'Radio' }, { value: 'guests', label: 'Guests' }, { value: 'schedule', label: 'Schedule' }, { value: 'filter', label: 'MAC filter' }, { value: 'wps', label: 'WPS' }, { value: 'check', label: 'Checkup' }]
const act = useAct()
const confirm = useConfirm()
const aps = useFbx<any[]>('/wifi/ap/')
const bandKey = (id: any) => aps.data?.find(a => a.id === Number(id))?.config?.band
const bandOf = (id: any) => BANDS[bandKey(id)] || `Radio ${id}`
const fastestFirst = (id: any) => -Object.keys(BANDS).indexOf(bandKey(id))
const radios = computed(() => sortBy(aps.data || [], ap => fastestFirst(ap.id)))
const ENCRYPTIONS = [
  { value: 'wpa3_psk_ccmp', label: 'WPA3' }, { value: 'wpa23_psk_ccmp', label: 'WPA2 + WPA3' }, { value: 'wpa23_psk_ccmp_mrsno', label: 'WPA2 + WPA3 (compatible)' }, { value: 'wpa2_psk_ccmp', label: 'WPA2' },
  { value: 'wpa2_psk_auto', label: 'WPA2 (TKIP, weak)' }, { value: 'wpa12_psk_auto', label: 'WPA + WPA2 (weak)' }, { value: 'wpa_psk_ccmp', label: 'WPA (weak)' }, { value: 'wep', label: 'WEP (broken)' }
]
const bssFields: Field[] = [
  { key: 'config.enabled', label: 'Broadcast this network', type: 'switch' },
  { key: 'use_shared_params', label: 'Same name and password on every band', type: 'switch' },
  { key: 'config.ssid', label: 'Network name', required: true },
  { key: 'config.key', label: 'Password', help: 'At least 8 characters' },
  { key: 'config.encryption', label: 'Security', type: 'select', options: ENCRYPTIONS },
  { key: 'config.hide_ssid', label: 'Hide the network name', type: 'switch' },
  { key: 'config.wps_enabled', label: 'Allow WPS', type: 'switch', show: f => f.config?.wps_enabled !== undefined },
  { key: 'config.gcmp256', label: 'GCMP-256 encryption', type: 'switch', show: f => f.config?.gcmp256 !== undefined }
]
const stations = ref<any[]>()
const stationError = ref<any>()
const loadClients = () => loadStations().then((s) => { stations.value = s.sort((a, b) => b.signal - a.signal) }).catch(e => stationError.value = e)
onMounted(loadClients)
const steering = [{ value: 0, label: 'Off' }, { value: 1, label: 'Suggest a better band' }, { value: 2, label: 'Push to a better band' }]
const DURATIONS = [{ value: 3600, label: '1 hour' }, { value: 86400, label: '1 day' }, { value: 604800, label: '1 week' }, { value: 0, label: 'No limit' }]
const randomKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('')
const guestDefaults = ref({ description: '', key: randomKey(), duration: 86400, max_use_count: 0, access_type: 'net_only' })
async function reset() {
  if (await confirm('Reset all Wi-Fi settings?', 'Names, passwords and channels return to factory values. Every device will have to reconnect.', 'Reset Wi-Fi')) act(() => fbx('/wifi/config/reset/', { method: 'POST' }), 'Wi-Fi reset')
}
</script>

<template>
  <Page v-slot="{ tab }" title="Wi-Fi" :tabs="TABS">
    <template v-if="tab === 'networks'">
      <Settings title="Wi-Fi" path="/wifi/config/" :fields="[{ key: 'enabled', label: 'Wi-Fi on', type: 'switch' }]" />
      <Resource
        title="Networks" noun="network" path="/wifi/bss/" :order="row => fastestFirst(row.phy_id)" :create="false" :remove="false" toggle="config.enabled" :fields="bssFields"
        :columns="[{ key: 'config.ssid', label: 'Name' }, { key: 'phy_id', label: 'Band', format: bandOf }, { key: 'config.encryption', label: 'Security', format: v => ENCRYPTIONS.find(e => e.value === v)?.label || v }, { key: 'status.state', label: 'State', format: label }, { key: 'status.sta_count', label: 'Clients', mono: true }]"
      >
        <template #row="{ row }"><MloButton :bss="row" :band-of="bandOf" /></template>
      </Resource>
      <Settings title="Band steering" description="Helps devices move to the band that suits them best." path="/wifi/steering/config/" :fields="[{ key: 'steering_level', label: 'Behaviour', type: 'select', options: steering }]" />
      <Section title="Factory settings"><UButton color="error" variant="subtle" label="Reset Wi-Fi settings" @click="reset" /></Section>
    </template>

    <Section v-else-if="tab === 'clients'" title="Connected clients" description="Strongest signal first." wide>
      <template #actions><UButton size="sm" color="neutral" variant="outline" icon="i-lucide-refresh-cw" label="Refresh" @click="loadClients" /></template>
      <Loadable :q="{ data: stations, error: stationError, refresh: loadClients }" empty="No Wi-Fi client is connected.">
        <ul class="divide-y divide-default">
          <li v-for="s in stations" :key="s.id" class="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 py-3 text-sm sm:grid-cols-[1.5fr_1fr_1fr_1fr]">
            <span class="truncate font-medium text-highlighted">{{ s.host?.primary_name || s.hostname || s.mac }}</span>
            <span class="flex items-center gap-2" :title="`${s.signal} dBm`"><UProgress size="xs" color="secondary" class="w-16" :model-value="Math.max(0, Math.min(100, 2 * (s.signal + 100)))" :aria-label="`Signal ${s.signal} dBm`" /><span class="num text-xs text-muted">{{ s.signal }} dBm</span></span>
            <span class="text-xs text-muted">{{ BANDS[s.band] }}, {{ s.last_tx?.width }} MHz, {{ bits((s.last_tx?.bitrate || 0) * 100000) }}</span>
            <span class="num text-xs text-muted">↓ {{ rate(s.tx_rate) }} ↑ {{ rate(s.rx_rate) }}</span>
          </li>
        </ul>
      </Loadable>
    </Section>

    <Loadable v-else-if="tab === 'radio'" :q="aps"><RadioCard v-for="(ap, i) in radios" :key="ap.id" :ap="ap" :twin="ap.config.band === radios[i - 1]?.config.band" @changed="aps.refresh()" /></Loadable>

    <template v-else-if="tab === 'guests'">
      <Settings title="Guest network" description="Every guest key joins this separate network name." path="/wifi/custom_keys/config/" :fields="[{ key: 'ssid', label: 'Network name' }]" />
      <Resource
        title="Guest keys" noun="guest key" path="/wifi/custom_key/" :edit="false" :defaults="guestDefaults" empty="No guest key. Add one to share Wi-Fi without giving your own password."
        :fields="[{ key: 'description', label: 'For', required: true }, { key: 'key', label: 'Password', required: true }, { key: 'duration', label: 'Expires after', type: 'select', options: DURATIONS }, { key: 'max_use_count', label: 'Device limit', type: 'number', min: 0, max: 127, help: '0 means no limit' }, { key: 'access_type', label: 'Access', type: 'select', options: [{ value: 'net_only', label: 'Internet only' }, { value: 'full', label: 'Internet and local network' }] }]"
        :columns="[{ key: 'params.description', label: 'For' }, { key: 'params.key', label: 'Password', mono: true }, { key: 'params.access_type', label: 'Access', format: v => v === 'full' ? 'Internet and local' : 'Internet only' }, { key: 'remaining', label: 'Time left', format: v => v ? duration(v) : 'No limit' }, { key: 'users', label: 'Devices', format: v => v?.length || 0 }]"
      />
    </template>

    <Planning v-else-if="tab === 'schedule'" title="Wi-Fi hours" description="Paint the hours when Wi-Fi should be off." path="/wifi/planning/" strings on-label="Wi-Fi on" off-label="Wi-Fi off" />

    <template v-else-if="tab === 'filter'">
      <Settings title="Filter mode" path="/wifi/config/" :fields="[{ key: 'mac_filter_state', label: 'Mode', type: 'select', options: [{ value: 'disabled', label: 'Off' }, { value: 'blacklist', label: 'Block listed devices' }, { value: 'whitelist', label: 'Allow only listed devices' }] }]" />
      <Resource
        title="Filtered devices" noun="filter" path="/wifi/mac_filter/" :defaults="{ type: 'blacklist' }"
        :fields="[{ key: 'mac', label: 'MAC address', required: true, createOnly: true }, { key: 'type', label: 'List', type: 'select', options: options('blacklist', 'whitelist') }, { key: 'comment', label: 'Note' }]"
        :columns="[{ key: 'hostname', label: 'Device' }, { key: 'mac', label: 'MAC', mono: true }, { key: 'type', label: 'List', format: label }, { key: 'comment', label: 'Note' }]"
      />
    </template>

    <WpsPanel v-else-if="tab === 'wps'" />
    <WifiCheckup v-else :band-of="bandOf" />
  </Page>
</template>
