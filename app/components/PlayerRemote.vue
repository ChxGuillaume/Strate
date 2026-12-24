<script setup lang="ts">
const props = defineProps<{ player: any }>()
const act = useAct()
const base = computed(() => `/player/${props.player.id}/api/v${String(props.player.api_version || '6').split('.')[0]}`)
const status = useFbx(() => `${base.value}/status/`, 5000)
const volume = useFbx(() => `${base.value}/control/volume/`, 5000)
const level = ref(0)
watch(() => volume.data?.volume, v => level.value = v ?? 0, { immediate: true })
const url = ref('')
const channel = ref<number>()
const cmd = (name: string) => act(() => fbx(`${base.value}/control/mediactrl/`, { method: 'POST', body: { cmd: name } })).then(status.refresh)
const setVolume = (body: Dict) => act(() => fbx(`${base.value}/control/volume/`, { method: 'PUT', body })).then(volume.refresh)
const open = (target: string) => act(() => fbx(`${base.value}/control/open`, { method: 'POST', body: { url: target } }), 'Sent to the player').then(status.refresh)
const on = computed(() => status.data?.power_state === 'running')
</script>

<template>
  <Section :title="player.device_name" :description="player.reachable ? on ? `On${status.data.player?.name ? `, playing with ${status.data.player.name}` : ''}` : 'On standby' : 'Unreachable'">
    <div class="space-y-6">
      <div class="flex flex-wrap items-center gap-2">
        <UButton size="lg" color="neutral" variant="outline" icon="i-lucide-skip-back" aria-label="Previous" :disabled="!on" @click="cmd('prev')" /><UButton size="xl" icon="i-lucide-play" aria-label="Play or pause" :disabled="!on" @click="cmd('play_pause')" /><UButton size="lg" color="neutral" variant="outline" icon="i-lucide-square" aria-label="Stop" :disabled="!on" @click="cmd('stop')" /><UButton size="lg" color="neutral" variant="outline" icon="i-lucide-skip-forward" aria-label="Next" :disabled="!on" @click="cmd('next')" />
        <div v-if="volume.data" class="ml-4 flex items-center gap-3"><UButton color="neutral" variant="ghost" :icon="volume.data.mute ? 'i-lucide-volume-x' : 'i-lucide-volume-2'" :aria-label="volume.data.mute ? 'Unmute' : 'Mute'" @click="setVolume({ mute: !volume.data.mute })" /><USlider v-model="level" class="w-40" aria-label="Volume" @change="setVolume({ volume: level })" /><span class="num text-xs">{{ level }}</span></div>
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <form class="flex items-end gap-2" @submit.prevent="open(`tv:?channel=${channel}`)"><UFormField label="Channel number" class="flex-1"><UInput v-model.number="channel" type="number" min="1" required class="w-full" /></UFormField><UButton type="submit" color="neutral" variant="outline" label="Watch" /></form>
        <form class="flex items-end gap-2" @submit.prevent="open(url)"><UFormField label="Open a link" class="flex-1"><UInput v-model="url" type="url" required placeholder="https://" class="w-full" /></UFormField><UButton type="submit" color="neutral" variant="outline" label="Open" /></form>
      </div>
    </div>
  </Section>
</template>
