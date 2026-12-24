<script setup lang="ts">
const box = useBox()
const permissions = usePermissions()
const route = useRoute()
const open = ref(false)
const groups = computed(() => NAV.map(g => ({ ...g, items: g.items.filter(i => !i.needs || !box.value?.model_info || box.value.model_info[i.needs]) })))
const term = ref('')
const peers = shallowRef<Peer[]>()
const peersError = ref('')
const device = shallowRef<Peer | null>(null)
async function refreshPeers() {
  try {
    peers.value = await loadPeers()
    peersError.value = ''
  } catch (e: any) {
    peersError.value = e.message
  }
}
const found = computed(() => {
  if (!term.value.trim()) return []
  if (!peers.value) return peersError.value ? [{ label: 'Devices could not be loaded', suffix: peersError.value, icon: 'i-lucide-triangle-alert', disabled: true }] : []
  const matches = sortBy(peers.value.filter(p => hostMatches(p.host, term.value)), p => hostName(p.host).toLowerCase())
  return sortBy(matches, p => p.host.active ? 0 : 1).map(p => ({
    label: hostName(p.host), suffix: [hostIp(p.host), !p.host.active && 'Offline'].filter(Boolean).join(', '), icon: hostIcon(p.host.host_type),
    onSelect: () => {
      device.value = p
      open.value = false
    }
  }))
})
const search = computed(() => [...groups.value.map(g => ({ id: g.label, label: g.label, items: g.items })), { id: 'found-devices', label: 'Devices', ignoreFilter: true, items: found.value }])
const MAIN = ['/', '/internet', '/devices', '/wifi', '/files', '/downloads', '/phone', '/system']
const dock = computed(() => {
  const all = groups.value.flatMap(g => g.items)
  const main = MAIN.flatMap(to => all.filter(i => i.to === to))
  return [...main, ...all.filter(i => i.to === route.path && !MAIN.includes(i.to))]
})
defineShortcuts({ meta_k: { usingInput: true, handler: () => { open.value = !open.value } } })
watch(() => route.fullPath, () => open.value = false)
watch(open, (on) => {
  term.value = ''
  if (on) refreshPeers()
})
const missing = computed(() => ['settings', 'contacts', 'calls', 'explorer', 'downloader', 'pvr', 'profile'].filter(p => permissions.value && !permissions.value[p]))
const hidden = ref(localStorage.getItem('hide-permission-notice') === '1')
watch(hidden, v => localStorage.setItem('hide-permission-notice', v ? '1' : '0'))
async function recheck() {
  const res = await $fetch('/api/auth/session').catch(() => null)
  if (res) permissions.value = res.permissions
}
</script>

<template>
  <div>
    <div v-if="missing.length && !hidden" class="flex flex-wrap items-center gap-x-4 gap-y-2 bg-inverted px-4 py-2.5 text-sm text-inverted sm:px-10">
      <p class="min-w-0 flex-1">Not granted yet: {{ missing.join(', ') }}. In the original Freebox OS, open Paramètres → Gestion des accès → Applications, edit “Strate” and tick them.</p>
      <UButton size="xs" label="Check again" @click="recheck" />
      <button type="button" class="font-semibold underline" @click="hidden = true">Hide</button>
    </div>
    <main><slot /></main>
    <nav aria-label="Pages" class="fixed bottom-3 left-1/2 z-40 flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 gap-0.5 rounded-full bg-default p-1.5 shadow-[0_12px_34px_#0006] sm:bottom-5">
      <NuxtLink
        v-for="i in dock" :key="i.to" :to="i.to" :aria-label="i.label" :title="i.label" class="flex min-h-11 items-center gap-2 rounded-full px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-3 focus-visible:outline-primary xl:px-4"
        :class="[route.path === i.to ? 'bg-primary text-inverted' : 'text-default hover:bg-elevated', !['/', '/internet', '/devices', '/wifi'].includes(i.to) && route.path !== i.to && 'max-sm:hidden']"
      ><UIcon :name="i.icon" class="size-5 lg:hidden" /><span class="max-lg:hidden">{{ i.label }}</span></NuxtLink>
      <button type="button" aria-label="All pages" class="flex min-h-11 items-center gap-2 rounded-full px-3.5 text-sm font-semibold whitespace-nowrap text-default hover:bg-elevated focus-visible:outline-3 focus-visible:outline-primary xl:px-4" @click="open = true"><UIcon name="i-lucide-layout-grid" class="size-5" /><span class="max-lg:hidden">All pages</span><UKbd value="meta" class="max-xl:hidden" /><UKbd value="K" class="max-xl:hidden" /></button>
    </nav>
    <UModal v-model:open="open" title="All pages" description="Search pages and devices, or choose the colours">
      <template #content>
        <UCommandPalette v-model:search-term="term" :groups="search" :loading="!!term && !peers && !peersError" placeholder="Search pages and devices" class="h-[min(34rem,70dvh)]" close @update:open="open = $event" />
        <div class="p-4"><Appearance /></div>
      </template>
    </UModal>
    <HostPanel v-if="peers" v-model="device" @changed="refreshPeers" />
  </div>
</template>
