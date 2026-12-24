<script setup lang="ts">
const TABS = [{ value: 'tasks', label: 'Tasks' }, { value: 'feeds', label: 'RSS feeds' }, { value: 'speed', label: 'Speed' }, { value: 'settings', label: 'Settings' }]
const act = useAct()
const confirm = useConfirm()
const tasks = useFbx<any[]>('/downloads/', 2500, v => [v || []].flat())
const stats = useFbx('/downloads/stats', 2500)
const adding = ref(false)
const form = ref<Dict>({ urls: '', dir: '', password: '', hash: '' })
const files = ref<File[] | null>(null)
const opened = ref<any>(null)
async function add() {
  const ok = await act(async () => {
    if (form.value.urls.trim()) {
      const body = new URLSearchParams({ download_url_list: form.value.urls.trim() })
      if (form.value.dir) body.set('download_dir', form.value.dir)
      if (form.value.password) body.set('archive_password', form.value.password)
      if (form.value.hash) body.set('hash', form.value.hash)
      const res = await fetch('/api/fbx/downloads/add', { method: 'POST', body }).then(r => r.json())
      if (!res.success) throw new Error(res.msg || res.error_code || res.statusMessage)
    }
    for (const file of files.value || []) {
      const body = new FormData()
      if (form.value.dir) body.set('download_dir', form.value.dir)
      if (form.value.password) body.set('archive_password', form.value.password)
      body.set('download_file', file)
      await fbx('/downloads/add', { method: 'POST', body })
    }
  }, 'Download added')
  if (ok) {
    adding.value = false
    form.value = { urls: '', dir: form.value.dir, password: '', hash: '' }
    files.value = null
  }
  tasks.refresh()
}
const put = (t: any, body: Dict) => act(() => fbx(`/downloads/${t.id}`, { method: 'PUT', body })).then(tasks.refresh)
async function drop(t: any, erase: boolean) {
  if (await confirm(erase ? `Delete “${t.name}” and its files?` : `Remove “${t.name}” from the list?`, erase ? 'The downloaded files are erased too.' : 'Files already downloaded stay on the disk.', erase ? 'Delete files' : 'Remove')) act(() => fbx(`/downloads/${t.id}${erase ? '/erase' : ''}`, { method: 'DELETE' })).then(tasks.refresh)
}
const active = (t: any) => !['stopped', 'done', 'error', 'stopping'].includes(t.status)
const menu = (t: any) => [
  [...(t.status === 'error' ? [{ label: 'Retry', onSelect: () => put(t, { status: 'retry' }) }] : []), ...['high', 'normal', 'low'].map(p => ({ label: `${label(p)} priority`, type: 'checkbox' as const, checked: t.io_priority === p, onSelect: () => put(t, { io_priority: p }) }))],
  [{ label: 'Remove from list', onSelect: () => drop(t, false) }, { label: 'Delete with files', color: 'error' as const, onSelect: () => drop(t, true) }]
]
const setMode = (mode: string) => act(() => fbx('/downloads/throttling', { method: 'PUT', body: { throttling: mode } }), 'Speed mode changed').then(stats.refresh)
const MODES = [{ value: 'normal', label: 'Normal' }, { value: 'slow', label: 'Slow' }, { value: 'hibernate', label: 'Paused' }, { value: 'schedule', label: 'Follow schedule' }]
const feed = ref<any>(null)
const configFields: Field[] = [
  { key: 'max_downloading_tasks', label: 'Downloads at once', type: 'number', min: 1 }, { key: 'download_dir', label: 'Save files to', type: 'path' }, { key: 'use_watch_dir', label: 'Add torrents dropped in a folder', type: 'switch' }, { key: 'watch_dir', label: 'Watched folder', type: 'path', show: f => f.use_watch_dir },
  { key: 'dns1', label: 'DNS server 1' }, { key: 'dns2', label: 'DNS server 2' }
]
const btFields: Field[] = [
  { key: 'bt.max_peers', label: 'Maximum peers', type: 'number' }, { key: 'bt.stop_ratio', label: 'Stop seeding at', type: 'number', unit: '%', help: '150 means 1.5 times the size, 0 never stops' }, { key: 'bt.crypto_support', label: 'Encryption', type: 'select', options: options('unsupported', 'allowed', 'preferred', 'required') }, { key: 'bt.announce_timeout', label: 'Announce timeout', type: 'number', unit: 's' },
  { key: 'bt.main_port', label: 'Main port', type: 'number' }, { key: 'bt.dht_port', label: 'DHT port', type: 'number' }, { key: 'bt.enable_dht', label: 'Find peers with DHT', type: 'switch' }, { key: 'bt.enable_pex', label: 'Exchange peers (PEX)', type: 'switch' }, { key: 'blocklist.sources', label: 'Blocklist URLs', type: 'tags' }
]
const newsFields: Field[] = [
  { key: 'news.server', label: 'Server' }, { key: 'news.port', label: 'Port', type: 'number' }, { key: 'news.user', label: 'User name' }, { key: 'news.password', label: 'Password', type: 'password' }, { key: 'news.nthreads', label: 'Connections', type: 'number' }, { key: 'news.ssl', label: 'Use TLS', type: 'switch' },
  { key: 'news.auto_repair', label: 'Repair damaged files', type: 'switch' }, { key: 'news.lazy_par2', label: 'Fetch repair files only when needed', type: 'switch' }, { key: 'news.auto_extract', label: 'Extract archives', type: 'switch' }, { key: 'news.erase_tmp', label: 'Delete archives once extracted', type: 'switch' }
]
const speed = (key: string, l: string): Field => ({ key, label: l, type: 'number', min: 0, unit: 'B/s', help: '0 means no limit' })
</script>

<template>
  <Page title="Downloads" :tabs="TABS">
    <template #actions>
      <USelect v-if="stats.data" :model-value="stats.data.throttling_is_scheduled ? 'schedule' : stats.data.throttling_mode" :items="MODES" aria-label="Speed mode" class="hidden w-40 sm:flex" @update:model-value="setMode($event)" />
      <UButton icon="i-lucide-plus" label="Add" @click="adding = true" />
    </template>
    <template #default="{ tab }">
      <template v-if="tab === 'tasks'">
        <div v-if="stats.data" class="flex flex-wrap gap-x-10 gap-y-3 border-b border-default py-6 text-sm text-muted">
          <span>Receiving <span class="num text-highlighted">{{ byteRate(stats.data.rx_rate) }}</span></span><span>Sending <span class="num text-highlighted">{{ byteRate(stats.data.tx_rate) }}</span></span><span>Active <span class="num text-highlighted">{{ stats.data.nb_tasks_active }}</span> of <span class="num">{{ stats.data.nb_tasks }}</span></span><span v-if="stats.data.nb_peer != null">Peers <span class="num text-highlighted">{{ stats.data.nb_peer }}</span></span>
        </div>
        <Loadable :q="tasks" empty="No download. Add a link, a magnet or a torrent file." class="mt-6">
          <ul class="divide-y divide-default">
            <li v-for="t in tasks.data" :key="t.id" class="flex items-center gap-4 py-4">
              <UButton color="neutral" variant="outline" class="rounded-full" :icon="active(t) ? 'i-lucide-pause' : 'i-lucide-play'" :aria-label="active(t) ? 'Pause' : 'Resume'" :disabled="t.status === 'done'" @click="put(t, { status: active(t) ? 'stopped' : 'downloading' })" />
              <button type="button" class="min-w-0 flex-1 text-left" @click="opened = t">
                <span class="block truncate text-sm font-medium text-highlighted">{{ t.name }}</span>
                <UProgress class="my-2" size="sm" :color="t.status === 'error' ? 'error' : ['done', 'seeding'].includes(t.status) ? 'success' : 'secondary'" :model-value="t.rx_pct / 100" />
                <span class="flex flex-wrap gap-x-4 text-xs text-muted"><span>{{ t.status === 'error' ? label(t.error) : label(t.status) }}</span><span class="num">{{ (t.rx_pct / 100).toFixed(0) }}% of {{ bytes(t.size) }}</span><span v-if="t.rx_rate" class="num">↓ {{ byteRate(t.rx_rate) }}</span><span v-if="t.tx_rate" class="num">↑ {{ byteRate(t.tx_rate) }}</span><span v-if="t.status === 'downloading' && t.eta">{{ duration(t.eta) }} left</span></span>
              </button>
              <UDropdownMenu :items="menu(t)"><UButton color="neutral" variant="ghost" icon="i-lucide-ellipsis" aria-label="More" /></UDropdownMenu>
            </li>
          </ul>
        </Loadable>
      </template>

      <template v-else-if="tab === 'feeds'">
        <Resource
          title="RSS feeds" noun="feed" path="/downloads/feeds/" :fields="[{ key: 'url', label: 'Feed address', required: true, createOnly: true }, { key: 'auto_download', label: 'Download new items automatically', type: 'switch' }]" :defaults="{ url: '' }"
          :to-body="(f, creating) => creating ? { url: f.url } : { auto_download: f.auto_download }"
          :columns="[{ key: 'title', label: 'Feed', format: (v, r) => v || r.url }, { key: 'nb_unread', label: 'Unread', mono: true }, { key: 'auto_download', label: 'Automatic', format: v => v ? 'Yes' : 'No' }, { key: 'fetch_ts', label: 'Checked', format: date }]"
        >
          <template #actions="{ refresh }"><UButton size="sm" color="neutral" variant="outline" label="Check all" @click="act(() => fbx('/downloads/feeds/fetch', { method: 'POST' }), 'Checking feeds').then(refresh)" /></template>
          <template #row="{ row }"><UButton size="sm" color="neutral" variant="ghost" label="Items" @click="feed = row" /></template>
        </Resource>
        <FeedItems v-if="feed" :key="feed.id" :feed="feed" />
      </template>

      <template v-else-if="tab === 'speed'">
        <Settings
          title="Speed limits" path="/downloads/config/" :transform="(changes, form) => ({ throttling: form.throttling })"
          :fields="[{ key: 'throttling.mode', label: 'Mode', type: 'select', options: MODES }, speed('throttling.normal.rx_rate', 'Normal download'), speed('throttling.normal.tx_rate', 'Normal upload'), speed('throttling.slow.rx_rate', 'Slow download'), speed('throttling.slow.tx_rate', 'Slow upload')]"
        ><template #default="{ form }"><WeekGrid v-if="form.throttling?.schedule?.length === 168" v-model="form.throttling.schedule" :per-day="24" :modes="[{ value: 'normal', label: 'Normal', tone: 'bg-secondary' }, { value: 'slow', label: 'Slow', tone: 'bg-secondary/40' }, { value: 'hibernate', label: 'Paused', tone: 'bg-accented' }]" /></template></Settings>
      </template>

      <template v-else>
        <Settings title="General" path="/downloads/config/" :fields="configFields" />
        <Settings title="BitTorrent" path="/downloads/config/" :fields="btFields" />
        <Settings title="Newsgroups" path="/downloads/config/" :fields="newsFields" />
        <Settings title="RSS" path="/downloads/config/" :fields="[{ key: 'feed.fetch_interval', label: 'Check every', type: 'number', unit: 'min' }, { key: 'feed.max_items', label: 'Items to keep', type: 'number' }]" />
      </template>

      <UModal v-model:open="adding" title="Add downloads" description="HTTP, FTP, magnet links, .torrent or .nzb files.">
        <template #body>
          <form id="add-download" class="space-y-5" @submit.prevent="add">
            <UFormField label="Links, one per line"><UTextarea v-model="form.urls" :rows="4" class="w-full font-mono" /></UFormField>
            <UFileUpload v-model="files" multiple accept=".torrent,.nzb" label="Or drop .torrent and .nzb files" class="min-h-28" />
            <Fields :form="form" :fields="[{ key: 'dir', label: 'Save to (empty for the usual folder)', type: 'path' }, { key: 'password', label: 'Archive password' }, { key: 'hash', label: 'Expected hash', help: 'sha256:… or sha512:…' }]" />
          </form>
        </template>
        <template #footer><UButton type="submit" form="add-download" label="Add downloads" :disabled="!form.urls.trim() && !files?.length" /></template>
      </UModal>
      <DownloadPanel v-model="opened" />
    </template>
  </Page>
</template>
