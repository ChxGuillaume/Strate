<script setup lang="ts">
const props = defineProps<{ title: string, description?: string, path: string, putPath?: string, fields: Field[], transform?: (changes: Dict, form: Dict) => any }>()
const emit = defineEmits<{ saved: [] }>()
const q = useFbx(() => props.path)
const act = useAct()
const form = ref<Dict>({})
const saving = ref(false)
watch(() => q.data, (data, old) => {
  if (!old || !Object.keys(diff(old, form.value)).length) form.value = clone(data) || {}
}, { immediate: true })

const shown = computed(() => props.fields.filter(f => f.always || f.type === 'password' || getPath(q.data, f.key) !== undefined))
const changes = computed(() => diff(q.data || {}, form.value))
const dirty = computed(() => Object.keys(changes.value).length > 0)

async function save() {
  saving.value = true
  const body = props.transform ? props.transform(changes.value, form.value) : changes.value
  if (await act(() => fbx(props.putPath || props.path, { method: 'PUT', body }), `${props.title} saved`)) {
    await q.refresh()
    form.value = clone(q.data) || {}
    emit('saved')
  }
  saving.value = false
}
defineExpose({ refresh: () => q.refresh() })
</script>

<template>
  <Section :title="title" :description="description">
    <template v-if="$slots.actions" #actions><slot name="actions" /></template>
    <Loadable :q="q">
      <form class="space-y-6" @submit.prevent="save">
        <slot name="before" :data="q.data" />
        <Fields :form="form" :fields="shown" :disabled="saving" />
        <slot :data="q.data" :form="form" />
        <div v-if="dirty" class="flex gap-2">
          <UButton type="submit" label="Save changes" :loading="saving" />
          <UButton color="neutral" variant="ghost" label="Undo" @click="form = clone(q.data)" />
        </div>
      </form>
    </Loadable>
  </Section>
</template>
