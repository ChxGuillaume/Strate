<script setup lang="ts">
const TABS = [{ value: 'status', label: 'Status' }, { value: 'settings', label: 'Settings' }, { value: 'ipv6', label: 'IPv6' }, { value: 'ddns', label: 'Dynamic DNS' }]
const connection = useFbx('/connection/', 3000)
const media = computed(() => connection.data?.media)
const box = useBox()
const VPN_FLOW = [{ key: 'vpn_rate_down', label: 'Download', color: 'var(--flow-down)' }, { key: 'vpn_rate_up', label: 'Upload', color: 'var(--flow-up)' }]
const SNR = [{ key: 'snr_down', label: 'Downstream', color: 'var(--flow-down)' }, { key: 'snr_up', label: 'Upstream', color: 'var(--flow-up)' }]
const settings: Field[] = [
  { key: 'ping', label: 'Answer pings from the internet', type: 'switch' },
  { key: 'wol', label: 'Wake-on-LAN proxy', type: 'switch', help: 'Lets you wake devices from outside' },
  { key: 'adblock', label: 'Block ads', type: 'switch' },
  { key: 'allow_token_request', label: 'Let new apps ask for access', type: 'switch', help: 'When off, no other browser or app can be paired' },
  { key: 'remote_access', label: 'Remote access to Freebox OS', type: 'switch', help: 'Needs a strong admin password' },
  { key: 'remote_access_port', label: 'Remote access port', type: 'number' },
  { key: 'sip_alg', label: 'SIP ALG', type: 'select', options: [{ value: 'disabled', label: 'Off' }, { value: 'direct_media', label: 'Direct media only' }, { value: 'any_media', label: 'Any media (risky)' }] }
]
const ddns: Field[] = [
  { key: 'enabled', label: 'Keep this name updated', type: 'switch' },
  { key: 'hostname', label: 'Host name', always: true },
  { key: 'user', label: 'User name', always: true },
  { key: 'password', label: 'Password', type: 'password' }
]
const xdslFacts = (d: any): [string, any][] => [['State', label(d.status.status)], ['Protocol', d.status.protocol], ['Modulation', d.status.modulation?.toUpperCase()], ['Synced for', duration(d.status.uptime)],
  ...(['down', 'up'] as const).flatMap((k): [string, any][] => [[`${label(k)} rate`, `${d[k].rate} kb/s of ${d[k].maxrate}`], [`${label(k)} noise margin`, `${d[k].snr} dB`], [`${label(k)} attenuation`, `${d[k].attn} dB`], [`${label(k)} CRC errors`, d[k].crc]])]
</script>

<template>
  <Page v-slot="{ tab }" title="Internet" :tabs="TABS">
    <template v-if="tab === 'status'">
      <Section title="Connection">
        <Loadable :q="connection">
          <Facts
            :items="[
              ['State', label(connection.data.state)], ['Medium', label(connection.data.media)], ['IPv4', connection.data.ipv4], ['IPv6', connection.data.ipv6],
              ['Download now', rate(connection.data.rate_down)], ['Upload now', rate(connection.data.rate_up)], ['Line download', bits(connection.data.bandwidth_down)], ['Line upload', bits(connection.data.bandwidth_up)],
              ['Received', bytes(connection.data.bytes_down)], ['Sent', bytes(connection.data.bytes_up)], ['IPv4 ports', connection.data.ipv4_port_range?.join(' – ')]
            ]"
          />
        </Loadable>
      </Section>
      <Traffic :line="connection.data?.bandwidth_down" />
      <FactsSection
        v-if="media === 'ftth'" title="Fibre" path="/connection/ftth/"
        :map="d => [['Link', d.link], ['Signal', d.sfp_has_signal], ['Module', d.sfp_present], ['Power supply OK', d.sfp_alim_ok], ['Received power', d.sfp_has_power_report ? `${d.sfp_pwr_rx / 100} dBm` : null], ['Sent power', d.sfp_has_power_report ? `${d.sfp_pwr_tx / 100} dBm` : null], ['Vendor', d.sfp_vendor], ['Model', d.sfp_model], ['Serial', d.sfp_serial]]"
      />
      <template v-if="media === 'xdsl' || box?.model_info?.has_dsl">
        <FactsSection title="xDSL line" path="/connection/xdsl/" :map="xdslFacts" />
        <History title="xDSL noise margin" db="dsl" :series="SNR" :scale="0.1" :format="v => `${v.toFixed(1)} dB`" />
        <Settings title="xDSL + 4G aggregation" path="/connection/aggregation" :fields="[{ key: 'enabled', label: 'Combine xDSL and 4G', type: 'switch' }]">
          <template #default="{ data }">
            <Facts v-if="data.tunnel" :items="(['xdsl', 'lte'] as const).flatMap((k): [string, any][] => [[`${k} connected`, data.tunnel[k].connected], [`${k} download`, `${rate(data.tunnel[k].rx_used_rate)} of ${rate(data.tunnel[k].rx_max_rate)}`], [`${k} upload`, `${rate(data.tunnel[k].tx_used_rate)} of ${rate(data.tunnel[k].tx_max_rate)}`]])" />
          </template>
        </Settings>
      </template>
      <History title="VPN client traffic" db="net" :series="VPN_FLOW" :format="rate" />
    </template>

    <Settings v-else-if="tab === 'settings'" title="Internet settings" description="How the Freebox behaves towards the outside world." path="/connection/config/" :fields="settings" />

    <Settings
      v-else-if="tab === 'ipv6'" title="IPv6" path="/connection/ipv6/config/"
      :fields="[{ key: 'ipv6_enabled', label: 'Enable IPv6', type: 'switch' }, { key: 'ipv6_firewall', label: 'Block incoming IPv6 connections', type: 'switch' }, { key: 'ipv6_prefix_firewall', label: 'Also block them on delegated prefixes', type: 'switch' }]"
    >
      <template #default="{ form }">
        <div v-if="form.delegations" class="space-y-3">
          <h3 class="text-sm font-medium text-highlighted">Prefix delegation</h3>
          <UFormField v-for="d in form.delegations" :key="d.prefix" :label="d.prefix" :ui="{ label: 'num text-xs' }"><UInput v-model="d.next_hop" class="w-full" placeholder="Next hop (fe80::…), empty for none" /></UFormField>
        </div>
      </template>
    </Settings>

    <template v-else>
      <Settings v-for="p in [{ id: 'ovh', name: 'OVH' }, { id: 'dyndns', name: 'DynDNS' }, { id: 'noip', name: 'No-IP' }]" :key="p.id" :title="p.name" :path="`/connection/ddns/${p.id}/`" :fields="ddns">
        <template #before><DdnsStatus :provider="p.id" /></template>
      </Settings>
    </template>
  </Page>
</template>
