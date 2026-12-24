<script setup lang="ts">
defineProps<{ items: [string, any][] }>()
</script>

<template>
  <dl class="grid gap-x-8 sm:grid-cols-2">
    <div v-for="[name, value] in items.filter(i => i[1] != null && i[1] !== '')" :key="name" class="flex items-baseline justify-between gap-4 border-b border-default py-2 text-sm">
      <dt class="shrink-0 text-muted">{{ name }}</dt>
      <dd class="num min-w-0 truncate text-xs text-highlighted" :title="String(value)">{{ typeof value === 'boolean' ? (value ? 'Yes' : 'No') : value }}</dd>
    </div>
  </dl>
</template>
