export default defineEventHandler(async (event) => {
  const token = requireToken(event)
  await freeboxSession(token, true)
  const { challenge } = await readBody(event) || {}
  if (!/^[\w-]{43}$/.test(challenge)) throw createError({ statusCode: 400, statusMessage: 'invalid_challenge' })
  return { code: handoffs.issue(token, challenge) }
})
