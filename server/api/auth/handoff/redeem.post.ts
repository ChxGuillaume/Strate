import { APP } from '../../../utils/freebox'

export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'no-store')
  const { code, verifier } = await readBody(event) || {}
  const token = typeof code === 'string' && typeof verifier === 'string' ? handoffs.redeem(code, verifier) : null
  if (!token) throw createError({ statusCode: 401, statusMessage: 'invalid_code' })
  return { app_id: APP.app_id, token }
})
