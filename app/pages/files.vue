<script setup lang="ts">
const TABS = [{ value: 'browse', label: 'Browse' }, { value: 'tasks', label: 'Tasks' }, { value: 'links', label: 'Shared links' }, { value: 'uploads', label: 'Uploads' }]
const act = useAct()
const tasks = useFbx<any[]>('/fs/tasks/', 3000, v => v || [])
const setTask = (t: any, state: string) => act(() => fbx(`/fs/tasks/${t.id}`, { method: 'PUT', body: { state } })).then(tasks.refresh)
const dropTask = (t: any) => act(() => fbx(`/fs/tasks/${t.id}`, { method: 'DELETE' })).then(tasks.refresh)
const VERBS: Record<string, string> = { cat: 'Joining', cp: 'Copying', mv: 'Moving', rm: 'Deleting', archive: 'Archiving', extract: 'Extracting', repair: 'Repairing', hash: 'Hashing' }
const hashes = ref<Record<number, string>>({})
async function showHash(t: any) {
  await act(async () => {
    const res = await fbx(`/fs/tasks/${t.id}/hash`)
    hashes.value[t.id] = res?.hash || res
  })
}
async function copyLink(url: string) {
  await act(() => navigator.clipboard.writeText(url), 'Link copied')
}
</script>

<template>
  <Page v-slot="{ tab }" title="Files" :tabs="TABS">
    <Explorer v-if="tab === 'browse'" @task="tasks.refresh()" />
    <Section v-else-if="tab === 'tasks'" title="File tasks" wide>
      <Loadable :q="tasks" empty="No copy, move or extraction has run recently.">
        <ul class="divide-y divide-default">
          <li v-for="t in tasks.data" :key="t.id" class="py-3 text-sm">
            <div class="flex items-center justify-between gap-4">
              <span class="min-w-0 truncate"><span class="font-medium text-highlighted">{{ VERBS[t.type] || label(t.type) }}</span> {{ (t.src?.[0] || t.from || '').split('/').pop() }}<template v-if="t.src?.length > 1"> and {{ t.src.length - 1 }} more</template></span>
              <span class="flex shrink-0 items-center gap-1">
                <span class="mr-2 text-xs text-muted">{{ t.state === 'failed' ? label(t.error) : t.state === 'running' ? `${byteRate(t.rate)}, ${duration(t.eta)} left` : label(t.state) }}</span>
                <UButton v-if="t.type === 'hash' && t.state === 'done'" size="sm" color="neutral" variant="ghost" label="Show hash" @click="showHash(t)" />
                <UButton v-if="t.state === 'running'" size="sm" color="neutral" variant="ghost" icon="i-lucide-pause" aria-label="Pause" @click="setTask(t, 'paused')" />
                <UButton v-if="t.state === 'paused'" size="sm" color="neutral" variant="ghost" icon="i-lucide-play" aria-label="Resume" @click="setTask(t, 'running')" />
                <UButton size="sm" color="neutral" variant="ghost" icon="i-lucide-x" aria-label="Remove task" @click="dropTask(t)" />
              </span>
            </div>
            <p v-if="hashes[t.id]" class="num mt-1 break-all text-xs">{{ hashes[t.id] }}</p>
            <UProgress v-if="['running', 'paused'].includes(t.state)" class="mt-2" size="xs" color="secondary" :model-value="t.progress / 100" />
          </li>
        </ul>
      </Loadable>
    </Section>
    <Resource
      v-else-if="tab === 'links'" title="Shared links" description="Anyone with the link can open the file. Create one from the file browser." noun="link" path="/share_link/" id-key="token" :create="false" empty="Nothing is shared."
      :columns="[{ key: 'name', label: 'File' }, { key: 'expire', label: 'Expires', format: v => v ? date(v) : 'Never' }, { key: 'fullurl', label: 'Link', mono: true, format: v => v || 'Needs remote access' }]"
    ><template #row="{ row }"><UButton v-if="row.fullurl" size="sm" color="neutral" variant="ghost" icon="i-lucide-copy" aria-label="Copy link" @click="copyLink(row.fullurl)" /></template></Resource>
    <Resource
      v-else title="Recent uploads" noun="upload" path="/upload/" :create="false" :poll="3000" empty="No upload recorded."
      :columns="[{ key: 'upload_name', label: 'File' }, { key: 'dirname', label: 'Folder' }, { key: 'status', label: 'Status', format: label }, { key: 'uploaded', label: 'Sent', format: (v, r) => `${bytes(v)} of ${bytes(r.size)}` }, { key: 'last_update', label: 'Updated', format: date }]"
    ><template #row="{ row, refresh }"><UButton v-if="row.status === 'in_progress'" size="sm" color="neutral" variant="ghost" label="Cancel" @click="act(() => fbx(`/upload/${row.id}/cancel`, { method: 'DELETE' })).then(refresh)" /></template></Resource>
  </Page>
</template>
