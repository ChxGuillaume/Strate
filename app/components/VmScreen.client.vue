<script setup lang="ts">
const props = defineProps<{ id: number }>()
const el = useTemplateRef('el')
const state = ref('Connecting')
let rfb: any
onMounted(async () => {
  const { default: RFB } = await import('@novnc/novnc')
  if (!el.value) return
  rfb = new RFB(el.value, `${location.origin.replace(/^http/, 'ws')}/_ws/vm/${props.id}/vnc`)
  rfb.scaleViewport = true
  rfb.addEventListener('connect', () => state.value = '')
  rfb.addEventListener('disconnect', () => state.value = 'Disconnected')
})
onBeforeUnmount(() => {
  try {
    rfb?.disconnect()
  } catch {
    rfb = null
  }
})
</script>

<template>
  <div class="flex h-full flex-col gap-2">
    <div class="flex items-center gap-3 text-sm text-muted"><UButton size="sm" color="neutral" variant="outline" label="Send Ctrl+Alt+Del" @click="rfb?.sendCtrlAltDel()" />{{ state }}</div>
    <div ref="el" class="min-h-0 flex-1" />
  </div>
</template>
