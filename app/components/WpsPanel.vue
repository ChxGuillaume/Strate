<script setup lang="ts">
const act = useAct()
const bss = useFbx<any[]>('/wifi/bss/')
const sessions = useFbx<any[]>('/wifi/wps/sessions/', 3000)
const running = computed(() => sessions.data?.find(s => s.active))
const start = (id: string) => act(() => fbx('/wifi/wps/start/', { method: 'POST', body: { bssid: id } }), 'Press WPS on your device within two minutes').then(sessions.refresh)
const stop = () => act(() => fbx('/wifi/wps/stop/', { method: 'POST', body: { session_id: running.value.id } }), 'WPS stopped').then(sessions.refresh)
const clear = () => act(() => fbx('/wifi/wps/sessions/', { method: 'DELETE' }), 'History cleared').then(sessions.refresh)
</script>

<template>
  <Settings title="WPS" description="Connect a device by pressing a button instead of typing the password." path="/wifi/wps/config/" :fields="[{ key: 'enabled', label: 'Allow WPS', type: 'switch' }]" @saved="bss.refresh()" />
  <Section title="Connect a device">
    <UButton v-if="running" color="neutral" label="Stop waiting" loading @click="stop" />
    <Loadable v-else :q="bss">
      <div class="flex flex-wrap gap-2">
        <UButton v-for="b in bss.data!.filter(b => b.config.wps_enabled)" :key="b.id" color="neutral" variant="outline" icon="i-lucide-radio" :label="`Open on ${b.config.ssid}`" @click="start(b.id)" />
        <p v-if="!bss.data!.some(b => b.config.wps_enabled)" class="text-sm text-muted">No network accepts WPS. It needs WPA2 security and “Allow WPS”.</p>
      </div>
    </Loadable>
  </Section>
  <Section title="Past attempts">
    <template v-if="sessions.data?.length" #actions><UButton size="sm" color="neutral" variant="outline" label="Clear" @click="clear" /></template>
    <Loadable :q="sessions"><ul class="divide-y divide-default text-sm"><li v-for="s in sessions.data" :key="s.id" class="flex justify-between gap-4 py-2"><span>{{ s.ssid }}</span><span class="text-muted">{{ s.active ? 'Waiting' : label(s.result) }}, {{ date(s.start_date) }}</span></li></ul></Loadable>
  </Section>
</template>
