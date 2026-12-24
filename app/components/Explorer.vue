<script setup lang="ts">
const emit = defineEmits<{ task: [] }>()
const route = useRoute()
const router = useRouter()
const act = useAct()
const confirm = useConfirm()
const path = computed(() => String(route.query.path || encodePath('/')))
const entries = ref<any[]>()
const cursor = ref('')
const error = ref<any>()
const hidden = ref(false)
const selected = ref(new Set<string>())
const clipboard = ref<{ files: string[], move: boolean } | null>(null)
const conflict = ref('both')
const preview = ref<any>(null)
const prompt = ref<{ title: string, label: string, value: string, run: (value: string) => Promise<unknown> } | null>(null)
const share = ref<{ entry: any, days: number } | null>(null)
const cast = ref<any>(null)
const extract = ref<Dict | null>(null)
const receivers = useFbx<any[]>('/airmedia/receivers/')
const uploads = ref<{ name: string, size: number, sent: number, error?: string, done?: boolean, abort: AbortController }[]>([])
const picker = useTemplateRef<HTMLInputElement>('picker')
const dragging = ref(false)

async function load(more = false) {
  const target = path.value
  try {
    const res = await fbx(`/fs/ls/${encodeURIComponent(target)}?removeHidden=${hidden.value ? 0 : 1}&limit=500${more ? `&cursor=${encodeURIComponent(cursor.value)}` : ''}`)
    if (target !== path.value) return
    const page = (res?.entries || (Array.isArray(res) ? res : [])).filter((e: any) => !['.', '..'].includes(e.name))
    entries.value = [...(more ? entries.value || [] : []), ...page].sort((a, b) => Number(b.type === 'dir') - Number(a.type === 'dir') || a.name.localeCompare(b.name, undefined, { numeric: true }))
    cursor.value = page.length ? res?.cursor || '' : ''
    error.value = undefined
  } catch (e) {
    error.value = e
    entries.value = undefined
  }
}
watch([path, hidden], () => {
  selected.value = new Set()
  entries.value = undefined
  load()
}, { immediate: true })

const crumbs = computed(() => {
  const parts = decodePath(path.value).split('/').filter(Boolean)
  return [{ label: 'Freebox', icon: 'i-lucide-hard-drive', to: { query: { tab: 'browse' } } }, ...parts.map((name, i) => ({ label: name, to: { query: { tab: 'browse', path: encodePath(`/${parts.slice(0, i + 1).join('/')}`) } } }))]
})
const url = (e: any) => `/api/fbx/dl/${encodeURIComponent(e.path)}`
const kind = (e: any) => /^(image|video|audio)\//.exec(e.mimetype || '')?.[1]
const icon = (e: any) => e.type === 'dir' ? 'i-lucide-folder' : ({ image: 'i-lucide-image', video: 'i-lucide-film', audio: 'i-lucide-music' })[kind(e) || ''] || (/zip|rar|tar|7z|compressed/.test(e.mimetype || '') ? 'i-lucide-file-archive' : 'i-lucide-file')
function openEntry(e: any) {
  if (e.type === 'dir') router.push({ query: { tab: 'browse', path: e.link && e.target ? e.target : e.path } })
  else if (kind(e)) preview.value = e
  else download(e)
}
function download(e: any) {
  const a = document.createElement('a')
  a.href = url(e)
  a.download = e.type === 'dir' ? `${e.name}.zip` : e.name
  a.click()
}
function toggle(p: string) {
  const next = new Set(selected.value)
  if (!next.delete(p)) next.add(p)
  selected.value = next
}
async function task(endpoint: string, body: Dict, message: string) {
  const ok = await act(async () => {
    const started = await fbx(`/fs/${endpoint}/`, { method: 'POST', body })
    for (let i = 0; started?.id && i < 20; i++) {
      const t = await fbx(`/fs/tasks/${started.id}`).catch(() => null)
      if (t?.state === 'failed') throw new Error(label(t.error))
      if (!t || t.state === 'done') break
      await new Promise(r => setTimeout(r, 400))
    }
  }, message)
  selected.value = new Set()
  emit('task')
  load()
  return ok
}
const files = computed(() => [...selected.value])
async function remove(list: string[]) {
  if (await confirm(`Delete ${list.length === 1 ? `“${decodePath(list[0]!).split('/').pop()}”` : `${list.length} items`}?`, 'Deleted files cannot be recovered.', 'Delete')) task('rm', { files: list }, 'Deleted')
}
async function paste() {
  const { files, move } = clipboard.value!
  if (await task(move ? 'mv' : 'cp', { files, dst: path.value, mode: conflict.value }, move ? 'Moved' : 'Copied')) clipboard.value = null
}
const ask = (title: string, l: string, value: string, run: (v: string) => Promise<unknown>) => prompt.value = { title, label: l, value, run }
async function submitPrompt() {
  const { value, run } = prompt.value!
  if (await act(() => run(value))) {
    prompt.value = null
    load()
  }
}
const join = (name: string) => encodePath(`${decodePath(path.value).replace(/\/$/, '')}/${name}`)
const newFolder = () => ask('New folder', 'Folder name', '', v => fbx('/fs/mkdir/', { method: 'POST', body: { parent: path.value, dirname: v } }))
const archive = (list: string[]) => ask('Create an archive', 'Archive name', 'archive.zip', v => fbx('/fs/archive/', { method: 'POST', body: { files: list, dst: join(v) } }))
const concat = (list: string[]) => ask('Join files', 'Name of the joined file', '', v => fbx('/fs/cat/', { method: 'POST', body: { files: list, dst: join(v), multi_volumes: list.length === 1, delete_files: false, append: false, overwrite: false } }))
const menu = (e: any) => [
  [{ label: e.type === 'dir' ? 'Download as archive' : 'Download', icon: 'i-lucide-download', onSelect: () => download(e) }, { label: 'Share a link', icon: 'i-lucide-link', onSelect: () => share.value = { entry: e, days: 7 } }, ...(kind(e) && kind(e) !== 'audio' ? [{ label: 'Play on a screen', icon: 'i-lucide-cast', onSelect: () => cast.value = e }] : [])],
  [{ label: 'Rename', icon: 'i-lucide-pencil', onSelect: () => ask('Rename', 'New name', e.name, v => fbx('/fs/rename/', { method: 'POST', body: { src: e.path, dst: v } })) }, { label: 'Copy', icon: 'i-lucide-copy', onSelect: () => clipboard.value = { files: [e.path], move: false } }, { label: 'Move', icon: 'i-lucide-scissors', onSelect: () => clipboard.value = { files: [e.path], move: true } }],
  e.type === 'dir'
    ? [{ label: 'Archive', icon: 'i-lucide-file-archive', onSelect: () => archive([e.path]) }]
    : [{ label: 'Extract here', icon: 'i-lucide-package-open', onSelect: () => extract.value = { src: e.path, dst: path.value, password: '', delete_archive: false, overwrite: false } }, { label: 'Archive', icon: 'i-lucide-file-archive', onSelect: () => archive([e.path]) }, { label: 'Compute SHA-256', icon: 'i-lucide-hash', onSelect: () => act(() => fbx('/fs/hash/', { method: 'POST', body: { src: e.path, hash_type: 'sha256' } }), 'Hash started, see Tasks') }, ...(/\.par2$/i.test(e.name) ? [{ label: 'Repair with par2', icon: 'i-lucide-wrench', onSelect: () => task('repair', { src: e.path, delete_archive: false }, 'Repaired') }] : []), ...(/\.0*1$/.test(e.name) ? [{ label: 'Join volumes', icon: 'i-lucide-combine', onSelect: () => concat([e.path]) }] : [])],
  [{ label: 'Delete', icon: 'i-lucide-trash-2', color: 'error' as const, onSelect: () => remove([e.path]) }]
]
async function createShare() {
  const { entry, days } = share.value!
  await act(async () => {
    const link = await fbx('/share_link/', { method: 'POST', body: { path: entry.path, expire: days ? Math.floor(Date.now() / 1000) + days * 86400 : 0, fullurl: '' } })
    if (!link.fullurl) throw new Error('Link created, but remote access is off so it has no public address. Turn it on under Internet → Settings.')
    await navigator.clipboard?.writeText(link.fullurl)
    share.value = null
  }, 'Link copied')
}
async function play(receiver: any) {
  const e = cast.value
  await act(async () => {
    let media = e.path
    if (kind(e) === 'video') {
      const link = await fbx('/share_link/', { method: 'POST', body: { path: e.path, expire: Math.floor(Date.now() / 1000) + 21600, fullurl: '' } })
      if (!link.fullurl) throw new Error('Videos are sent through a shared link, which needs remote access.')
      media = link.fullurl
    }
    await fbx(`/airmedia/receivers/${encodeURIComponent(receiver.name)}/`, { method: 'POST', body: { action: 'start', media_type: kind(e), media, password: '' } })
    cast.value = null
  }, `Playing on ${receiver.name}`)
}
async function send(list: FileList | null | undefined) {
  const dir = path.value
  for (const file of Array.from(list || [])) {
    uploads.value.push({ name: file.name, size: file.size, sent: 0, abort: new AbortController() })
    const item = uploads.value.at(-1)!
    try {
      await uploadFile(file, dir, { signal: item.abort.signal, onProgress: n => item.sent = n, onConflict: () => confirm(`Replace “${file.name}”?`, 'A file with this name already exists here.', 'Replace') })
      item.done = true
    } catch (e: any) {
      item.error = e.message
    }
    if (dir === path.value) load()
  }
}
const uploading = computed(() => uploads.value.some(u => !u.done && !u.error))
onBeforeRouteLeave(async () => !uploading.value || confirm('Leave and stop the upload?', undefined, 'Leave'))
onBeforeUnmount(() => uploads.value.forEach(u => u.abort.abort()))
</script>

<template>
  <div class="py-6" @dragover.prevent="dragging = true" @dragleave.self="dragging = false" @drop.prevent="dragging = false; send($event.dataTransfer?.files)">
    <div class="mb-4 flex flex-wrap items-center gap-3">
      <UBreadcrumb :items="crumbs" class="min-w-0 flex-1" />
      <USwitch v-model="hidden" size="sm" label="Hidden files" />
      <UButton color="neutral" variant="outline" icon="i-lucide-folder-plus" label="New folder" @click="newFolder" />
      <UButton icon="i-lucide-upload" label="Upload" @click="picker!.click()" />
      <input ref="picker" type="file" multiple hidden @change="send(picker!.files); picker!.value = ''">
    </div>
    <div v-if="files.length || clipboard" class="mb-3 flex flex-wrap items-center gap-2 rounded-md bg-elevated px-3 py-2 text-sm">
      <template v-if="files.length">
        <span class="mr-auto">{{ files.length }} selected</span>
        <UButton size="sm" color="neutral" variant="ghost" label="Copy" @click="clipboard = { files, move: false }; selected = new Set()" /><UButton size="sm" color="neutral" variant="ghost" label="Move" @click="clipboard = { files, move: true }; selected = new Set()" />
        <UButton size="sm" color="neutral" variant="ghost" label="Archive" @click="archive(files)" /><UButton v-if="files.length > 1" size="sm" color="neutral" variant="ghost" label="Join" @click="concat(files)" /><UButton size="sm" color="error" variant="ghost" label="Delete" @click="remove(files)" />
      </template>
      <template v-else-if="clipboard">
        <span class="mr-auto">{{ clipboard.files.length }} to {{ clipboard.move ? 'move' : 'copy' }}. Open the destination, then paste.</span>
        <USelect v-model="conflict" size="sm" aria-label="If a file exists" :items="[{ value: 'both', label: 'Keep both' }, { value: 'overwrite', label: 'Overwrite' }, { value: 'recent', label: 'Keep the newest' }, { value: 'skip', label: 'Skip existing' }]" />
        <UButton size="sm" label="Paste here" @click="paste" /><UButton size="sm" color="neutral" variant="ghost" label="Cancel" @click="clipboard = null" />
      </template>
    </div>
    <ul v-if="uploads.length" class="mb-4 space-y-2 rounded-md bg-elevated p-3 text-sm" aria-label="Uploads">
      <li v-for="(u, i) in uploads" :key="i" class="flex items-center gap-3">
        <span class="min-w-0 flex-1 truncate">{{ u.name }}</span><span class="text-xs" :class="u.error ? 'text-error' : 'text-muted'">{{ u.error || (u.done ? 'Done' : `${bytes(u.sent)} of ${bytes(u.size)}`) }}</span>
        <UProgress v-if="!u.done && !u.error" size="xs" class="w-32" :model-value="u.sent" :max="u.size || 1" /><UButton v-if="!u.done && !u.error" size="xs" color="neutral" variant="ghost" label="Cancel" @click="u.abort.abort()" />
      </li>
      <li v-if="!uploading"><UButton size="xs" color="neutral" variant="ghost" label="Clear list" @click="uploads = []" /></li>
    </ul>
    <div class="min-h-80 rounded-lg" :class="dragging && 'outline-2 outline-dashed outline-primary'">
      <Loadable :q="{ data: entries, error, refresh: () => load() }" empty="This folder is empty. Drop files here to upload them.">
        <ul class="divide-y divide-default border-y border-default">
          <li v-for="e in entries" :key="e.path" class="group flex items-center gap-3 px-2 hover:bg-elevated/60">
            <UCheckbox :model-value="selected.has(e.path)" :aria-label="`Select ${e.name}`" @update:model-value="toggle(e.path)" />
            <button type="button" class="flex min-w-0 flex-1 items-center gap-3 py-2.5 text-left text-sm" @click="openEntry(e)"><UIcon :name="icon(e)" class="size-5 shrink-0" :class="e.type === 'dir' ? 'text-secondary' : 'text-muted'" /><span class="truncate text-highlighted">{{ e.name }}</span></button>
            <span class="num hidden w-20 text-right text-xs text-muted sm:block">{{ e.type === 'dir' ? '' : bytes(e.size) }}</span><span class="hidden w-40 text-right text-xs text-muted md:block">{{ date(e.modification) }}</span>
            <UDropdownMenu :items="menu(e)"><UButton size="sm" color="neutral" variant="ghost" icon="i-lucide-ellipsis" :aria-label="`Actions for ${e.name}`" /></UDropdownMenu>
          </li>
        </ul>
        <UButton v-if="cursor && (entries?.length || 0) >= 500" class="mt-3" color="neutral" variant="outline" label="Load more" @click="load(true)" />
      </Loadable>
    </div>

    <UModal :open="!!preview" :title="preview?.name" :description="bytes(preview?.size)" :ui="{ content: 'max-w-4xl' }" @update:open="o => { if (!o) preview = null }">
      <template #body>
        <img v-if="kind(preview) === 'image'" :src="url(preview)" :alt="preview.name" class="mx-auto max-h-[70vh]">
        <video v-else-if="kind(preview) === 'video'" :src="url(preview)" controls autoplay class="max-h-[70vh] w-full" />
        <audio v-else :src="url(preview)" controls autoplay class="w-full" />
      </template>
    </UModal>
    <UModal :open="!!prompt" :title="prompt?.title" description=" " @update:open="o => { if (!o) prompt = null }">
      <template #body><form v-if="prompt" class="flex items-end gap-2" @submit.prevent="submitPrompt"><UFormField :label="prompt.label" class="flex-1"><UInput v-model="prompt.value" required autofocus class="w-full" /></UFormField><UButton type="submit" label="OK" /></form></template>
    </UModal>
    <UModal :open="!!extract" title="Extract archive" :description="extract ? decodePath(extract.src) : ''" @update:open="o => { if (!o) extract = null }">
      <template #body><Fields v-if="extract" :form="extract" :fields="[{ key: 'dst', label: 'Extract into', type: 'path' }, { key: 'password', label: 'Archive password' }, { key: 'overwrite', label: 'Replace existing files', type: 'switch' }, { key: 'delete_archive', label: 'Delete the archive afterwards', type: 'switch' }]" /></template>
      <template #footer><UButton label="Extract" @click="task('extract', extract!, 'Extracted'); extract = null" /></template>
    </UModal>
    <UModal :open="!!share" :title="`Share “${share?.entry.name}”`" description="Anyone with the link can download it." @update:open="o => { if (!o) share = null }">
      <template #body><UFormField v-if="share" label="Link expires after"><USelect v-model="share.days" class="w-full" :items="[{ value: 1, label: '1 day' }, { value: 7, label: '1 week' }, { value: 30, label: '30 days' }, { value: 0, label: 'Never' }]" /></UFormField></template>
      <template #footer><UButton label="Create and copy link" @click="createShare" /></template>
    </UModal>
    <UModal :open="!!cast" title="Play on a screen" :description="cast?.name" @update:open="o => { if (!o) cast = null }">
      <template #body><Loadable :q="receivers" empty="No AirMedia screen found."><div class="flex flex-wrap gap-2"><UButton v-for="r in receivers.data" :key="r.name" color="neutral" variant="outline" icon="i-lucide-tv" :label="r.name" :disabled="cast && r.capabilities && !r.capabilities[kind(cast)!]" @click="play(r)" /></div></Loadable></template>
    </UModal>
  </div>
</template>
