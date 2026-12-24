<script setup lang="ts">
const TABS = [{ value: 'tiles', label: 'Controls' }, { value: 'cameras', label: 'Cameras' }, { value: 'nodes', label: 'Objects' }, { value: 'pairing', label: 'Add an object' }]
const act = useAct()
const tileset = ref<number | null>(null)
const tiles = useFbx<any[]>(() => `/home/tileset/${tileset.value ?? 'all'}`, 5000)
const cameras = useFbx<any[]>('/camera/')
const nodes = useFbx<any[]>('/home/nodes')
const adapters = useFbx<any[]>('/home/adapters')
const nodeName = (id: number) => nodes.data?.find(n => n.id === id)?.label
const send = (tile: any, data: any, value: any) => act(() => fbx(`/home/endpoints/${tile.node_id}/${data.ep_id}`, { method: 'PUT', body: { value } })).then(() => setTimeout(tiles.refresh, 500))
const show = (d: any) => d.value_type === 'bool' ? (d.value ? 'On' : 'Off') : d.value == null ? '–' : `${d.value}${d.ui?.unit ? ` ${d.ui.unit}` : ''}`
const writable = (d: any) => d.ui?.access?.includes('w')
const setAdapter = (a: any, on: boolean) => act(() => fbx(`/home/adapters/${a.id}`, { method: 'PUT', body: { status: on ? 'active' : 'disabled' } })).then(adapters.refresh)
</script>

<template>
  <Page v-slot="{ tab }" title="Home" :tabs="TABS">
    <div v-if="tab === 'tiles'" class="py-8">
      <UButton v-if="tileset != null" color="neutral" variant="ghost" icon="i-lucide-arrow-left" label="All controls" class="mb-4" @click="tileset = null" />
      <Loadable :q="tiles" empty="No home object is paired with this Freebox.">
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <article v-for="(t, i) in tiles.data" :key="`${t.node_id}-${i}`" class="rounded-lg bg-elevated p-5">
            <header class="mb-4 flex items-start justify-between gap-2"><div><h2 class="font-display font-semibold text-highlighted">{{ t.label || nodeName(t.node_id) || label(t.type) }}</h2><p v-if="t.group?.label" class="text-xs text-muted">{{ t.group.label }}</p></div><UButton v-if="t.action === 'tileset' && tileset == null" size="xs" color="neutral" variant="ghost" label="More" @click="tileset = t.node_id" /></header>
            <ul class="space-y-3">
              <li v-for="d in t.data" :key="d.ep_id" class="flex min-h-8 items-center justify-between gap-3 text-sm">
                <span class="text-muted">{{ d.label }}</span>
                <UButton v-if="writable(d) && d.value_type === 'void'" size="sm" color="neutral" variant="outline" :label="d.label" @click="send(t, d, null)" />
                <USwitch v-else-if="writable(d) && d.value_type === 'bool'" :aria-label="d.label" :model-value="!!d.value" @update:model-value="send(t, d, $event)" />
                <UInput v-else-if="writable(d)" class="w-28" size="sm" :aria-label="d.label" :type="d.value_type === 'string' ? 'text' : 'number'" :model-value="d.value" @change="send(t, d, d.value_type === 'string' ? ($event.target as HTMLInputElement).value : Number(($event.target as HTMLInputElement).value))" />
                <span v-else class="num text-highlighted">{{ show(d) }}</span>
              </li>
            </ul>
          </article>
        </div>
      </Loadable>
    </div>
    <div v-else-if="tab === 'cameras'" class="py-8">
      <Loadable :q="cameras" empty="No camera."><div class="grid gap-6 lg:grid-cols-2"><figure v-for="c in cameras.data" :key="c.id"><video controls muted playsinline preload="none" class="aspect-video w-full rounded-lg bg-inverted" :src="`/api/fbx${c.stream_url}`" /><figcaption class="mt-2 text-sm text-highlighted">{{ c.name }}</figcaption></figure></div></Loadable>
    </div>
    <template v-else-if="tab === 'nodes'">
      <Resource title="Objects" noun="object" path="/home/nodes" item-path="/home/nodes/" :create="false" :fields="[{ key: 'label', label: 'Name' }]" :columns="[{ key: 'label', label: 'Name' }, { key: 'type.label', label: 'Type', format: (v, r) => v || label(r.category) }, { key: 'status', label: 'Status', format: label }]" />
      <Section title="Radio adapters"><Loadable :q="adapters"><ul class="space-y-4"><li v-for="a in adapters.data" :key="a.id"><USwitch :label="a.label" :description="label(a.status)" :model-value="a.status === 'active'" :disabled="a.status === 'unplugged'" @update:model-value="setAdapter(a, $event)" /></li></ul></Loadable></Section>
    </template>
    <HomePairing v-else :adapters="adapters.data || []" />
  </Page>
</template>
