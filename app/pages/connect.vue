<script setup lang="ts">
definePageMeta({ layout: 'blank' })
useHead({ title: 'Connect Strate Mobile · Strate' })
const RETURN_ADDRESS = 'fr.strate.mobile://signed-in'
const { challenge } = useRoute().query
const connecting = ref(false)
const problem = ref(challenge ? '' : 'Open this page from Strate Mobile, with “Sign in with Strate”.')

async function connect() {
  connecting.value = true
  problem.value = ''
  try {
    const { code } = await $fetch<{ code: string }>('/api/auth/handoff', { method: 'POST', body: { challenge } })
    location.href = `${RETURN_ADDRESS}?code=${code}`
  } catch (e) {
    problem.value = loginError(e)
  }
  connecting.value = false
}
function cancel() {
  location.href = RETURN_ADDRESS
}
</script>

<template>
  <main class="relative flex min-h-dvh flex-col justify-end overflow-hidden lg:justify-center">
    <svg viewBox="0 0 1360 800" preserveAspectRatio="xMidYMid slice" class="absolute inset-x-0 top-0 h-[56dvh] w-full max-lg:mask-b-from-70% lg:h-full" aria-hidden="true">
      <LayersArt :cx="960" :top="270" :gap="84" />
    </svg>
    <div class="relative mx-auto w-full max-w-[80rem] lg:px-10 lg:py-12">
      <div class="lg:w-[30rem]">
        <h1 class="huge px-5 pt-[24dvh] text-5xl text-balance text-highlighted sm:px-10 sm:text-7xl lg:px-0 lg:pt-0">Connect your phone</h1>
        <div class="mt-8 rounded-t-[2.75rem] bg-default px-5 pt-8 pb-10 sm:px-10 lg:rounded-[2.75rem] lg:p-10">
          <p v-if="problem" role="alert" class="mb-6 flex gap-3 rounded-2xl bg-elevated p-4 text-sm text-highlighted"><UIcon name="i-lucide-circle-alert" class="mt-0.5 size-4 shrink-0 text-error" />{{ problem }}</p>
          <template v-if="challenge">
            <p class="text-muted">Strate Mobile gets the same access to your Freebox as this website. Continue only if you just asked for this in the app.</p>
            <UButton size="xl" block label="Connect Strate Mobile" :loading="connecting" class="mt-6" @click="connect" />
            <UButton size="xl" block color="neutral" variant="ghost" label="Cancel" class="mt-3" @click="cancel" />
          </template>
        </div>
      </div>
    </div>
  </main>
</template>
