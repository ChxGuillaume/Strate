<script setup lang="ts">
import { FitAddon } from '@xterm/addon-fit'
import { Terminal } from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'

const props = defineProps<{ id: number }>()
const el = useTemplateRef('el')
const terminal = new Terminal({ fontFamily: 'JetBrains Mono, monospace', fontSize: 13, theme: { background: '#0a1a1f', foreground: '#e4ebec', cursor: '#f9775a' } })
const fit = new FitAddon()
let socket: WebSocket
const observer = new ResizeObserver(() => fit.fit())
onMounted(() => {
  terminal.loadAddon(fit)
  terminal.open(el.value!)
  observer.observe(el.value!)
  socket = useSocket(`/vm/${props.id}/console`, data => terminal.write(typeof data === 'string' ? data : new Uint8Array(data)))
  socket.onopen = () => terminal.focus()
  socket.onclose = () => terminal.write('\r\n[Disconnected]\r\n')
  terminal.onData(data => socket.readyState === WebSocket.OPEN && socket.send(new TextEncoder().encode(data)))
})
onBeforeUnmount(() => {
  observer.disconnect()
  socket?.close()
  terminal.dispose()
})
</script>

<template><div ref="el" class="h-[60vh] rounded-md bg-[#0a1a1f] p-3" /></template>
