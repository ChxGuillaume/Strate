import { createHmac } from 'node:crypto'
import tls from 'node:tls'
import type { H3Event } from 'h3'

tls.setDefaultCACertificates([
  ...tls.getCACertificates('default'),
  ...FREEBOX_CA.match(/-----BEGIN[\s\S]+?-----END CERTIFICATE-----/g)!
])

export const TOKEN_COOKIE = 'fbx_token'
export const APP = { app_id: 'better-freeboxos', app_name: 'Strate', app_version: '1.0.0' }

export interface FreeboxSession {
  session_token: string
  permissions: Record<string, boolean>
}

let apiBase: Promise<string> | undefined

export function freeboxApiBase() {
  apiBase ??= (async () => {
    const url = useRuntimeConfig().freeboxUrl
    const info = await fetch(`${url}/api_version`).then(r => r.json())
    return `${url}${info.api_base_url}v${info.api_version.split('.')[0]}`
  })().catch((e) => {
    apiBase = undefined
    throw createError({ statusCode: 502, statusMessage: 'Freebox unreachable', cause: e })
  })
  return apiBase
}

export async function freeboxCall(path: string, init?: RequestInit) {
  const res = await fetch(await freeboxApiBase() + path, init).catch((e) => {
    throw createError({ statusCode: 502, statusMessage: 'Freebox unreachable', cause: e })
  })
  const body = await res.json()
  if (!body.success) throw createError({ statusCode: res.status === 200 ? 400 : res.status, statusMessage: body.error_code, data: body })
  return body.result
}

const sessions = new Map<string, Promise<FreeboxSession>>()

export function freeboxSession(appToken: string, renew = false) {
  let session = renew ? undefined : sessions.get(appToken)
  if (!session) {
    session = freeboxCall('/login/').then(({ challenge }) => freeboxCall('/login/session/', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        app_id: APP.app_id,
        app_version: APP.app_version,
        password: createHmac('sha1', appToken).update(challenge).digest('hex')
      })
    }))
    sessions.set(appToken, session)
    session.catch(() => sessions.delete(appToken))
  }
  return session
}

export function forgetSession(appToken: string) {
  sessions.delete(appToken)
}

export function requireToken(event: H3Event) {
  const token = getCookie(event, TOKEN_COOKIE)
  if (!token) throw createError({ statusCode: 401, statusMessage: 'not_paired' })
  return token
}

export function setTokenCookie(event: H3Event, token: string) {
  setCookie(event, TOKEN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: getRequestProtocol(event, { xForwardedProto: true }) === 'https',
    path: '/',
    maxAge: 60 * 60 * 24 * 365
  })
}
