const REQUEST_HEADERS = ['content-type', 'range', 'if-range']
const RESPONSE_HEADERS = ['content-type', 'content-disposition', 'content-range', 'accept-ranges', 'last-modified', 'etag']

export default defineEventHandler(async (event) => {
  const token = requireToken(event)
  const url = await freeboxApiBase() + event.path.slice('/api/fbx'.length)
  const body = ['GET', 'HEAD'].includes(event.method) ? undefined : await readRawBody(event, false)

  const abort = new AbortController()
  event.node.res.once('close', () => abort.abort())

  const send = async (renew = false) => {
    const headers = new Headers({ 'x-fbx-app-auth': (await freeboxSession(token, renew)).session_token })
    for (const name of REQUEST_HEADERS) {
      const value = getHeader(event, name)
      if (value) headers.set(name, value)
    }
    return fetch(url, { method: event.method, headers, body: body ? new Uint8Array(body) : undefined, signal: abort.signal }).catch((e) => {
      throw createError({ statusCode: 502, statusMessage: 'Freebox unreachable', cause: e })
    })
  }

  let res = await send()
  if (res.status === 403) {
    const reply = await res.clone().json().catch(() => null)
    if (reply?.error_code === 'auth_required') res = await send(true)
  }

  const headers = new Headers({
    'cache-control': 'no-store',
    'content-security-policy': 'sandbox; default-src \'none\'; style-src \'unsafe-inline\'; img-src \'self\'; media-src \'self\'',
    'x-content-type-options': 'nosniff'
  })
  for (const name of RESPONSE_HEADERS) {
    const value = res.headers.get(name)
    if (value) headers.set(name, value)
  }
  const length = res.headers.get('content-length')
  if (length && !res.headers.has('content-encoding')) headers.set('content-length', length)
  return new Response(res.body, { status: res.status, headers })
})
