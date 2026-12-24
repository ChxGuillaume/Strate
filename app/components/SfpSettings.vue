<script setup lang="ts">
const status = useFbx('/sfp/status', 10000)
const config = useFbx('/sfp/config/')
const facts = computed((): [string, any][] => status.data
  ? [['Module', status.data.present], ['Link', status.data.link], ['Supported', status.data.supported], ['Type', status.data.type], ['Power OK', status.data.power_good], ['Vendor', status.data.vendor_name], ['Part', status.data.part_number], ['Revision', status.data.hardware_rev], ['Serial', status.data.serial_number]]
  : [])
</script>

<template>
  <Settings
    title="SFP+ port" path="/sfp/config/"
    :fields="[{ key: 'sfp_type_forced', label: 'Force the module type', type: 'switch' }, { key: 'sfp_type_forced_value', label: 'Module type', type: 'select', options: options(...(config.data?.available_sfp_types || [])), show: f => f.sfp_type_forced }]"
  ><template #before><Facts :items="facts" /></template></Settings>
</template>
