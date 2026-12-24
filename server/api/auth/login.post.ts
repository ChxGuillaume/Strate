export default defineEventHandler(async (event) => {
  const { kind, id, secret } = parseLogin(await readBody(event))
  const login = await readLogin(id)
  if (!login) throw createError({ statusCode: 401, statusMessage: 'unknown_login' })
  const wait = kind === 'password' ? passwordLimiter.take() : 0
  if (wait) {
    setHeader(event, 'retry-after', wait)
    throw createError({ statusCode: 429, statusMessage: 'too_many_attempts', data: { wait } })
  }
  const token = await unseal(login, kind, id, secret)
  if (!token) throw createError({ statusCode: 401, statusMessage: 'wrong_secret' })
  if (kind === 'password') passwordLimiter.reset()
  const { permissions } = await freeboxSession(token, true)
  setTokenCookie(event, token)
  const current = await readLogin(id)
  if (current) await writeLogin({ ...current, used: Date.now() })
  return { permissions }
})
