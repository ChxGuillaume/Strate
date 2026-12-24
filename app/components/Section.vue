<script setup lang="ts">
defineProps<{ title: string, description?: string, wide?: boolean }>()
</script>

<template>
  <section class="border-b border-default py-10 last:border-0" :class="!wide && 'lg:grid lg:grid-cols-[17rem_1fr] lg:gap-12'">
    <header class="mb-5 flex items-start justify-between gap-4" :class="!wide && 'lg:mb-0 lg:flex-col lg:justify-start'">
      <div>
        <h2 class="font-display text-2xl leading-tight font-black tracking-tight text-highlighted">{{ title }}</h2>
        <p v-if="description" class="mt-1 max-w-prose text-sm text-muted">{{ description }}</p>
      </div>
      <div v-if="$slots.actions" class="flex shrink-0 flex-wrap gap-2"><slot name="actions" /></div>
    </header>
    <div class="min-w-0"><slot /></div>
  </section>
</template>
