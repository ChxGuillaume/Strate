<script setup lang="ts">
const props = defineProps<{ title: string, description?: string, path: string, poll?: number, map: (data: any) => [string, any][] }>()
const q = useFbx(() => props.path, props.poll)
</script>

<template>
  <Section :title="title" :description="description"><Loadable :q="q"><Facts :items="map(q.data)" /></Loadable></Section>
</template>
