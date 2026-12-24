<script setup lang="ts">
const TABS = [{ value: 'forward', label: 'Port forwarding' }, { value: 'services', label: 'Freebox services' }, { value: 'dmz', label: 'DMZ' }, { value: 'upnp', label: 'UPnP' }]
const SERVICES: Record<string, string> = { http: 'Freebox OS (HTTP)', https: 'Freebox OS (HTTPS)', 'bittorrent-main': 'BitTorrent', 'bittorrent-dht': 'BitTorrent DHT', openvpn_routed: 'OpenVPN routed', openvpn_bridge: 'OpenVPN bridge', ipsec_ike: 'IPsec IKE', ipsec_nat: 'IPsec NAT', pptp: 'PPTP', ftp: 'FTP control', ftp_pasv: 'FTP data', wireguard: 'WireGuard' }
const fields: Field[] = [
  { key: 'enabled', label: 'Active', type: 'switch' },
  { key: 'comment', label: 'Name' }, { key: 'ip_proto', label: 'Protocol', type: 'select', options: [{ value: 'tcp', label: 'TCP' }, { value: 'udp', label: 'UDP' }] },
  { key: 'wan_port_start', label: 'First public port', type: 'number', min: 1, max: 65535, required: true }, { key: 'wan_port_end', label: 'Last public port', type: 'number', min: 1, max: 65535, required: true },
  { key: 'lan_ip', label: 'Device IP', required: true }, { key: 'lan_port', label: 'First device port', type: 'number', min: 1, max: 65535, required: true },
  { key: 'src_ip', label: 'Only from this public IP', help: '0.0.0.0 means anyone' }
]
</script>

<template>
  <Page v-slot="{ tab }" title="Ports" :tabs="TABS">
    <Resource
      v-if="tab === 'forward'" title="Port forwarding" description="Make a device on your network reachable from the internet." noun="rule" path="/fw/redir/" toggle="enabled" :fields="fields" :defaults="{ enabled: true, ip_proto: 'tcp', src_ip: '0.0.0.0', comment: '' }"
      :columns="[{ key: 'comment', label: 'Name', format: (v, r) => v || r.hostname || 'Unnamed' }, { key: 'wan_port_start', label: 'Public port', mono: true, format: (v, r) => v === r.wan_port_end ? v : `${v}–${r.wan_port_end}` }, { key: 'ip_proto', label: 'Protocol', format: v => v?.toUpperCase() }, { key: 'lan_ip', label: 'Sent to', mono: true, format: (v, r) => `${v}:${r.lan_port}` }, { key: 'src_ip', label: 'From', mono: true, format: v => v === '0.0.0.0' ? 'Anyone' : v }]"
    />
    <Resource
      v-else-if="tab === 'services'" title="Ports used by the Freebox" description="These win over your own forwarding rules if both use the same port." noun="port" path="/fw/incoming/" :create="false" :remove="false" toggle="enabled"
      :fields="[{ key: 'in_port', label: 'Port', type: 'number', min: 1, max: 65535 }]"
      :columns="[{ key: 'id', label: 'Service', format: v => SERVICES[v] || v }, { key: 'in_port', label: 'Port', mono: true }, { key: 'type', label: 'Protocol', format: v => v?.toUpperCase().replace('_', ' + ') }, { key: 'active', label: 'In use', format: v => v ? 'Yes' : 'No' }, { key: 'netns', label: 'Through', format: v => v === 'vpn' ? 'VPN' : 'Internet' }]"
    />
    <Settings v-else-if="tab === 'dmz'" title="DMZ" description="Sends every unclaimed incoming connection to one device. That device is fully exposed." path="/fw/dmz/" :fields="[{ key: 'enabled', label: 'Enable the DMZ', type: 'switch' }, { key: 'ip', label: 'Device IP' }]" />
    <template v-else>
      <Settings title="UPnP IGD" description="Lets apps and consoles open ports on their own." path="/upnpigd/config/" :fields="[{ key: 'enabled', label: 'Allow devices to open ports', type: 'switch' }, { key: 'version', label: 'Protocol version', type: 'select', options: [{ value: 1, label: '1' }, { value: 2, label: '2' }] }]" />
      <Resource
        title="Ports opened by devices" noun="redirection" path="/upnpigd/redir/" :create="false" empty="No device has opened a port."
        :columns="[{ key: 'desc', label: 'Name' }, { key: 'ext_port', label: 'Public port', mono: true }, { key: 'proto', label: 'Protocol', format: v => v?.toUpperCase() }, { key: 'int_ip', label: 'Sent to', mono: true, format: (v, r) => `${v}:${r.int_port}` }, { key: 'remaining', label: 'Expires in', format: v => v ? duration(v) : 'Never' }]"
      />
    </template>
  </Page>
</template>
