export interface Peer { host: any, link: string, station?: any }

export async function loadStations() {
  const aps = await fbx<any[]>('/wifi/ap/') || []
  const lists = await Promise.all(aps.map(async (ap) => {
    const stations = await fbx<any[]>(`/wifi/ap/${ap.id}/stations/`).catch(() => []) || []
    return stations.map(station => ({ ...station, ap: ap.id, band: ap.config?.band }))
  }))
  return lists.flat()
}

export async function loadPeers(): Promise<Peer[]> {
  const interfaces = await fbx<any[]>('/lan/browser/interfaces/') || []
  const [hosts, stations] = await Promise.all([
    Promise.all(interfaces.filter(i => i.host_count).map(async i => (await fbx<any[]>(`/lan/browser/${i.name}/`) || []).map(h => ({ ...h, interface: h.interface || i.name })))),
    loadStations().catch(() => [])
  ])
  const byMac = new Map(stations.map(s => [s.mac.toLowerCase(), s]))
  return hosts.flat().map((host) => {
    const station = byMac.get(host.l2ident?.id?.toLowerCase())
    return { host, station, link: station?.band || 'wired' }
  })
}

export function usePeers(poll: number) {
  const peers = shallowRef<Peer[]>()
  const error = ref<Error>()
  let running = false
  async function refresh() {
    if (running) return
    running = true
    try {
      peers.value = await loadPeers()
      error.value = undefined
    } catch (e: any) {
      error.value = e
    }
    running = false
  }
  let timer: ReturnType<typeof setInterval>
  onMounted(() => {
    refresh()
    timer = setInterval(() => document.hidden || refresh(), poll)
  })
  onBeforeUnmount(() => clearInterval(timer))
  return reactive({ data: peers, error, refresh })
}
