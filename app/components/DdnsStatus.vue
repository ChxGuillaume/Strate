<script setup lang="ts">
const props = defineProps<{ provider: string }>()
const q = useFbx(() => `/connection/ddns/${props.provider}/status/`)
const TEXT: Record<string, string> = { ok: 'Up to date', wait: 'Updating', reqfail: 'Request failed', authfail: 'Wrong credentials', nocredential: 'Missing credentials', ipinval: 'Invalid IP', hostinval: 'Unknown host name', abuse: 'Blocked by the provider', dnserror: 'DNS error', unavailable: 'Provider unavailable', nowan: 'No public IP', disabled: 'Off' }
</script>

<template>
  <p v-if="q.data" class="text-sm text-muted">{{ TEXT[q.data.status] || label(q.data.status) }}<template v-if="q.data.last_refresh">, last updated {{ ago(q.data.last_refresh) }}</template></p>
</template>
