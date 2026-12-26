<script setup lang="ts">
definePageMeta({ layout: 'blank' })
const { challenge } = useRoute().query
const destination = challenge ? { path: '/connect', query: { challenge } } : '/'
const device = ref(describeBrowser(navigator.userAgent))
const status = ref<'idle' | 'pending' | 'granted' | 'denied' | 'timeout' | 'unknown'>('idle')
const error = ref('')
let timer: ReturnType<typeof setTimeout>
const saved = ref({ password: false, passkey: false })
const password = ref('')
const loginFailed = ref('')
const signingIn = ref(false)
const ready = ref(false)
const mode = ref<'signin' | 'pair'>('pair')
const canSignIn = computed(() => saved.value.passkey || saved.value.password)
const step = computed(() => status.value === 'pending' ? 'wait' : status.value === 'granted' ? 'done' : mode.value)
const TITLES = { signin: 'Welcome back', pair: 'Pair with your Freebox', wait: 'Say “Oui” on the Freebox', done: 'You’re in' }
const PROBLEMS: Record<string, string> = {
  denied: 'The request was refused on the Freebox. Start again if that was a mistake.',
  timeout: 'Nobody confirmed in time. Start again when you are next to the Freebox.',
  unknown: 'The Freebox no longer knows this request. Start again.'
}
const problem = computed(() => error.value || PROBLEMS[status.value])
useHead({ title: () => `${TITLES[step.value]} · Strate` })
const heading = useTemplateRef('heading')
watch(step, () => nextTick(() => heading.value?.focus()))
onMounted(async () => {
  const found = await $fetch<{ password: boolean, passkey: boolean }>('/api/auth/login').catch(() => null)
  if (found) saved.value = { ...found, passkey: found.passkey && canUsePasskey() }
  if (canSignIn.value) mode.value = 'signin'
  ready.value = true
})
async function signIn(open: () => Promise<Dict> | Dict) {
  signingIn.value = true
  loginFailed.value = ''
  try {
    await $fetch('/api/auth/login', { method: 'POST', body: await open() })
    await navigateTo(destination)
  } catch (e) {
    loginFailed.value = loginError(e)
  }
  signingIn.value = false
}

let current = 0
function show(next: 'signin' | 'pair') {
  current = 0
  clearTimeout(timer)
  status.value = 'idle'
  error.value = loginFailed.value = ''
  mode.value = next
}
async function poll(track: number) {
  const res = await $fetch<{ status: typeof status.value }>('/api/auth/pair', { query: { track_id: track } }).catch(() => ({ status: 'pending' as const }))
  if (track !== current) return
  status.value = res.status
  if (res.status === 'pending') timer = setTimeout(poll, 1500, track)
  if (res.status === 'granted') timer = setTimeout(() => navigateTo(destination), 1100)
}
async function pair() {
  error.value = ''
  status.value = 'idle'
  try {
    const { track_id } = await $fetch<{ track_id: number }>('/api/auth/pair', { method: 'POST', body: { device_name: device.value } })
    status.value = 'pending'
    current = track_id
    poll(track_id)
  } catch (e: any) {
    const code = e.data?.statusMessage
    error.value = code === 'new_apps_denied'
      ? 'The Freebox blocks new apps. In Freebox OS, open Gestion des accès and allow new associations.'
      : code === 'Freebox unreachable' ? 'The server cannot reach the Freebox. Check that it runs on your home network.' : e.data?.data?.msg || label(code || e.message)
  }
}
onBeforeUnmount(() => {
  current = 0
  clearTimeout(timer)
})
</script>

<template>
  <main class="relative flex min-h-dvh flex-col justify-end overflow-hidden lg:justify-center">
    <svg viewBox="0 0 1360 800" preserveAspectRatio="xMidYMid slice" class="absolute inset-x-0 top-0 h-[56dvh] w-full max-lg:mask-b-from-70% lg:h-full" :class="step" aria-hidden="true">
      <LayersArt :cx="960" :top="270" :gap="84" />
      <path d="M960 -200V262" class="fibre" />
      <circle cx="960" cy="266" r="9" class="end" />
    </svg>
    <div v-if="ready" class="relative mx-auto w-full max-w-[80rem] lg:px-10 lg:py-12">
      <div class="lg:w-[30rem]">
        <h1 ref="heading" tabindex="-1" class="huge px-5 pt-[24dvh] text-5xl text-balance text-highlighted outline-none sm:px-10 sm:text-7xl lg:px-0 lg:pt-0">{{ TITLES[step] }}</h1>
        <div class="mt-8 rounded-t-[2.75rem] bg-default px-5 pt-8 pb-10 sm:px-10 lg:rounded-[2.75rem] lg:p-10">
          <Transition name="step" mode="out-in">
            <section v-if="step === 'signin'" key="signin">
              <UButton v-if="saved.passkey" size="xl" block icon="i-lucide-fingerprint" label="Sign in with a passkey" :loading="signingIn" @click="signIn(() => openPasskey())" />
              <p v-if="saved.passkey && saved.password" class="my-6 flex items-center gap-4 text-sm text-muted before:h-px before:flex-1 before:bg-(--ui-border) after:h-px after:flex-1 after:bg-(--ui-border)">or</p>
              <form v-if="saved.password" class="space-y-4" @submit.prevent="signIn(() => ({ kind: 'password', secret: password }))">
                <UFormField label="Password"><UInput v-model="password" type="password" size="xl" class="w-full" required maxlength="200" autocomplete="current-password" /></UFormField>
                <UButton type="submit" size="xl" block :color="saved.passkey ? 'neutral' : 'primary'" :variant="saved.passkey ? 'outline' : 'solid'" label="Sign in" :disabled="signingIn" />
              </form>
              <p v-if="loginFailed" role="alert" class="mt-5 flex gap-3 rounded-2xl bg-elevated p-4 text-sm text-highlighted"><UIcon name="i-lucide-circle-alert" class="mt-0.5 size-4 shrink-0 text-error" />{{ loginFailed }}</p>
            </section>

            <form v-else-if="step === 'pair'" key="pair" @submit.prevent="pair">
              <p v-if="problem" role="alert" class="mb-6 flex gap-3 rounded-2xl bg-elevated p-4 text-sm text-highlighted"><UIcon name="i-lucide-circle-alert" class="mt-0.5 size-4 shrink-0 text-error" />{{ problem }}</p>
              <p class="text-muted">You confirm on the box itself, so stay close to it. You never type your Freebox password here.</p>
              <UFormField label="Name for this browser" help="The Freebox shows this name when it asks you." class="mt-6"><UInput v-model="device" size="xl" class="w-full" required maxlength="60" /></UFormField>
              <UButton type="submit" size="xl" block label="Start pairing" loading-auto class="mt-6" />
            </form>

            <section v-else-if="step === 'wait'" key="wait">
              <div class="screen" aria-hidden="true">
                <p class="font-display text-lg font-black tracking-tight">Strate</p>
                <p class="truncate text-sm opacity-70">{{ device }}</p>
                <div class="mt-5 grid grid-cols-2 gap-3 text-center font-semibold"><span class="rounded-full py-2 opacity-50 ring ring-current">Non</span><span class="yes rounded-full py-2">Oui</span></div>
              </div>
              <p class="mt-6 text-muted">Your Freebox is asking about “Strate” on its screen. Choose <strong class="text-highlighted">Oui</strong> there, and this page continues by itself.</p>
              <div class="mt-6 flex items-center justify-between gap-4">
                <p role="status" class="flex items-center gap-2.5 text-sm font-semibold text-highlighted"><UIcon name="i-lucide-loader-circle" class="size-5 animate-spin text-primary" />Waiting for the Freebox</p>
                <UButton color="neutral" variant="ghost" label="Cancel" @click="show('pair')" />
              </div>
            </section>

            <p v-else key="done" role="status" class="flex items-center gap-4 font-semibold text-highlighted"><span class="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-inverted"><UIcon name="i-lucide-check" class="size-6" /></span>Paired. Opening your Freebox…</p>
          </Transition>

          <div v-if="canSignIn && (step === 'signin' || step === 'pair')" class="mt-8 border-t border-default pt-5 text-sm">
            <button v-if="step === 'signin'" type="button" class="min-h-11 text-left text-muted" @click="show('pair')">Can’t sign in? <span class="font-semibold text-highlighted underline underline-offset-4">Pair with the Freebox</span></button>
            <button v-else type="button" class="flex min-h-11 items-center gap-2 font-semibold text-highlighted" @click="show('signin')"><UIcon name="i-lucide-arrow-left" class="size-4" />Back to sign in</button>
          </div>
        </div>
      </div>
    </div>
  </main>
</template>

<style scoped>
.fibre { fill: none; stroke: var(--ink); stroke-width: 5; stroke-linecap: round; stroke-dasharray: 1 15; opacity: 0.45; transition: opacity 0.4s; }
.end { fill: var(--ink); opacity: 0.45; transition: opacity 0.4s; }
.wait .fibre, .wait .end, .done .fibre, .done .end { opacity: 1; }
.wait .fibre { animation: fibre 0.9s linear infinite; }
.done .fibre { stroke-dasharray: none; }
@keyframes fibre { to { stroke-dashoffset: -32; } }

.screen { border-radius: 1.5rem; background: #0b090a; color: #fff; padding: 1.5rem; box-shadow: 0 0 0 1px color-mix(in srgb, var(--ink) 25%, transparent); }
.yes { background: #fff; color: #0b090a; animation: yes 1.8s ease-out infinite; }
@keyframes yes { from { box-shadow: 0 0 0 0 #ffffff80; } 70%, to { box-shadow: 0 0 0 14px #ffffff00; } }

.step-enter-active, .step-leave-active { transition: opacity 0.16s, transform 0.16s; }
.step-enter-from { opacity: 0; transform: translateY(8px); }
.step-leave-to { opacity: 0; }
</style>
