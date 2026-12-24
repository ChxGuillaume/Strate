<script setup lang="ts">
const props = defineProps<{ bandOf: (id: any) => string }>()
const act = useAct()
const q = useFbx('/wifi/diag')
const TEXT: Record<string, string> = { all: 'Several settings differ from the recommended ones', network_disabled: 'The network is off', network_security: 'The security mode is not the recommended one', network_visibility: 'The network name is hidden', channel_width: 'The channel width is not optimal', channel_value: 'The channel is not optimal' }
const issues = computed(() => [
  ...(q.data?.aps || []).map((i: any) => ({ ...i, kind: 'aps', where: props.bandOf(i.ap_id) })),
  ...(q.data?.bsss || []).map((i: any) => ({ ...i, kind: 'bsss', where: i.bssid }))
])
async function fix(list: any[]) {
  const pick = (kind: string) => list.filter(i => i.kind === kind).map(({ ap_id, bssid, code }) => kind === 'aps' ? { ap_id, code } : { bssid, code })
  await act(() => fbx('/wifi/diag', { method: 'POST', body: { aps: pick('aps'), bsss: pick('bsss') } }), 'Recommended settings applied')
  q.refresh()
}
</script>

<template>
  <Section title="Wi-Fi checkup" description="What the Freebox thinks could be better.">
    <template v-if="issues.length > 1" #actions><UButton size="sm" label="Fix everything" @click="fix(issues)" /></template>
    <Loadable :q="q">
      <p v-if="!issues.length" class="flex items-center gap-2 text-sm"><UIcon name="i-lucide-circle-check" class="size-5 text-success" />Your Wi-Fi settings look good.</p>
      <ul v-else class="divide-y divide-default">
        <li v-for="i in issues" :key="i.where + i.code" class="flex items-center justify-between gap-4 py-3 text-sm">
          <span class="flex items-center gap-3"><UIcon :name="i.severity === 'major' ? 'i-lucide-triangle-alert' : 'i-lucide-info'" class="size-5 shrink-0" :class="i.severity === 'major' ? 'text-warning' : 'text-muted'" /><span><span class="text-highlighted">{{ TEXT[i.code] || label(i.code) }}</span><br><span class="text-xs text-muted">{{ i.where }}, {{ i.severity }}</span></span></span>
          <UButton size="sm" color="neutral" variant="outline" label="Fix" @click="fix([i])" />
        </li>
      </ul>
    </Loadable>
  </Section>
</template>
