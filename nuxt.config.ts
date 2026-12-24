export default defineNuxtConfig({
  modules: ['@nuxt/ui'],
  ssr: false,
  compatibilityDate: '2026-12-01',
  fonts: { defaults: { weights: [400, 600, 700, 800, 900] } },
  icon: { provider: 'server', fallbackToApi: false },
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      title: 'Strate',
      htmlAttrs: { lang: 'en' },
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }]
    }
  },
  runtimeConfig: {
    freeboxUrl: 'https://mafreebox.freebox.fr'
  },
  nitro: { experimental: { websocket: true } }
})
