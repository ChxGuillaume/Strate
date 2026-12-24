<script setup lang="ts">
const props = defineProps<{ port: any }>()
const emit = defineEmits<{ changed: [] }>()
const stats = useFbx(() => `/switch/port/${props.port.id}/stats`, 5000)
const SPEEDS = ['auto', '10', '100', '1000', '2500', '10000'].map(value => ({ value, label: value === 'auto' ? 'Automatic' : `${Number(value) >= 1000 ? `${Number(value) / 1000} Gb/s` : `${value} Mb/s`}` }))
</script>

<template>
  <Settings
    :title="`Port ${port.name || port.id}`" :description="port.link === 'up' ? `Connected, ${port.mode}` : 'Nothing plugged in'" :path="`/switch/port/${port.id}`"
    :fields="[{ key: 'speed', label: 'Speed', type: 'select', options: SPEEDS }, { key: 'duplex', label: 'Duplex', type: 'select', options: options('auto', 'half', 'full') }]" @saved="emit('changed')"
  >
    <template #before>
      <Facts
        v-if="port.link === 'up' && stats.data" :items="[
          ['Devices', port.mac_list?.map((m: any) => m.hostname || m.name || m.mac).join(', ')], ['Receiving', rate(stats.data.rx_bytes_rate)], ['Sending', rate(stats.data.tx_bytes_rate)],
          ['Received', bytes(stats.data.rx_good_bytes)], ['Sent', bytes(stats.data.tx_bytes)], ['Receive errors', stats.data.rx_err_packets], ['Collisions', stats.data.tx_collisions]
        ]"
      />
    </template>
  </Settings>
</template>
