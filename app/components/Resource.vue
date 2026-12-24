<script setup lang="ts">
interface Column { key: string, label: string, format?: (value: any, row: any) => any, mono?: boolean }
const props = withDefaults(defineProps<{
  title: string
  noun: string
  description?: string
  path: string
  createPath?: string
  itemPath?: string
  columns: Column[]
  fields?: Field[]
  idKey?: string
  create?: boolean
  edit?: boolean
  remove?: boolean
  toggle?: string
  defaults?: Dict
  poll?: number
  empty?: string
  map?: (data: any) => any[]
  order?: (row: any) => string | number | undefined
  toBody?: (form: Dict, creating: boolean) => any
}>(), { idKey: 'id', create: true, edit: true, remove: true, fields: () => [] })
const emit = defineEmits<{ changed: [] }>()

const q = useFbx<any[]>(() => props.path, props.poll, v => props.map ? props.map(v || []) : v || [])
const rows = computed(() => props.order ? sortBy(q.data || [], props.order) : q.data)
const act = useAct()
const confirm = useConfirm()
const open = ref(false)
const saving = ref(false)
const original = ref<any>(null)
const form = ref<Dict>({})
const url = (row: any) => `${props.itemPath || props.path}${encodeURIComponent(getPath(row, props.idKey))}`

function start(row: any = null) {
  original.value = row
  form.value = clone(row || props.defaults || {})
  open.value = true
}
async function save() {
  saving.value = true
  const creating = !original.value
  const body = props.toBody ? props.toBody(form.value, creating) : creating ? form.value : diff(original.value, form.value)
  const ok = await act(
    () => fbx(creating ? props.createPath || props.path : url(original.value), { method: creating ? 'POST' : 'PUT', body }),
    `${label(props.noun)} ${creating ? 'added' : 'saved'}`
  )
  if (ok) {
    open.value = false
    q.refresh()
    emit('changed')
  }
  saving.value = false
}
async function drop(row: any) {
  if (!await confirm(`Delete this ${props.noun}?`, 'This cannot be undone.', 'Delete')) return
  await act(() => fbx(url(row), { method: 'DELETE' }), `${label(props.noun)} deleted`)
  q.refresh()
  emit('changed')
}
async function flip(row: any, value: boolean) {
  const body = {}
  setPath(body, props.toggle!, value)
  await act(() => fbx(url(row), { method: 'PUT', body }))
  q.refresh()
}
const visibleFields = computed(() => props.fields.filter(f => !f.createOnly || !original.value))
defineExpose({ refresh: () => q.refresh(), start })
</script>

<template>
  <Section :title="title" :description="description" wide>
    <template #actions>
      <slot name="actions" :refresh="q.refresh" :rows="q.data" />
      <UButton v-if="create && fields.length" icon="i-lucide-plus" color="neutral" variant="outline" size="sm" :label="`Add ${noun}`" @click="start()" />
    </template>
    <Loadable :q="q" :empty="empty">
      <div class="-mx-4 overflow-x-auto sm:mx-0">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-default text-left text-muted">
              <th v-if="toggle" class="w-12 py-2 pl-4 sm:pl-0"><span class="sr-only">Enabled</span></th>
              <th v-for="c in columns" :key="c.key" class="px-4 py-2 font-medium first:sm:pl-0">{{ c.label }}</th>
              <th class="w-px"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-default">
            <tr v-for="(row, i) in rows" :key="getPath(row, idKey) ?? i">
              <td v-if="toggle" class="py-2.5 pl-4 sm:pl-0"><USwitch size="sm" :aria-label="`Enable ${noun}`" :model-value="!!getPath(row, toggle)" @update:model-value="flip(row, !!$event)" /></td>
              <td v-for="c in columns" :key="c.key" class="max-w-72 truncate px-4 py-2.5 first:text-highlighted first:sm:pl-0" :class="c.mono && 'num text-xs'">
                <slot :name="`cell-${c.key.replaceAll('.', '-')}`" :row="row" :value="getPath(row, c.key)">{{ (c.format ? c.format(getPath(row, c.key), row) : getPath(row, c.key)) ?? '–' }}</slot>
              </td>
              <td class="py-1.5 pr-4 sm:pr-0">
                <div class="flex justify-end gap-1">
                  <slot name="row" :row="row" :refresh="q.refresh" />
                  <UButton v-if="edit && fields.length" size="sm" color="neutral" variant="ghost" icon="i-lucide-pencil" :aria-label="`Edit ${noun}`" @click="start(row)" />
                  <UButton v-if="remove" size="sm" color="neutral" variant="ghost" icon="i-lucide-trash-2" :aria-label="`Delete ${noun}`" @click="drop(row)" />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </Loadable>

    <USlideover v-model:open="open" :title="`${original ? 'Edit' : 'Add'} ${noun}`" description=" ">
      <template #body>
        <form :id="`form-${path}`" @submit.prevent="save"><Fields :form="form" :fields="visibleFields" :disabled="saving" /><slot name="form" :form="form" /></form>
      </template>
      <template #footer>
        <UButton type="submit" :form="`form-${path}`" :loading="saving" :label="original ? 'Save changes' : `Add ${noun}`" />
        <UButton color="neutral" variant="ghost" label="Cancel" @click="open = false" />
      </template>
    </USlideover>
  </Section>
</template>
