<script setup lang="ts">
const props = defineProps<{ bss: any, bandOf: (id: any) => string }>()
const act = useAct()
const open = ref(false)
const combos = ref<number[][]>([])
const current = ref('')
const base = computed(() => `/wifi/bss/${encodeURIComponent(props.bss.id)}/mlo`)
watch(open, async (isOpen) => {
  if (!isOpen) return
  await act(async () => {
    combos.value = await fbx(`${base.value}/allowed_comb`) || []
    current.value = JSON.stringify((await fbx(`${base.value}/config`)).partners)
  })
})
const items = computed(() => ['[]', ...combos.value.map(c => JSON.stringify(c))].map(value => ({ value, label: value === '[]' ? 'Off' : JSON.parse(value).map(props.bandOf).join(' + ') })))
async function save() {
  if (await act(() => fbx(`${base.value}/config`, { method: 'PUT', body: { partners: JSON.parse(current.value) } }), 'Multi-link saved')) open.value = false
}
</script>

<template>
  <UModal v-model:open="open" title="Wi-Fi 7 multi-link" description="Lets compatible devices use several bands at once.">
    <UButton size="sm" color="neutral" variant="ghost" label="Multi-link" />
    <template #body><URadioGroup v-model="current" :items="items" /></template>
    <template #footer><UButton label="Save" @click="save" /></template>
  </UModal>
</template>
