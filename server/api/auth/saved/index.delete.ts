export default defineEventHandler(async (event) => {
  await freeboxSession(requireToken(event), true)
  await removeLogin(String(getQuery(event).id || ''))
  return { ok: true }
})
