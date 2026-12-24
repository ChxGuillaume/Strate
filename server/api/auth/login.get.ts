export default defineEventHandler(async () => {
  const kinds = (await listLogins()).map(login => login.kind)
  return { password: kinds.includes('password'), passkey: kinds.includes('passkey') }
})
