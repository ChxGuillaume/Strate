<script setup lang="ts">
const TABS = [{ value: 'status', label: 'Status' }, { value: 'display', label: 'Display and lights' }, { value: 'standby', label: 'Standby' }, { value: 'notifications', label: 'Notifications' }, { value: 'access', label: 'This browser' }]
const act = useAct()
const confirm = useConfirm()
const system = useFbx('/system/', 5000)
const update = useFbx('/update/', 15000)
const lcd = useFbx('/lcd/config/')
const standby = useFbx('/standby/status')
const strip = useFbx('/ledstrip/status')
const language = useFbx('/lang/')
const box = useBox()
const permissions = usePermissions()
const sensorName = (key: string, fallback: string) => [...(system.data?.sensors || []), ...(system.data?.fans || [])].find((s: any) => s.id === key)?.name || fallback
const temps = computed(() => [['temp_cpu0', 'Processor 0'], ['temp_cpu1', 'Processor 1'], ['temp_cpu2', 'Processor 2'], ['temp_cpu3', 'Processor 3'], ['temp_t1', 'Board']].map(([key, name], i) => ({ key: key!, label: sensorName(key!, name!), color: `var(--line-${i + 1})` })))
const fans = computed(() => [{ key: 'fan0_speed', label: sensorName('fan0_speed', 'Fan'), color: 'var(--flow-down)' }])
async function power(kind: 'reboot' | 'shutdown') {
  const off = kind === 'shutdown'
  if (await confirm(off ? 'Shut down the Freebox?' : 'Restart the Freebox?', off ? 'Internet, Wi-Fi and phone stop until someone turns it back on by hand.' : 'Internet, Wi-Fi and phone stop for a few minutes.', off ? 'Shut down' : 'Restart')) act(() => fbx(`/system/${kind}/`, { method: 'POST' }), off ? 'Shutting down' : 'Restarting')
}
const setLanguage = (lang: string) => act(() => fbx('/lang/', { method: 'POST', body: { lang } }), 'Language changed').then(language.refresh)
async function unpair() {
  const saved = await $fetch<{ password: boolean, passkey: boolean }>('/api/auth/login').catch(() => null)
  const back = saved?.password || saved?.passkey ? 'You can come back with a saved sign-in.' : 'You will need to press “Oui” on the Freebox again to come back.'
  if (!await confirm('Sign this browser out?', back, 'Sign out')) return
  await $fetch('/api/auth/session', { method: 'DELETE' })
  permissions.value = null
  navigateTo('/pair')
}
const NOTIFS = options('phone', 'download', 'security', 'box_state', 'lan_host', 'password_change')
const lcdFields = computed<Field[]>(() => [
  { key: 'brightness', label: 'Screen brightness', type: 'number', min: 0, max: 100, unit: '%' }, { key: 'orientation', label: 'Screen angle', type: 'number', unit: '°' }, { key: 'orientation_forced', label: 'Lock the screen angle', type: 'switch' }, { key: 'hide_wifi_key', label: 'Hide the Wi-Fi password on screen', type: 'switch' }, { key: 'hide_status_led', label: 'Turn off the status light', type: 'switch' },
  { key: 'screensaver', label: 'Screensaver', type: 'select', options: [{ value: 'disabled', label: 'Always on' }, { value: 'on', label: 'Screensaver' }, { value: 'night', label: 'Screensaver at night' }] },
  { key: 'led_strip_enabled', label: 'Light strip', type: 'switch' }, { key: 'led_strip_brightness', label: 'Light strip brightness', type: 'number', min: 0, max: 100, unit: '%' }, { key: 'led_strip_animation', label: 'Light strip animation', type: 'select', options: options(...(lcd.data?.available_led_strip_animations || [])) }
])
</script>

<template>
  <Page title="System" :tabs="TABS">
    <template #actions><UButton color="neutral" variant="outline" icon="i-lucide-rotate-cw" label="Restart" @click="power('reboot')" /><UButton color="error" variant="ghost" icon="i-lucide-power" aria-label="Shut down" @click="power('shutdown')" /></template>
    <template #default="{ tab }">
      <template v-if="tab === 'status'">
        <Loadable :q="system">
          <Section title="Temperatures and fans">
            <div class="grid grid-cols-2 gap-6 sm:grid-cols-3"><div v-for="s in [...(system.data.sensors || []).map((s: any) => ({ ...s, unit: '°C' })), ...(system.data.fans || []).map((f: any) => ({ ...f, unit: 'rpm' }))]" :key="s.id"><p class="truncate text-xs text-muted">{{ s.name }}</p><p class="font-display text-2xl font-semibold text-highlighted tabular-nums">{{ s.value }} <span class="text-sm font-normal text-muted">{{ s.unit }}</span></p></div></div>
          </Section>
          <Section title="About">
            <Facts :items="[['Model', system.data.model_info?.pretty_name], ['Firmware', system.data.firmware_version], ['Up for', duration(system.data.uptime_val)], ['Update', label(update.data?.state)], ['Update progress', update.data?.upgrade_state?.percent ? `${update.data.upgrade_state.percent}%` : null], ['Serial', system.data.serial], ['MAC', system.data.mac], ['Board', system.data.board_name], ['Main disk', label(system.data.disk_status)], ['Authenticated on the network', system.data.box_authenticated]]" />
            <ul v-if="system.data.expansions?.length" class="mt-6 text-sm"><li v-for="e in system.data.expansions" :key="e.slot" class="flex justify-between border-b border-default py-2"><span class="text-muted">Expansion slot {{ e.slot }}</span><span>{{ e.present ? `${label(e.type)}${e.supported ? '' : ', unsupported'}` : 'Empty' }}</span></li></ul>
          </Section>
        </Loadable>
        <History title="Temperature" db="temp" :series="temps" :format="v => `${Math.round(v)} °C`" />
        <History title="Fan speed" db="temp" :series="fans" :format="v => `${Math.round(v)} rpm`" />
        <Settings v-if="box?.model_info?.has_usb3_enable" title="USB" path="/system/" :fields="[{ key: 'usb3_enable', label: 'USB 3', type: 'switch', help: 'Turning it off can improve 2.4 GHz Wi-Fi' }]" />
        <Section title="Freebox language"><Loadable :q="language"><USelect class="w-48" aria-label="Language" :model-value="language.data.lang" :items="(language.data.avalaible || language.data.available || []).map((value: string) => ({ value, label: ({ fra: 'Français', eng: 'English', ita: 'Italiano' } as Dict)[value] || value }))" @update:model-value="setLanguage(String($event))" /></Loadable></Section>
      </template>
      <template v-else-if="tab === 'display'">
        <Settings title="Screen and lights" path="/lcd/config/" :fields="lcdFields" />
        <Planning v-if="box?.model_info?.has_led_strip" title="Light strip hours" :description="strip.data?.use_planning && strip.data.next_change ? `Next change ${date(strip.data.next_change)}` : 'Paint the hours when the light strip should be off.'" path="/ledstrip/planning/" on-label="Lit" off-label="Off" />
      </template>
      <Planning v-else-if="tab === 'standby'" title="Standby hours" :description="standby.data?.use_planning && standby.data.next_change ? `Next change ${date(standby.data.next_change)}` : 'Save power when nobody needs the network.'" path="/standby/config/" on-label="Awake" off-label="Standby" :modes="standby.data?.available_planning_modes || ['wifi_off', 'standby']" />
      <Resource
        v-else-if="tab === 'notifications'" title="Devices that get notifications" description="Phones add themselves from the Freebox apps." noun="device" path="/notif/targets" item-path="/notif/targets/" :create="false" empty="No phone gets notifications."
        :fields="[{ key: 'name', label: 'Name' }, { key: 'subscriptions', label: 'Notify about', type: 'multi', options: NOTIFS }]" :columns="[{ key: 'name', label: 'Device' }, { key: 'type', label: 'Type', format: label }, { key: 'subscriptions', label: 'Notified about', format: v => (v || []).map(label).join(', ') }, { key: 'last_use', label: 'Last used', format: date }]"
      />
      <Section v-if="tab === 'access'" title="Colours" description="Saved in this browser."><Appearance /></Section>
      <SavedLogins v-if="tab === 'access'" />
      <Section v-if="tab === 'access'" title="This browser" description="What the Freebox lets this browser do. Change it in the original Freebox OS, under Gestion des accès.">
        <Facts :items="Object.entries(permissions || {}).map(([k, v]): [string, any] => [label(k), v])" />
        <UButton class="mt-6" color="neutral" variant="outline" label="Sign out" @click="unpair" />
      </Section>
    </template>
  </Page>
</template>
