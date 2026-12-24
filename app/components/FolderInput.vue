<script setup lang="ts">
const model = defineModel<string>()
const props = defineProps<{ files?: boolean }>()
const open = ref(false)
const current = ref(encodePath('/'))
const entries = ref<any[]>([])
const act = useAct()

async function browse(path: string) {
  await act(async () => {
    const res = await fbx(`/fs/ls/${encodeURIComponent(path)}?onlyFolder=${props.files ? 0 : 1}&removeHidden=1`)
    entries.value = (res?.entries || res || []).filter((e: any) => e.name !== '.')
    current.value = path
  })
}
watch(open, (isOpen) => {
  if (isOpen) browse(props.files ? encodePath('/') : model.value || encodePath('/'))
})
function pick(path: string) {
  model.value = path
  open.value = false
}
</script>

<template>
  <div class="flex gap-2">
    <UInput class="flex-1" readonly :model-value="model ? decodePath(model) : ''" placeholder="Nothing selected" />
    <UModal v-model:open="open" :title="files ? 'Choose a file' : 'Choose a folder'" :description="decodePath(current)">
      <UButton color="neutral" variant="outline" icon="i-lucide-folder-search" label="Browse" />
      <template #body>
        <ul class="max-h-80 overflow-y-auto">
          <li v-for="e in entries" :key="e.path">
            <UButton block color="neutral" variant="ghost" class="justify-start" :icon="e.type === 'dir' ? 'i-lucide-folder' : 'i-lucide-file'" :label="e.name" @click="e.type === 'dir' ? browse(e.path) : pick(e.path)" />
          </li>
          <li v-if="!entries.length" class="text-sm text-muted">This folder is empty.</li>
        </ul>
      </template>
      <template v-if="!files" #footer><UButton label="Use this folder" @click="pick(current)" /></template>
    </UModal>
  </div>
</template>
