import { createHash } from 'node:crypto'
import type { LoginKind, Sealed } from './seal'

export interface SavedLogin extends Sealed { id: string, kind: LoginKind, name: string, created: number, used?: number, aaguid?: string, transports?: string[] }

const store = () => useStorage<SavedLogin>('data')
const keyOf = (id: string) => `logins:${createHash('sha256').update(id).digest('hex')}`

export const readLogin = (id: string) => store().getItem(keyOf(id))
export const writeLogin = (login: SavedLogin) => store().setItem(keyOf(login.id), login)
export const removeLogin = (id: string) => store().removeItem(keyOf(id))
export async function listLogins() {
  const logins = await Promise.all((await store().getKeys('logins')).map(key => store().getItem(key)))
  return logins.filter(login => login != null)
}

export function parseLogin(body: any): { kind: LoginKind, id: string, secret: string } {
  const { kind, id, secret } = body || {}
  if (kind === 'password' && typeof secret === 'string' && secret.length <= 200) return { kind, id: 'password', secret }
  if (kind === 'passkey' && /^[\w-]{16,1400}$/.test(id) && /^[\w-]{43}$/.test(secret)) return { kind, id, secret }
  throw createError({ statusCode: 400, statusMessage: 'invalid_login' })
}

export const passwordLimiter = createLimiter()
