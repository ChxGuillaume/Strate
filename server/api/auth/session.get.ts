export default defineEventHandler(async (event) => {
  const { permissions } = await freeboxSession(requireToken(event), true)
  return { permissions }
})
