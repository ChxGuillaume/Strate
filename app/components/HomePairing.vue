<script setup lang="ts">
const props = defineProps<{ adapters: any[] }>()
const act = useAct()
const adapter = ref<number>()
const kind = ref('node::domus::sercomm::doorswitch')
const step = ref<any>(null)
const values = ref<any[]>([])
let timer: ReturnType<typeof setTimeout>
const KINDS = [{ value: 'node::domus::sercomm::doorswitch', label: 'Opening detector' }, { value: 'node::domus::sercomm::pir', label: 'Movement detector' }, { value: 'node::domus::sercomm::keyfob', label: 'Alarm remote' }, { value: 'node::domus::freebox::secmod', label: 'Security module' }]
const current = computed(() => props.adapters.find(a => a.id === adapter.value))
const isDomus = computed(() => /domus/.test(current.value?.type?.name || ''))
const url = () => `/home/pairing/${adapter.value}`
async function poll() {
  clearTimeout(timer)
  await act(async () => {
    const next = await fbx(url())
    if (next?.pageid !== step.value?.pageid) values.value = (next?.fields || []).map((f: any) => f.widget === 'input' ? f.text || '' : ['checkbox', 'select'].includes(f.widget) ? false : null)
    step.value = next
    if (next?.refresh) timer = setTimeout(poll, next.refresh)
  })
}
async function start() {
  if (await act(() => fbx(url(), { method: 'POST', body: { op: 'start', ...(isDomus.value && { type: kind.value }) } }))) poll()
}
async function next(index: number) {
  const fields = values.value.map((v, i) => i === index ? true : v)
  if (await act(() => fbx(url(), { method: 'POST', body: { op: 'next', session: step.value.session, pageid: step.value.pageid, fields } }))) poll()
}
async function stop() {
  clearTimeout(timer)
  const session = step.value?.session
  step.value = null
  if (session) await act(() => fbx(url(), { method: 'POST', body: { op: 'stop', session } }))
}
onBeforeUnmount(() => step.value ? stop() : clearTimeout(timer))
</script>

<template>
  <Section title="Add an object" description="Choose what you want to pair, then follow the steps from the Freebox.">
    <form v-if="!step" class="max-w-sm space-y-5" @submit.prevent="start">
      <UFormField label="Adapter"><USelect v-model="adapter" class="w-full" placeholder="Choose an adapter" :items="adapters.map(a => ({ value: a.id, label: a.label }))" /></UFormField>
      <UFormField v-if="isDomus" label="Object"><USelect v-model="kind" class="w-full" :items="KINDS" /></UFormField>
      <UButton type="submit" label="Start pairing" :disabled="adapter == null" />
    </form>
    <div v-else class="max-w-md space-y-4 rounded-lg bg-elevated p-6" aria-live="polite">
      <template v-for="(f, i) in (step.fields as any[])" :key="i">
        <p v-if="f.widget === 'label'">{{ f.text }}</p>
        <UInput v-else-if="f.widget === 'input'" v-model="values[i]" class="w-full" aria-label="Answer" />
        <UCheckbox v-else-if="['checkbox', 'select'].includes(f.widget)" v-model="values[i]" :label="f.text" />
        <UProgress v-else-if="f.widget === 'progress'" :model-value="Number(f.text)" />
        <p v-else-if="f.widget === 'display_qrcode'" class="num break-all text-sm">{{ f.text }}</p>
        <UButton v-else :label="f.text" :color="f.widget === 'bar_button_left' ? 'neutral' : 'primary'" :variant="f.widget === 'bar_button_left' ? 'outline' : 'solid'" class="mr-2" @click="next(i)" />
      </template>
      <UButton color="neutral" variant="ghost" label="Stop pairing" @click="stop" />
    </div>
  </Section>
</template>
