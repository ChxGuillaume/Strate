<script setup lang="ts">
const props = defineProps<{ title: string, description?: string, path: string, onLabel: string, offLabel: string, strings?: boolean, modes?: string[] }>()
const fields = computed<Field[]>(() => [
  { key: 'use_planning', label: 'Follow this schedule', type: 'switch' },
  ...(props.modes ? [{ key: 'planning_mode', label: 'During scheduled hours', type: 'select' as const, options: options(...props.modes) }] : [])
])
const tones = computed(() => props.strings
  ? [{ value: 'on', label: props.onLabel, tone: 'bg-secondary' }, { value: 'off', label: props.offLabel, tone: 'bg-accented' }]
  : [{ value: false, label: props.onLabel, tone: 'bg-secondary' }, { value: true, label: props.offLabel, tone: 'bg-accented' }])
</script>

<template>
  <Settings :title="title" :description="description" :path="path" :fields="fields">
    <template #default="{ form }">
      <WeekGrid v-if="form.mapping?.length" v-model="form.mapping" :per-day="form.resolution" :modes="tones" />
    </template>
  </Settings>
</template>
