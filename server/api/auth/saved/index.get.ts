export default defineEventHandler(async (event) => {
  await freeboxSession(requireToken(event))
  return (await listLogins()).map(({ id, kind, name, created, used, aaguid, transports }) => ({ id, kind, name, created, used, aaguid, transports })).sort((a, b) => a.created - b.created)
})
