<script setup lang="ts">
const peers = usePeers(15000)
const selected = ref<Peer | null>(null)
const search = ref('')
const filter = ref('online')
useFbxEvents(['lan_host_l3addr_reachable', 'lan_host_l3addr_unreachable'], () => peers.refresh())
const LINKS = ['wired', '6g', '5g', '2d4g']
const COLUMNS: { key: string, label: string, sort: (p: Peer) => string | number | undefined, text?: (p: Peer) => string | undefined, title?: (p: Peer) => string, mono?: boolean }[] = [
  { key: 'name', label: 'Name', sort: p => hostName(p.host).toLowerCase() },
  { key: 'ipv4', label: 'IPv4', mono: true, sort: p => ipKey(hostIp(p.host)), text: p => hostIp(p.host), title: p => hostIps(p.host).join('\n') },
  { key: 'ipv6', label: 'IPv6', mono: true, sort: p => ipKey(hostIp(p.host, 'ipv6')), text: p => hostIp(p.host, 'ipv6'), title: p => hostIps(p.host, 'ipv6').join('\n') },
  { key: 'mac', label: 'MAC', mono: true, sort: p => p.host.l2ident?.id?.toLowerCase(), text: p => p.host.l2ident?.id },
  { key: 'interface', label: 'Interface', sort: p => p.station ? LINKS.indexOf(p.link) * 1000 - p.station.signal : p.host.active ? 0 : undefined, text: p => p.station ? `${BANDS[p.link] || 'Wi-Fi'}, ${p.station.signal} dBm` : p.host.active ? 'Wired' : undefined },
  { key: 'status', label: 'Status', sort: p => p.host.active ? 0 : Date.now() / 1000 - (p.host.last_activity || 0), text: p => p.host.active ? 'Online' : ago(p.host.last_activity) }
]
const saved = localStorage.getItem('device-columns')
const shown = ref<string[]>(saved == null ? innerWidth < 640 ? ['ipv4', 'status'] : COLUMNS.map(c => c.key) : saved.split(','))
watch(shown, v => localStorage.setItem('device-columns', v.join()))
const columns = computed(() => COLUMNS.filter(c => c.key === 'name' || shown.value.includes(c.key)))
const choices = computed(() => COLUMNS.slice(1).map(c => ({
  label: c.label, type: 'checkbox' as const, checked: shown.value.includes(c.key), onSelect: (e: Event) => e.preventDefault(),
  onUpdateChecked: (on: boolean) => { shown.value = on ? [...shown.value, c.key] : shown.value.filter(k => k !== c.key) }
})))
const order = reactive({ key: 'status', descending: false })
const sortOn = (key: string) => Object.assign(order, { key, descending: order.key === key && !order.descending })
const list = computed(() => {
  const text = search.value.toLowerCase()
  const found = (peers.data || [])
    .filter(p => filter.value === 'all' || (filter.value === 'online') === !!p.host.active)
    .filter(p => !text || [hostName(p.host), p.host.vendor_name, p.host.l2ident?.id, ...(p.host.l3connectivities || []).map((c: any) => c.addr)].join(' ').toLowerCase().includes(text))
  return sortBy(sortBy(found, COLUMNS[0]!.sort), COLUMNS.find(c => c.key === order.key)!.sort, order.descending)
})
function openRow(peer: Peer) {
  if (!getSelection()?.toString()) selected.value = peer
}
</script>

<template>
  <Page title="Devices">
    <div class="flex flex-wrap items-center gap-3 py-6">
      <UInput v-model="search" icon="i-lucide-search" placeholder="Name, IP, MAC or brand" aria-label="Search devices" class="w-full sm:w-72" />
      <UTabs v-model="filter" size="sm" color="neutral" :content="false" :items="[{ value: 'online', label: 'Online' }, { value: 'offline', label: 'Offline' }, { value: 'all', label: 'All' }]" />
      <span class="ml-auto text-sm text-muted">{{ list.length }} devices</span>
      <UDropdownMenu :items="choices" :content="{ align: 'end' }"><UButton color="neutral" variant="outline" size="sm" icon="i-lucide-columns-3" label="Columns" /></UDropdownMenu>
    </div>
    <Loadable :q="{ data: peers.data && list, error: peers.error, refresh: peers.refresh }" empty="No device matches.">
      <div class="-mx-4 overflow-x-auto sm:mx-0">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-default text-left">
              <th v-for="c in columns" :key="c.key" class="px-2 py-1 font-medium first:pl-4 last:pr-4 sm:first:pl-2 sm:last:pr-2" :aria-sort="order.key !== c.key ? 'none' : order.descending ? 'descending' : 'ascending'">
                <button type="button" class="flex min-h-9 items-center gap-1 rounded-md whitespace-nowrap hover:text-highlighted focus-visible:outline-3 focus-visible:outline-primary" :class="order.key === c.key ? 'text-highlighted' : 'text-muted'" @click="sortOn(c.key)">
                  {{ c.label }}<UIcon :name="order.key !== c.key ? 'i-lucide-chevrons-up-down' : order.descending ? 'i-lucide-arrow-down' : 'i-lucide-arrow-up'" class="size-3.5" />
                </button>
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-default">
            <tr v-for="p in list" :key="p.host.interface + p.host.id" class="cursor-pointer hover:bg-elevated/60" @click="openRow(p)">
              <td v-for="c in columns" :key="c.key" class="px-2 py-3 first:pl-4 last:pr-4 sm:first:pl-2 sm:last:pr-2" :class="c.key !== 'name' && ['text-xs whitespace-nowrap', c.mono && 'num', p.host.active ? 'text-toned' : 'text-muted']" :title="c.title?.(p)">
                <button v-if="c.key === 'name'" type="button" class="flex items-center gap-3 rounded-md text-left focus-visible:outline-3 focus-visible:outline-primary" @click.stop="selected = p">
                  <UIcon :name="hostIcon(p.host.host_type)" class="size-5 shrink-0" :class="p.host.active ? 'text-highlighted' : 'text-dimmed'" />
                  <span class="w-28 sm:w-44"><span class="block truncate font-medium" :class="p.host.active ? 'text-highlighted' : 'text-muted'">{{ hostName(p.host) }}</span><span class="block truncate text-xs text-muted">{{ p.host.vendor_name || 'Unknown manufacturer' }}</span></span>
                </button>
                <template v-else>{{ c.text?.(p) || '–' }}</template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </Loadable>
    <HostPanel v-model="selected" @changed="peers.refresh()" />
  </Page>
</template>
