export default defineNuxtRouteMiddleware(async (to) => {
  if (to.path === '/pair' || usePermissions().value) return
  try {
    const { permissions } = await $fetch('/api/auth/session')
    usePermissions().value = permissions
    useBox().value = await fbx('/system/').catch(() => ({}))
  } catch {
    return navigateTo('/pair')
  }
})
