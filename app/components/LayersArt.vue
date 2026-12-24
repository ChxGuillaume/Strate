<script setup lang="ts">
const props = withDefaults(defineProps<{ width?: number, cx?: number, top?: number, gap?: number, k?: number, squash?: number }>(), { width: 1360, cx: 680, top: 252, gap: 88, k: 1, squash: 0.27 })
const slabs = computed(() => LAYERS.map((layer, i) => {
  const turn = 0.6 + i * 0.5
  const y = props.top + i * props.gap
  const at = (dy: number, share = 1) => blob(props.cx, y + dy, layer.r * props.k * share, turn, 1.12, props.squash)
  return { ...layer, face: at(0), sides: [20, 17, 14, 11, 8, 5, 2].map(z => at(z)), shadow: at(38, 1.02), lines: [0.86, 0.7, 0.54].map(share => at(0, share)) }
}).reverse())
</script>

<template>
  <g aria-hidden="true">
    <path :d="blob(cx, top + 190, 760 * k, 1.2, 1.2, 0.75)" fill="var(--b1)" opacity="0.55" />
    <path :d="blob(cx, top + 210, 600 * k, 0.8, 1.2, 0.7)" fill="var(--b1)" />
    <slot />
    <template v-for="s in slabs" :key="s.link">
      <path :d="s.shadow" fill="var(--sheet)" opacity="0.35" />
      <path v-for="(d, i) in s.sides" :key="i" :d="d" :style="{ fill: `color-mix(in srgb, ${s.tone} 62%, var(--sheet))` }" />
      <path :d="s.face" :fill="s.tone" />
      <path v-for="(d, i) in s.lines" :key="`l${i}`" :d="d" fill="none" stroke="var(--ink)" opacity="0.28" />
    </template>
  </g>
</template>
