<script setup lang="ts">
import providers from '~/assets/data/passkey-providers.json'

const PROVIDERS: Record<string, { name: string, icon?: string }> = providers
const confirm = useConfirm()
const toast = useToast()
const logins = ref<SavedLogin[]>()
const error = ref('')
const busy = ref(false)
const password = ref('')
const repeat = ref('')
const passkeys = canUsePasskey()
const insecure = !isSecureContext
const hasPassword = computed(() => logins.value?.some(l => l.kind === 'password'))
const load = async () => { logins.value = await $fetch<SavedLogin[]>('/api/auth/saved') }
async function run(action: () => Promise<unknown>, done: string) {
  busy.value = true
  error.value = ''
  try {
    await action()
    await load()
    toast.add({ title: done, color: 'success', icon: 'i-lucide-check' })
  } catch (e) {
    error.value = loginError(e)
  }
  busy.value = false
}
const pending = ref<NewPasskey | null>(JSON.parse(localStorage.getItem('pending-passkey') || 'null'))
watch(pending, value => value?.id ? localStorage.setItem('pending-passkey', JSON.stringify(value)) : localStorage.removeItem('pending-passkey'))
const SAVE_DELAY = 3000
let left = false
onBeforeUnmount(() => { left = true })
async function addPasskey() {
  busy.value = true
  error.value = ''
  try {
    const { secret, ...created } = await createPasskey(logins.value!.filter(l => l.kind === 'passkey').map(l => l.id))
    if (!secret) pending.value = created
    if (!secret && !created.external) await new Promise(resolve => setTimeout(resolve, SAVE_DELAY))
    if (secret || (!created.external && !left)) await finishPasskey(created, secret)
  } catch (e: any) {
    if (e.name === 'NotAllowedError') pending.value = { id: '', transports: ['hybrid'], aaguid: '', external: true }
    else error.value = loginError(e)
  }
  busy.value = false
}
const finishPasskey = (created: NewPasskey, known?: string) => run(async () => {
  const { id, secret } = known ? { id: created.id, secret: known } : await openPasskey(created)
  if (logins.value!.some(l => l.id === id)) throw new Error('That one is already saved. Press Finish again and choose your phone instead.')
  await $fetch('/api/auth/saved', { method: 'POST', body: { ...created, id, secret, kind: 'passkey', name: describeBrowser(navigator.userAgent) } })
  pending.value = null
}, 'Passkey saved')
const describe = (l: SavedLogin): { name: string, icon: string, logo?: string } => {
  if (l.kind === 'password') return { name: 'Password', icon: 'i-lucide-key-round' }
  const provider = PROVIDERS[l.aaguid || guessAaguid(l.id, l.transports)]
  const place = passkeyPlace(l.transports)
  return { name: provider?.name || place.name, icon: place.icon, logo: provider?.icon }
}
const setPassword = () => run(async () => {
  if (password.value !== repeat.value) throw new Error('The two passwords are different.')
  await $fetch('/api/auth/saved', { method: 'POST', body: { kind: 'password', secret: password.value } })
  password.value = repeat.value = ''
}, 'Password saved')
async function remove(login: SavedLogin) {
  if (!await confirm(`Remove “${describe(login).name}”?`, 'It can no longer sign in. Browsers already signed in stay signed in.', 'Remove')) return
  await run(() => $fetch('/api/auth/saved', { method: 'DELETE', query: { id: login.id } }), 'Removed')
  if (!error.value && login.kind === 'passkey' && passkeys) forgetPasskey(login.id)
}
onMounted(() => load().catch((e) => { error.value = loginError(e) }))
</script>

<template>
  <Section title="Saved sign-in" description="Come back, or sign in on another browser, without pressing “Oui” on the Freebox. The access is stored encrypted, and all those browsers share it.">
    <div class="space-y-8">
      <p v-if="error" role="alert" class="text-sm text-error">{{ error }}</p>
      <ul v-if="logins?.length" class="divide-y divide-default border-y border-default">
        <li v-for="l in logins" :key="l.id" class="flex items-center gap-4 py-3 text-sm">
          <span class="grid size-10 shrink-0 place-items-center rounded-xl" :class="describe(l).logo ? 'bg-white' : 'bg-elevated'"><img v-if="describe(l).logo" :src="describe(l).logo" alt="" class="size-6"><UIcon v-else :name="describe(l).icon" class="size-5" /></span>
          <span class="min-w-0 flex-1"><span class="block font-medium text-highlighted">{{ describe(l).name }}</span><span class="block text-xs text-muted">{{ l.kind === 'passkey' ? `Added from ${l.name}, ` : 'Set ' }}{{ date(l.created) }}. {{ l.used ? `Last used ${ago(l.used / 1000)}` : 'Not used yet' }}</span></span>
          <UButton size="sm" color="neutral" variant="ghost" icon="i-lucide-trash-2" :aria-label="`Remove ${describe(l).name}`" :disabled="busy" @click="remove(l)" />
        </li>
      </ul>
      <div v-if="passkeys">
        <div v-if="pending" role="status" class="mb-4 rounded-2xl bg-elevated p-5 text-sm">
          <p v-if="pending.id"><strong class="text-highlighted">Passkey created, one step left.</strong> Approve it once more to get the encryption key.</p>
          <p v-else><strong class="text-highlighted">Did your phone save the passkey?</strong> This browser may refuse a phone’s first answer even when it worked. If the phone saved it, press Finish, choose your phone and scan the second QR code. If you cancelled, start over.</p>
          <p v-if="busy && !pending.external" class="mt-2">Giving this device a few seconds to save it. The second request opens by itself.</p>
          <p v-else-if="pending.external && pending.id" class="mt-2">Wait until your phone shows the passkey as saved, then press Finish and scan the second QR code. If the phone says it has no passkey, give it a few more seconds and press Finish again.</p>
          <div class="mt-4 flex gap-2">
            <UButton icon="i-lucide-scan-qr-code" label="Finish" :loading="busy" @click="finishPasskey(pending)" />
            <UButton color="neutral" variant="ghost" label="Start over" :disabled="busy" @click="pending = null" />
          </div>
        </div>
        <template v-else>
          <UButton icon="i-lucide-fingerprint" label="Add passkey" :loading="busy" :disabled="!logins" @click="addPasskey" />
          <p class="mt-2 text-xs text-muted">With a phone, you scan two QR codes, one after the other.</p>
        </template>
      </div>
      <p v-else class="text-sm text-muted">Passkeys need HTTPS with a domain name, or <span class="num">localhost</span>. On this address, use a password.</p>
      <form class="space-y-3" @submit.prevent="setPassword">
        <div class="grid gap-3 sm:grid-cols-2">
          <UFormField :label="hasPassword ? 'New password' : 'Password'" help="At least 12 characters. A few random words work well."><UInput v-model="password" type="password" class="w-full" required minlength="12" maxlength="200" autocomplete="new-password" /></UFormField>
          <UFormField label="Repeat it"><UInput v-model="repeat" type="password" class="w-full" required maxlength="200" autocomplete="new-password" /></UFormField>
        </div>
        <p v-if="insecure" class="text-sm text-warning">This page is not using HTTPS, so others on your network could read the password when you type it.</p>
        <UButton type="submit" color="neutral" variant="outline" :label="hasPassword ? 'Change password' : 'Set password'" :disabled="busy || !logins" />
      </form>
    </div>
  </Section>
</template>
