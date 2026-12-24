const ICONS: Record<string, string> = {
  workstation: 'monitor', laptop: 'laptop', smartphone: 'smartphone', tablet: 'tablet', printer: 'printer', vg_console: 'gamepad-2', television: 'tv', nas: 'hard-drive',
  ip_camera: 'cctv', ip_phone: 'phone', networking_device: 'router', multimedia_device: 'speaker', car: 'car', watch: 'watch', light: 'lightbulb', outlet: 'plug', appliances: 'refrigerator',
  thermostat: 'thermometer', shutter: 'blinds'
}
export const hostIcon = (type?: string) => `i-lucide-${ICONS[type || ''] || (type?.startsWith('freebox') ? 'box' : 'circle-help')}`
export const hostName = (host: any) => host?.primary_name || host?.names?.[0]?.name || host?.vendor_name || host?.l2ident?.id || 'Unknown device'
export const hostIps = (host: any, af = 'ipv4'): string[] => (host?.l3connectivities || []).filter((c: any) => c.af === af)
  .sort((a: any, b: any) => Number(b.active) - Number(a.active) || Number(a.addr.startsWith('fe80')) - Number(b.addr.startsWith('fe80'))).map((c: any) => c.addr)
export const hostIp = (host: any, af = 'ipv4') => hostIps(host, af)[0]
export const hostMatches = (host: any, text: string) => [hostName(host), host.vendor_name, host.l2ident?.id, ...hostIps(host), ...hostIps(host, 'ipv6')].join(' ').toLowerCase().includes(text.trim().toLowerCase())
export const BANDS: Record<string, string> = { '2d4g': '2.4 GHz', '5g': '5 GHz', '6g': '6 GHz', '60g': '60 GHz' }

export function ipKey(addr?: string) {
  if (!addr) return undefined
  if (!addr.includes(':')) return addr.split('.').map(part => part.padStart(3, '0')).join('.')
  const [head = '', tail] = addr.toLowerCase().split('::')
  const left = head.split(':').filter(Boolean)
  const right = (tail || '').split(':').filter(Boolean)
  return [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right].map(part => part.padStart(4, '0')).join(':')
}

export function between<T>(list: T[], from: T | undefined, to: T) {
  const start = from === undefined ? -1 : list.indexOf(from)
  const end = list.indexOf(to)
  return start < 0 || end < 0 ? [to] : list.slice(Math.min(start, end), Math.max(start, end) + 1)
}

export function sortBy<T>(rows: T[], value: (row: T) => string | number | undefined, descending = false) {
  return rows.map(row => ({ row, key: value(row) })).sort((a, b) => {
    if (a.key === undefined || b.key === undefined) return Number(a.key === undefined) - Number(b.key === undefined)
    const order = typeof a.key === 'string' ? a.key.localeCompare(String(b.key)) : a.key - Number(b.key)
    return descending ? -order : order
  }).map(({ row }) => row)
}
