<script setup lang="ts">
const q = useFbx<any[]>('/lan/routes/', 0, v => v || [])
const act = useAct()
const rows = ref<any[]>([])
watch(() => q.data, d => rows.value = clone(d) || [], { immediate: true })
const dirty = computed(() => JSON.stringify(rows.value) !== JSON.stringify(q.data || []))
async function save() {
  if (await act(() => fbx('/lan/routes/', { method: 'PUT', body: rows.value }), 'Routes saved')) q.refresh()
}
</script>

<template>
  <Section title="Static routes" description="Send traffic for other networks through one of your devices." wide>
    <Loadable :q="{ data: q.data && true, error: q.error, refresh: q.refresh }">
      <form class="space-y-3" @submit.prevent="save">
        <div v-for="(r, i) in rows" :key="i" class="grid items-center gap-2 sm:grid-cols-[auto_1fr_1fr_1fr_auto]">
          <USwitch v-model="r.enabled" aria-label="Enable route" />
          <UInput v-model="r.prefix" required placeholder="192.168.42.0/24" aria-label="Network" /><UInput v-model="r.gateway" required placeholder="Gateway IP" aria-label="Gateway" /><UInput v-model="r.description" placeholder="Note" aria-label="Note" />
          <UButton color="neutral" variant="ghost" icon="i-lucide-trash-2" aria-label="Remove route" @click="rows.splice(i, 1)" />
        </div>
        <p v-if="!rows.length" class="text-sm text-muted">No static route.</p>
        <div class="flex gap-2 pt-2"><UButton color="neutral" variant="outline" icon="i-lucide-plus" label="Add route" @click="rows.push({ enabled: true, prefix: '', gateway: '', description: '' })" /><UButton v-if="dirty" type="submit" label="Save routes" /></div>
      </form>
    </Loadable>
  </Section>
</template>
