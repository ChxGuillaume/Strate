<script setup lang="ts">
const props = defineProps<{ form: Dict, fields: Field[], disabled?: boolean }>()
const visible = computed(() => props.fields.filter(f => !f.show || f.show(props.form)))
const get = (f: Field) => getPath(props.form, f.key)
const set = (f: Field, value: unknown) => setPath(props.form, f.key, value)
</script>

<template>
  <div class="grid gap-x-8 gap-y-5 sm:grid-cols-2">
    <template v-for="f in visible" :key="f.key">
      <USwitch
        v-if="f.type === 'switch'" class="sm:col-span-2" :model-value="!!get(f)" :label="f.label" :description="f.help"
        :disabled="disabled" @update:model-value="set(f, $event)"
      />
      <UFormField v-else :label="f.label" :help="f.help" :required="f.required" :class="['textarea', 'tags', 'path', 'multi'].includes(f.type!) && 'sm:col-span-2'">
        <USelect v-if="f.type === 'select'" class="w-full" :items="f.options" :model-value="get(f)" :disabled="disabled" @update:model-value="set(f, $event)" />
        <USelect v-else-if="f.type === 'multi'" class="w-full" multiple :items="f.options" :model-value="get(f) || []" :disabled="disabled" @update:model-value="set(f, $event)" />
        <UInputTags v-else-if="f.type === 'tags'" class="w-full" add-on-blur :model-value="(get(f) || []).filter(Boolean)" :disabled="disabled" @update:model-value="set(f, $event)" />
        <UTextarea v-else-if="f.type === 'textarea'" class="w-full font-mono" :rows="6" autoresize :model-value="get(f)" :disabled="disabled" @update:model-value="set(f, $event)" />
        <FolderInput v-else-if="f.type === 'path'" :model-value="get(f)" @update:model-value="set(f, $event)" />
        <UInput v-else-if="f.type === 'datetime'" type="datetime-local" class="w-full" :required="f.required" :model-value="toLocalInput(get(f))" :disabled="disabled" @update:model-value="set(f, fromLocalInput(String($event)))" />
        <UInput
          v-else class="w-full" :type="f.type || 'text'" :min="f.min" :max="f.max" :required="f.required" :disabled="disabled"
          :autocomplete="f.type === 'password' ? 'new-password' : 'off'" :placeholder="f.type === 'password' ? 'Unchanged' : undefined"
          :model-value="get(f)" @update:model-value="set(f, f.type === 'number' ? ($event === '' ? undefined : Number($event)) : $event)"
        >
          <template v-if="f.unit" #trailing><span class="text-xs text-muted">{{ f.unit }}</span></template>
        </UInput>
      </UFormField>
    </template>
  </div>
</template>
