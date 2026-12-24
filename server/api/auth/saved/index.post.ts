export default defineEventHandler(async (event) => {
  const token = requireToken(event)
  await freeboxSession(token, true)
  const body = await readBody(event)
  const { kind, id, secret } = parseLogin(body)
  if (kind === 'password' && secret.length < 12) throw createError({ statusCode: 400, statusMessage: 'password_too_short' })
  const name = kind === 'password' ? 'Password' : String(body.name || 'Passkey').slice(0, 60)
  const aaguid = /^[\da-f-]{36}$/.test(body.aaguid) ? String(body.aaguid) : undefined
  const transports = Array.isArray(body.transports) ? ['internal', 'hybrid', 'usb', 'nfc', 'ble'].filter(t => body.transports.includes(t)) : undefined
  await writeLogin({ id, kind, name, aaguid, transports, created: Date.now(), ...await seal(token, kind, id, secret) })
  return { ok: true }
})
