<script setup lang="ts">
const palette = usePalette()
const color = useColorMode()
const at = computed(() => Math.max(0, MODES.findIndex(m => m.value === color.preference)))
const next = computed(() => MODES[(at.value + 1) % MODES.length]!)
const SWATCHES: Record<string, string> = { sunset: 'linear-gradient(135deg, #962f55, #f27a43 60%, #ffc06a)', lagoon: 'linear-gradient(135deg, #0c4b5b, #269a86 60%, #f4e9a3)', red: 'linear-gradient(135deg, #3d2526, #e8301f 60%, #ffd5c8)' }
</script>

<template>
  <div class="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Colours">
    <button
      v-for="p in PALETTES" :key="p.value" type="button" role="radio" :aria-checked="palette === p.value" class="flex items-center gap-2 rounded-full py-1.5 pr-4 pl-1.5 text-sm font-semibold ring ring-default focus-visible:outline-3 focus-visible:outline-primary"
      :class="palette === p.value && 'bg-elevated text-highlighted ring-2 ring-primary'" @click="palette = p.value"
    ><span class="size-7 rounded-full" :style="{ background: SWATCHES[p.value] }" />{{ p.label }}</button>
    <UButton class="ml-auto" color="neutral" variant="ghost" :icon="MODES[at]!.icon" :title="`Theme: ${MODES[at]!.label}`" :aria-label="`Theme: ${MODES[at]!.label}. Switch to ${next.label}`" @click="color.preference = next.value" />
  </div>
</template>
