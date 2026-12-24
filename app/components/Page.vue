<script setup lang="ts">
const props = defineProps<{ title: string, tabs?: { value: string, label: string }[] }>()
const tab = useTab(props.tabs?.[0]?.value || '')
useHead({ title: () => `${props.title} · Strate` })
</script>

<template>
  <div>
    <header class="relative h-52 overflow-hidden sm:h-72">
      <svg viewBox="0 0 1360 800" preserveAspectRatio="xMidYMin slice" class="absolute inset-0 size-full max-sm:left-1/4" aria-hidden="true"><LayersArt :cx="880" :top="120" /></svg>
      <div class="absolute inset-x-0 bottom-12 mx-auto flex max-w-[80rem] flex-wrap items-end justify-between gap-4 px-4 sm:bottom-16 sm:px-10">
        <h1 class="huge text-5xl text-highlighted sm:text-7xl lg:text-8xl">{{ title }}</h1>
        <div class="flex flex-wrap items-center gap-2 [&_button]:bg-default [&_button.bg-primary]:bg-primary"><slot name="actions" /></div>
      </div>
    </header>
    <div class="relative -mt-9 min-h-[calc(100dvh-11rem)] rounded-t-[2.75rem] bg-default pb-32 sm:min-h-[calc(100dvh-15.75rem)]">
      <div class="mx-auto w-full max-w-[80rem] px-4 pt-6 sm:px-10">
        <nav v-if="tabs" :aria-label="`${title} sections`" class="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
          <NuxtLink v-for="t in tabs" :key="t.value" :to="{ query: { tab: t.value } }" :aria-current="t.value === tab ? 'page' : undefined" class="flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-3 focus-visible:-outline-offset-2 focus-visible:outline-primary" :class="t.value === tab ? 'bg-accented text-highlighted' : 'text-muted hover:bg-elevated'">{{ t.label }}</NuxtLink>
        </nav>
        <div class="[&>.loadable]:my-8"><slot :tab="tab" /></div>
      </div>
    </div>
  </div>
</template>
