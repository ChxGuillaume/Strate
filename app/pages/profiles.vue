<script setup lang="ts">
const profiles = useFbx<any[]>('/profile')
const controls = useFbx<any[]>('/network_control', 15000, v => v || [])
const hosts = useFbx<any[]>('/lan/browser/pub/')
const act = useAct()
const confirm = useConfirm()
const migration = useFbx('/network_control/migrate')
const name = ref('')
const control = (id: number) => controls.data?.find(c => c.profile_id === id)
const MODES: Record<string, string> = { allowed: 'Internet allowed', denied: 'Internet blocked', webonly: 'Web only' }
async function add() {
  if (await act(() => fbx('/profile/', { method: 'POST', body: { name: name.value, url: '/resources/images/profile/profile_01.png' } }), 'Profile added')) name.value = ''
  profiles.refresh()
  controls.refresh()
}
async function drop(p: any) {
  if (!await confirm(`Delete ${p.name}?`, 'Its devices go back to unrestricted access.', 'Delete')) return
  await act(() => fbx(`/profile/${p.id}`, { method: 'DELETE' }), 'Profile deleted')
  profiles.refresh()
}
async function update(id: number, body: Dict, message: string) {
  await act(() => fbx(`/network_control/${id}`, { method: 'PUT', body: { ...body, profile_id: id } }), message)
  controls.refresh()
}
const pause = (id: number, mode: string, minutes: number) => update(id, { override: true, override_mode: mode, override_until: minutes ? Math.floor(Date.now() / 1000) + minutes * 60 : 0 }, 'Override applied')
const overrides = (id: number) => (['denied', 'allowed'] as const).map(mode => [['For 30 minutes', 30], ['For 2 hours', 120], ['Until I undo it', 0]].map(([l, m]) => ({ label: `${mode === 'denied' ? 'Block' : 'Allow'} ${String(l).toLowerCase()}`, onSelect: () => pause(id, mode, Number(m)) })))
const devices = computed(() => (hosts.data || []).map(h => ({ value: h.l2ident.id.toUpperCase(), label: hostName(h) })))
const HOLIDAYS = [{ value: ':fr_bank_holidays', label: 'Bank holidays' }, ...['a', 'b', 'c', 'corse'].map(z => ({ value: `:fr_school_holidays_${z}`, label: `School holidays, ${z === 'corse' ? 'Corsica' : `zone ${z.toUpperCase()}`}` }))]
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Holidays']
const ruleRows = (rows: any[]) => rows.map(r => ({ ...r, days: (r.weekdays || []).flatMap((on: boolean, i: number) => on ? [i] : []), from: toClock((r.start_time || 0) / 60), to: toClock((r.end_time || 0) / 60) }))
const ruleBody = ({ days, from, to, ...rule }: Dict) => ({ ...rule, weekdays: DAYS.map((_, i) => days.includes(i)), start_time: toMinutes(from) * 60, end_time: toMinutes(to) * 60 })
const ruleFields: Field[] = [
  { key: 'name', label: 'Name', required: true }, { key: 'mode', label: 'During this time', type: 'select', options: Object.entries(MODES).map(([value, l]) => ({ value, label: l })) }, { key: 'days', label: 'Days', type: 'multi', options: DAYS.map((l, value) => ({ value, label: l })) },
  { key: 'from', label: 'From (HH:MM)', help: '5 minute steps' }, { key: 'to', label: 'To (HH:MM)', help: '5 minute steps' }, { key: 'enabled', label: 'Active', type: 'switch' }
]
</script>

<template>
  <Page title="Access profiles">
    <Section title="New profile" description="Group a person's devices, then decide when they can go online.">
      <form class="flex gap-2" @submit.prevent="add"><UInput v-model="name" required placeholder="Name" aria-label="Profile name" class="w-64" /><UButton type="submit" color="neutral" label="Add profile" /></form>
      <div v-if="migration.data && !migration.data.default_mode_migrated" class="mt-4 flex items-center justify-between gap-4 rounded-md bg-elevated px-4 py-3 text-sm">
        <span>This Freebox still uses the old “blocked by default” rules.</span><UButton size="sm" color="neutral" variant="outline" label="Migrate" @click="act(() => fbx('/network_control/migrate', { method: 'POST' }), 'Rules migrated').then(migration.refresh)" />
      </div>
    </Section>
    <Loadable :q="profiles" empty="No profile yet.">
      <div v-for="p in profiles.data" :key="p.id" class="border-b border-default py-8 last:border-0">
        <div class="flex flex-wrap items-center gap-3">
          <h2 class="font-display text-xl font-semibold text-highlighted">{{ p.name }}</h2>
          <UBadge v-if="control(p.id)" :color="control(p.id).current_mode === 'denied' ? 'warning' : 'success'" variant="subtle" :icon="control(p.id).current_mode === 'denied' ? 'i-lucide-ban' : 'i-lucide-check'" :label="MODES[control(p.id).current_mode]" />
          <span v-if="control(p.id)?.override" class="text-sm text-muted">Override {{ control(p.id).override_until ? `until ${date(control(p.id).override_until)}` : 'until undone' }}</span>
          <span v-else-if="control(p.id)?.next_change" class="text-sm text-muted">Changes {{ date(control(p.id).next_change) }}</span>
          <div class="ml-auto flex gap-2">
            <UButton v-if="control(p.id)?.override" size="sm" label="Undo override" @click="update(p.id, { override: false }, 'Back to the rules')" />
            <UDropdownMenu v-else :items="overrides(p.id)"><UButton size="sm" color="neutral" variant="outline" trailing-icon="i-lucide-chevron-down" label="Override" /></UDropdownMenu>
            <UButton size="sm" color="neutral" variant="ghost" icon="i-lucide-trash-2" aria-label="Delete profile" @click="drop(p)" />
          </div>
        </div>
        <div class="mt-5 grid gap-5 sm:grid-cols-2">
          <UFormField label="Devices"><USelectMenu class="w-full" multiple value-key="value" :items="devices" placeholder="Choose devices" :model-value="(control(p.id)?.macs || []).map((m: string) => m.toUpperCase())" @update:model-value="update(p.id, { macs: $event }, 'Devices saved')" /></UFormField>
          <UFormField label="Holidays calendar" help="Used by rules that include “Holidays”"><USelect class="w-full" multiple :items="HOLIDAYS" placeholder="None" :model-value="(control(p.id)?.cdayranges || []).flatMap((c: string) => c.split(','))" @update:model-value="update(p.id, { cdayranges: $event }, 'Calendar saved')" /></UFormField>
        </div>
        <Resource
          title="Rules" noun="rule" :path="`/network_control/${p.id}/rules`" :create-path="`/network_control/${p.id}/rules/`" :item-path="`/network_control/${p.id}/rules/`" toggle="enabled" :fields="ruleFields" :map="ruleRows" :to-body="ruleBody" :defaults="{ mode: 'denied', days: [0, 1, 2, 3, 4], from: '21:00', to: '07:00', enabled: true }"
          :columns="[{ key: 'name', label: 'Name' }, { key: 'mode', label: 'Effect', format: v => MODES[v] || v }, { key: 'days', label: 'Days', format: v => v.map((d: number) => DAYS[d]).join(', ') }, { key: 'from', label: 'Hours', mono: true, format: (v, r) => `${v} – ${r.to}` }]"
        />
      </div>
    </Loadable>
  </Page>
</template>
