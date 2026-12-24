<script setup lang="ts">
const TABS = [{ value: 'calls', label: 'Calls' }, { value: 'voicemail', label: 'Voicemail' }, { value: 'contacts', label: 'Contacts' }]
const act = useAct()
const confirm = useConfirm()
const calls = useFbx<any[]>('/call/log/', 30000, v => (v || []).sort((a: any, b: any) => b.datetime - a.datetime))
const account = useFbx('/call/account/')
const voicemail = useFbx<any[]>('/call/voicemail/')
const filter = ref('all')
const contact = ref<any>(null)
const TYPES: Record<string, { icon: string, tone: string, text: string }> = { missed: { icon: 'i-lucide-phone-missed', tone: 'text-error', text: 'Missed' }, accepted: { icon: 'i-lucide-phone-incoming', tone: 'text-success', text: 'Received' }, outgoing: { icon: 'i-lucide-phone-outgoing', tone: 'text-muted', text: 'Called' } }
const list = computed(() => calls.data?.filter(c => filter.value === 'all' || c.type === filter.value))
const markRead = () => act(() => fbx('/call/log/mark_all_as_read/', { method: 'POST' }), 'Marked as read').then(calls.refresh)
async function clearCalls() {
  if (await confirm('Delete the whole call log?', 'This cannot be undone.', 'Delete all')) act(() => fbx('/call/log/delete_all/', { method: 'POST' }), 'Call log deleted').then(calls.refresh)
}
const dropCall = (c: any) => act(() => fbx(`/call/log/${c.id}`, { method: 'DELETE' })).then(calls.refresh)
const readCall = (c: any) => act(() => fbx(`/call/log/${c.id}`, { method: 'PUT', body: { new: false } })).then(calls.refresh)
const vmUrl = (v: any) => `/call/voicemail/${encodeURIComponent(v.id)}`
const readMessage = (v: any) => v.read || act(() => fbx(vmUrl(v), { method: 'PUT', body: { ...v, read: true } })).then(voicemail.refresh)
async function dropMessage(v: any) {
  if (await confirm('Delete this message?', 'This cannot be undone.', 'Delete')) act(() => fbx(vmUrl(v), { method: 'DELETE' }), 'Message deleted').then(voicemail.refresh)
}
const contactFields: Field[] = [{ key: 'first_name', label: 'First name' }, { key: 'last_name', label: 'Last name' }, { key: 'display_name', label: 'Shown as' }, { key: 'company', label: 'Company' }, { key: 'birthday', label: 'Birthday' }, { key: 'notes', label: 'Notes', type: 'textarea' }]
const contactName = (_: any, r: any) => r.display_name || `${r.first_name || ''} ${r.last_name || ''}`.trim() || r.company || 'Unnamed'
const DETAILS = [
  { title: 'Phone numbers', noun: 'number', plural: 'numbers', types: ['fixed', 'mobile', 'work', 'fax', 'other'], keys: [['number', 'Number']] },
  { title: 'Emails', noun: 'email', plural: 'emails', types: ['home', 'work', 'other'], keys: [['email', 'Email']] },
  { title: 'Addresses', noun: 'address', plural: 'addresses', types: ['home', 'work', 'other'], keys: [['number', 'Number'], ['street', 'Street'], ['street2', 'Street, line 2'], ['zipcode', 'Postcode'], ['city', 'City'], ['country', 'Country']] },
  { title: 'Links', noun: 'url', plural: 'urls', types: ['profile', 'blog', 'site', 'other'], keys: [['url', 'Address']] }
]
</script>

<template>
  <Page v-slot="{ tab }" title="Phone" :tabs="TABS">
    <Section v-if="tab === 'calls'" title="Call log" :description="account.data?.phone_number && `Your number is ${account.data.phone_number}`" wide>
      <template #actions><UButton size="sm" color="neutral" variant="outline" label="Mark all as read" @click="markRead" /><UButton size="sm" color="neutral" variant="outline" label="Delete all" @click="clearCalls" /></template>
      <UTabs v-model="filter" size="sm" color="neutral" :content="false" class="mb-4 max-w-md" :items="[{ value: 'all', label: 'All' }, { value: 'missed', label: 'Missed' }, { value: 'accepted', label: 'Received' }, { value: 'outgoing', label: 'Called' }]" />
      <Loadable :q="{ data: list, error: calls.error, refresh: calls.refresh }" empty="No call.">
        <ul class="divide-y divide-default">
          <li v-for="c in list" :key="c.id" class="flex items-center gap-4 py-2.5 text-sm">
            <UIcon :name="TYPES[c.type]?.icon || 'i-lucide-phone'" class="size-5 shrink-0" :class="TYPES[c.type]?.tone" :aria-label="TYPES[c.type]?.text" />
            <span class="min-w-0 flex-1"><span class="block truncate" :class="c.new ? 'font-semibold text-highlighted' : ''">{{ c.name || c.number || 'Hidden number' }}</span><span class="num text-xs text-muted">{{ c.number }}</span></span>
            <span class="text-right text-xs text-muted">{{ date(c.datetime) }}<br>{{ c.type === 'missed' ? 'Missed' : duration(c.duration) }}</span>
            <span class="flex"><UButton v-if="c.new" size="sm" color="neutral" variant="ghost" icon="i-lucide-check" aria-label="Mark as read" @click="readCall(c)" /><UButton size="sm" color="neutral" variant="ghost" icon="i-lucide-trash-2" aria-label="Delete call" @click="dropCall(c)" /></span>
          </li>
        </ul>
      </Loadable>
    </Section>
    <Section v-else-if="tab === 'voicemail'" title="Voicemail" wide>
      <Loadable :q="voicemail" empty="No message.">
        <ul class="divide-y divide-default">
          <li v-for="v in voicemail.data" :key="v.id" class="flex flex-wrap items-center gap-4 py-3 text-sm">
            <span class="min-w-40 flex-1"><span class="block" :class="!v.read && 'font-semibold text-highlighted'">{{ v.phone_number ? `${v.country_code ? `+${v.country_code} ` : ''}${v.phone_number}` : 'Hidden number' }}</span><span class="text-xs text-muted">{{ date(v.date) }}, {{ duration(v.duration) }}</span></span>
            <audio controls preload="none" :src="`/api/fbx${vmUrl(v)}/audio_file`" class="h-9" @play="readMessage(v)" /><UButton size="sm" color="neutral" variant="ghost" icon="i-lucide-trash-2" aria-label="Delete message" @click="dropMessage(v)" />
          </li>
        </ul>
      </Loadable>
    </Section>
    <template v-else>
      <Resource title="Contacts" noun="contact" path="/contact/" :fields="contactFields" :columns="[{ key: 'display_name', label: 'Name', format: contactName }, { key: 'numbers', label: 'Numbers', mono: true, format: v => (v || []).map((n: any) => n.number).join(', ') }, { key: 'company', label: 'Company' }]">
        <template #row="{ row }"><UButton size="sm" color="neutral" variant="ghost" label="Details" @click="contact = row" /></template>
      </Resource>
      <USlideover :open="!!contact" :title="contact && contactName(null, contact)" description="Numbers, emails, addresses and links" :ui="{ content: 'max-w-xl' }" @update:open="o => { if (!o) contact = null }">
        <template #body>
          <template v-if="contact">
            <Resource
              v-for="d in DETAILS" :key="d.noun" :title="d.title" :noun="d.noun" :path="`/contact/${contact.id}/${d.plural}/`" :create-path="`/${d.noun}/`" :item-path="`/${d.noun}/`" :defaults="{ contact_id: contact.id, type: d.types[0] }"
              :fields="[...d.keys.map(([key, l]): Field => ({ key: key!, label: l! })), { key: 'type', label: 'Type', type: 'select', options: options(...d.types) }]" :columns="[{ key: d.keys[0]![0]!, label: d.keys[0]![1]!, format: (v, r) => d.noun === 'address' ? `${v || ''} ${r.street || ''}, ${r.city || ''}` : v }, { key: 'type', label: 'Type', format: label }]"
            />
          </template>
        </template>
      </USlideover>
    </template>
  </Page>
</template>
