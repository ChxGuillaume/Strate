<script setup lang="ts">
import { encode } from 'uqr'

const props = defineProps<{ text: string, label: string }>()
const code = computed(() => encode(props.text, { border: 4 }))
const path = computed(() => code.value.data.flatMap((row, y) => row.map((dark, x) => dark ? `M${x} ${y}h1v1h-1z` : '')).join(''))
</script>

<template>
  <svg :viewBox="`0 0 ${code.size} ${code.size}`" role="img" :aria-label="label" shape-rendering="crispEdges" class="rounded-2xl bg-white"><path :d="path" fill="#000" /></svg>
</template>
