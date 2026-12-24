<script setup lang="ts">
const TABS = [{ value: 'server', label: 'Servers' }, { value: 'users', label: 'Users' }, { value: 'client', label: 'Client' }]
const servers = useFbx<any[]>('/vpn/', 10000)
const pool = useFbx('/vpn/ip_pool/')
const status = useFbx('/vpn_client/status', 5000)
const log = useFbx<string>('/vpn_client/log')
const act = useAct()
const NAMES: Record<string, string> = { openvpn_routed: 'OpenVPN routed', openvpn_bridge: 'OpenVPN bridge', pptp: 'PPTP', ipsec: 'IPsec IKEv2', wireguard: 'WireGuard' }
const serverFields: Field[] = [
  { key: 'enabled', label: 'Run this server', type: 'switch' },
  ...([
    { key: 'enable_ipv4', label: 'IPv4', type: 'switch' }, { key: 'enable_ipv6', label: 'IPv6', type: 'switch' },
    { key: 'port', label: 'Port', type: 'number' }, { key: 'port_ike', label: 'IKE port', type: 'number' }, { key: 'port_nat', label: 'NAT port', type: 'number' },
    { key: 'conf_openvpn.cipher', label: 'Cipher', type: 'select', options: options('chacha20poly1305', 'aes256', 'aes128', 'blowfish') }, { key: 'conf_openvpn.use_tcp', label: 'Use TCP instead of UDP', type: 'switch' }, { key: 'conf_openvpn.disable_fragment', label: 'Disable fragmentation', type: 'switch' },
    { key: 'conf_wireguard.mtu', label: 'MTU', type: 'number', min: 512, max: 1420 }, { key: 'conf_pptp.mppe', label: 'Encryption', type: 'select', options: options('disable', 'require', 'require_128') },
    { key: 'conf_pptp.allowed_auth.mschapv2', label: 'Accept MS-CHAPv2', type: 'switch' }, { key: 'conf_pptp.allowed_auth.chap', label: 'Accept CHAP', type: 'switch' }, { key: 'conf_pptp.allowed_auth.pap', label: 'Accept PAP', type: 'switch' }
  ] as Field[]).map((f): Field => ({ ...f, show: form => form.enabled }))
]
const addresses = computed(() => poolOptions(pool.data))
const nextFree = computed(() => addresses.value.find(a => !a.disabled)?.value || '')
const userFields = computed<Field[]>(() => [
  { key: 'type', label: 'Type', type: 'select', createOnly: true, options: [{ value: 'standard', label: 'Password' }, { value: 'wireguard', label: 'WireGuard' }] }, { key: 'login', label: 'Name', required: true, createOnly: true },
  { key: 'password', label: 'Password', type: 'password', help: '8 to 32 characters', show: f => f.type !== 'wireguard' },
  { key: 'ip_reservation', label: 'Fixed IP', type: 'select', options: addresses.value, help: 'Greyed out addresses are taken', show: f => f.type === 'wireguard' },
  { key: 'ip_reservation', label: 'Fixed IP', help: `Optional${nextFree.value ? `, next free is ${nextFree.value}` : ''}`, show: f => f.type !== 'wireguard' },
  { key: 'conf_wireguard.keepalive', label: 'Keepalive', type: 'number', unit: 's', show: f => f.type === 'wireguard' }, { key: 'conf_wireguard.psk', label: 'Add a preshared key', type: 'switch', show: f => f.type === 'wireguard' }
])
const isWg = (f: Dict) => f.type === 'wireguard'
const isPptp = (f: Dict) => f.type === 'pptp'
const clientFields: Field[] = [
  { key: 'description', label: 'Name', required: true }, { key: 'type', label: 'Type', type: 'select', createOnly: true, options: [{ value: 'wireguard', label: 'WireGuard' }, { value: 'pptp', label: 'PPTP' }] }, { key: 'active', label: 'Connect now', type: 'switch' },
  { key: 'conf_wireguard.remote_addr', label: 'Server IP', show: isWg }, { key: 'conf_wireguard.remote_port', label: 'Server port', type: 'number', show: isWg }, { key: 'conf_wireguard.remote_public_key', label: 'Server public key', show: isWg },
  { key: 'conf_wireguard.remote_preshared_key', label: 'Preshared key', show: isWg }, { key: 'conf_wireguard.local_priv_key', label: 'My private key', type: 'password', show: isWg }, { key: 'local_addr', label: 'My addresses', type: 'tags', help: 'Such as 10.0.0.2/32', show: isWg }, { key: 'conf_wireguard.dns', label: 'DNS servers', type: 'tags', show: isWg },
  { key: 'conf_pptp.remote_host', label: 'Server', show: isPptp }, { key: 'conf_pptp.username', label: 'User name', show: isPptp }, { key: 'conf_pptp.password', label: 'Password', type: 'password', show: isPptp },
  { key: 'conf_pptp.mppe', label: 'Encryption', type: 'select', options: options('disable', 'require', 'require_128'), show: isPptp }, ...['mschapv2', 'mschap', 'chap', 'pap', 'eap'].map((k): Field => ({ key: `conf_pptp.allowed_auth.${k}`, label: `Accept ${k.toUpperCase()}`, type: 'switch', show: isPptp }))
]
const withAddresses = (rows: any[]) => rows.map(r => r.conf_wireguard ? { ...r, local_addr: (r.conf_wireguard.local_addr || []).map((a: any) => `${a.ip}/${a.len}`) } : r)
function clientBody({ id, local_addr, conf_wireguard, conf_pptp, ...rest }: Dict) {
  if (rest.type === 'pptp') return { ...rest, conf_pptp }
  return { ...rest, conf_wireguard: { ...conf_wireguard, local_addr: (local_addr || []).map((a: string) => ({ ip: a.split('/')[0], len: Number(a.split('/')[1] || (a.includes(':') ? 128 : 32)) })) } }
}
async function toggleClient(row: any, refresh: () => any) {
  await act(() => fbx(`/vpn_client/config/${row.id}`, { method: 'PUT', body: { active: !row.active } }), row.active ? 'Disconnecting' : 'Connecting')
  refresh()
  status.refresh()
}
const downloads = (row: any) => (servers.data || []).filter(s => (row.type === 'wireguard') === (s.type === 'wireguard')).map(s => ({
  label: NAMES[s.name] || s.name, to: `/api/fbx/vpn/download_config/${s.name}/${encodeURIComponent(row.login)}/plain`, target: '_blank', external: true, download: `${row.login}-${s.name}.${s.type === 'openvpn' ? 'ovpn' : 'conf'}`
}))
const qr = ref<{ login: string, text: string } | null>(null)
const showQr = (login: string) => act(async () => {
  const server = servers.data?.find(s => s.type === 'wireguard')
  if (!server) throw new Error('This Freebox has no WireGuard server.')
  qr.value = { login, text: await fbx<string>(`/vpn/download_config/${server.name}/${encodeURIComponent(login)}/plain`) }
})
</script>

<template>
  <Page v-slot="{ tab }" title="VPN" :tabs="TABS">
    <template v-if="tab === 'server'">
      <Loadable :q="servers">
        <Settings
          v-for="s in servers.data" :key="s.name" :title="NAMES[s.name] || s.name" :description="`${label(s.state)}, ${s.auth_connection_count} connected`" :path="`/vpn/${s.name}/config/`" :fields="serverFields" @saved="servers.refresh()"
        ><template #default="{ data, form }"><p v-if="form.enabled && data.ip_start" class="num text-xs text-muted">Client addresses {{ data.ip_start }} – {{ data.ip_end }}</p></template></Settings>
      </Loadable>
      <Resource
        title="Connected now" noun="connection" path="/vpn/connection/" :create="false" :poll="5000" empty="Nobody is connected."
        :columns="[{ key: 'user', label: 'User' }, { key: 'vpn', label: 'Server', format: v => NAMES[v] || v }, { key: 'src_ip', label: 'From', mono: true }, { key: 'local_ip', label: 'Local IP', mono: true }, { key: 'auth_time', label: 'Since', format: date }, { key: 'rx_bytes', label: 'Traffic', format: (v, r) => `↓ ${bytes(r.tx_bytes)} ↑ ${bytes(v)}` }]"
      />
    </template>
    <template v-else-if="tab === 'users'">
      <Resource
        title="VPN users" description="Shared by all servers." noun="user" path="/vpn/user/" id-key="login" :fields="userFields" :defaults="{ type: 'wireguard', ip_reservation: nextFree }" @changed="pool.refresh()"
        :columns="[{ key: 'login', label: 'Name' }, { key: 'type', label: 'Type', format: v => v === 'wireguard' ? 'WireGuard' : 'Password' }, { key: 'ip_reservation', label: 'Fixed IP', mono: true, format: v => v || '–' }]"
      ><template #row="{ row }"><UButton v-if="row.type === 'wireguard'" size="sm" color="neutral" variant="ghost" icon="i-lucide-qr-code" label="QR code" loading-auto @click="showQr(row.login)" /><UDropdownMenu :items="downloads(row)"><UButton size="sm" color="neutral" variant="ghost" icon="i-lucide-download" label="Config" /></UDropdownMenu></template></Resource>
      <UModal :open="!!qr" :title="`WireGuard for ${qr?.login}`" description="In the WireGuard app, add a tunnel and scan this code." @update:open="qr = null">
        <template #body>
          <QrCode v-if="qr" :text="qr.text" :label="`WireGuard QR code for ${qr.login}`" class="mx-auto w-full max-w-sm" />
          <p class="mt-4 text-sm text-muted">It contains the private key. Anyone who scans it can connect as this user.</p>
        </template>
      </UModal>
      <Section title="Address pool"><Loadable :q="pool"><Facts :items="[['First', pool.data.ip_start], ['Last', pool.data.ip_end], ...(pool.data.reservations || []).map((r: any) => [r.login, r.ip])]" /></Loadable></Section>
    </template>
    <template v-else>
      <Section title="VPN client" description="Used by the download manager to hide its traffic.">
        <Loadable :q="status">
          <Facts :items="[['State', label(status.data.state)], ['Active', status.data.active_vpn_description], ['Last error', status.data.last_error === 'none' ? null : label(status.data.last_error)], ['Last connected', status.data.last_up ? date(status.data.last_up) : null], ['Address', status.data.ipv4?.ip_mask?.ip], ['Download', status.data.stats && rate(status.data.stats.rate_down)], ['Upload', status.data.stats && rate(status.data.stats.rate_up)]]" />
        </Loadable>
      </Section>
      <Resource
        title="Connections" noun="connection" path="/vpn_client/config/" :fields="clientFields" :map="withAddresses" :to-body="clientBody" :defaults="{ type: 'wireguard', active: false, conf_wireguard: { dns: [] }, local_addr: [], conf_pptp: { mppe: 'require', allowed_auth: { mschapv2: true, mschap: false, chap: false, pap: false, eap: false } } }"
        :columns="[{ key: 'description', label: 'Name' }, { key: 'type', label: 'Type', format: v => v?.toUpperCase() }, { key: 'active', label: 'State', format: v => v ? 'Active' : 'Off' }]"
      ><template #row="{ row, refresh }"><UButton size="sm" color="neutral" variant="ghost" :label="row.active ? 'Disconnect' : 'Connect'" @click="toggleClient(row, refresh)" /></template></Resource>
      <Section title="Log" wide><template #actions><UButton size="sm" color="neutral" variant="outline" label="Refresh" @click="log.refresh()" /></template><pre class="num max-h-80 overflow-auto rounded-md bg-elevated p-4 text-xs whitespace-pre-wrap">{{ log.data || log.error?.message || 'Empty' }}</pre></Section>
    </template>
  </Page>
</template>
