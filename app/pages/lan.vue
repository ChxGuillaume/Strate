<script setup lang="ts">
const TABS = [{ value: 'general', label: 'General' }, { value: 'dhcp', label: 'DHCP' }, { value: 'dhcpv6', label: 'DHCPv6' }, { value: 'routes', label: 'Routes' }, { value: 'switch', label: 'Ethernet ports' }, { value: 'freeplug', label: 'Freeplugs' }]
const act = useAct()
const ports = useFbx<any[]>('/switch/status/', 5000)
const freeplugs = useFbx<any[]>('/freeplug/')
const box = useBox()
const PORT_FLOW = (id: number | string) => [{ key: `rx_${id}`, label: 'Received by the box', color: 'var(--flow-up)' }, { key: `tx_${id}`, label: 'Sent by the box', color: 'var(--flow-down)' }]
const leaseFields: Field[] = [
  { key: 'mac', label: 'MAC address', required: true, createOnly: true }, { key: 'ip', label: 'IP address', required: true }, { key: 'comment', label: 'Note' }
]
const reserve = (row: any) => act(() => fbx('/dhcp/static_lease/', { method: 'POST', body: { mac: row.mac, ip: row.ip } }), 'Address reserved')
const resetPlug = (id: string) => act(() => fbx(`/freeplug/${encodeURIComponent(id)}/reset/`, { method: 'POST' }), 'Freeplug reset')
</script>

<template>
  <Page v-slot="{ tab }" title="Local network" :tabs="TABS">
    <Settings
      v-if="tab === 'general'" title="Identity" path="/lan/config/"
      :fields="[{ key: 'ip', label: 'Freebox IP address', help: 'Changing it disconnects every device for a moment' }, { key: 'name', label: 'Name' }, { key: 'name_dns', label: 'DNS name' }, { key: 'name_mdns', label: 'mDNS name' }, { key: 'name_netbios', label: 'NetBIOS name' }, { key: 'mode', label: 'Mode', type: 'select', options: [{ value: 'router', label: 'Router' }, { value: 'bridge', label: 'Bridge' }], help: 'Bridge mode turns off most Freebox services' }]"
    />

    <template v-else-if="tab === 'dhcp'">
      <Settings
        title="DHCP server" path="/dhcp/config/"
        :fields="[{ key: 'enabled', label: 'Hand out IP addresses', type: 'switch' }, { key: 'sticky_assign', label: 'Give each device the same address every time', type: 'switch' }, { key: 'always_broadcast', label: 'Always broadcast replies', type: 'switch' }, { key: 'ignore_out_of_range_hint', label: 'Ignore requests outside the range', type: 'switch' }, { key: 'ip_range_start', label: 'First address' }, { key: 'ip_range_end', label: 'Last address' }, { key: 'dns', label: 'DNS servers', type: 'tags' }, { key: 'boot_server', label: 'TFTP boot server' }, { key: 'boot_file', label: 'Boot file' }]"
      >
        <template #default="{ form }"><DhcpOptions v-if="form.options" v-model="form.options" /></template>
      </Settings>
      <Resource
        title="Reserved addresses" noun="reservation" path="/dhcp/static_lease/" :fields="leaseFields" :defaults="{ options: [] }"
        :columns="[{ key: 'hostname', label: 'Device' }, { key: 'ip', label: 'IP', mono: true }, { key: 'mac', label: 'MAC', mono: true }, { key: 'comment', label: 'Note' }]"
      ><template #form="{ form }"><DhcpOptions v-if="form.options" v-model="form.options" class="mt-6" /></template></Resource>
      <Resource
        title="Current leases" noun="lease" path="/dhcp/dynamic_lease/" :create="false" :remove="false" id-key="mac"
        :columns="[{ key: 'hostname', label: 'Device' }, { key: 'ip', label: 'IP', mono: true }, { key: 'mac', label: 'MAC', mono: true }, { key: 'lease_remaining', label: 'Renews in', format: duration }]"
      ><template #row="{ row }"><UButton v-if="!row.is_static" size="sm" color="neutral" variant="ghost" label="Reserve" @click="reserve(row)" /></template></Resource>
    </template>

    <Settings
      v-else-if="tab === 'dhcpv6'" title="DHCPv6 server" description="Some Android devices lose IPv6 when this is on." path="/dhcpv6/config/"
      :fields="[{ key: 'enabled', label: 'Enable DHCPv6', type: 'switch' }, { key: 'use_custom_dns', label: 'Use my own IPv6 DNS servers', type: 'switch' }, { key: 'dns', label: 'IPv6 DNS servers', type: 'tags' }]"
    />
    <RoutesEditor v-else-if="tab === 'routes'" />

    <template v-else-if="tab === 'switch'">
      <Loadable :q="ports">
        <SwitchPort v-for="p in ports.data" :key="p.id" :port="p" @changed="ports.refresh()" />
        <History v-for="p in ports.data!.filter(p => p.link === 'up')" :key="`h${p.id}`" :title="`Traffic on port ${p.name || p.id}`" db="switch" :series="PORT_FLOW(p.rrd_id ?? p.id)" :format="rate" />
      </Loadable>
      <template v-if="box?.model_info?.has_lan_sfp">
        <SfpSettings />
      </template>
    </template>

    <Section v-else title="Freeplugs" description="Powerline adapters found on your network.">
      <Loadable :q="freeplugs" empty="No Freeplug found.">
        <template v-for="n in freeplugs.data" :key="n.id">
          <div v-for="m in n.members" :key="m.id" class="border-b border-default py-4 last:border-0">
            <div class="mb-2 flex items-center justify-between"><h3 class="num text-sm text-highlighted">{{ m.id }}</h3><UButton size="sm" color="neutral" variant="outline" label="Reset" @click="resetPlug(m.id)" /></div>
            <Facts :items="[['Model', m.model], ['Role', m.net_role], ['Plugged into the Freebox', m.local], ['Ethernet', m.eth_port_status === 'up' ? `${m.eth_speed} Mb/s` : 'Unplugged'], ['Sending', m.tx_rate > 0 ? `${m.tx_rate} Mb/s` : null], ['Receiving', m.rx_rate > 0 ? `${m.rx_rate} Mb/s` : null]]" />
          </div>
        </template>
      </Loadable>
    </Section>
  </Page>
</template>
