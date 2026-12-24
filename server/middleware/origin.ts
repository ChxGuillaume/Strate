export default defineEventHandler((event) => {
  const origin = getHeader(event, 'origin')
  if (!origin || !/^\/(api|_ws)\//.test(event.path)) return
  const host = getRequestHost(event, { xForwardedHost: true })
  if (!URL.canParse(origin) || new URL(origin).host !== host) {
    throw createError({ statusCode: 403, statusMessage: 'cross_origin_denied' })
  }
})
