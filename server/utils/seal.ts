import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, scrypt } from 'node:crypto'

export type LoginKind = 'password' | 'passkey'
export interface Sealed { salt: string, iv: string, tag: string, data: string }

function deriveKey(kind: LoginKind, secret: string, salt: Buffer): Promise<Buffer> {
  if (kind === 'passkey') return Promise.resolve(Buffer.from(hkdfSync('sha256', Buffer.from(secret, 'base64url'), salt, 'better-freeboxos login', 32)))
  return new Promise((resolve, reject) => scrypt(secret.normalize('NFKC'), salt, 32, { N: 2 ** 16, r: 8, p: 2, maxmem: 2 ** 27 }, (error, key) => error ? reject(error) : resolve(key)))
}

export async function seal(token: string, kind: LoginKind, id: string, secret: string): Promise<Sealed> {
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', await deriveKey(kind, secret, salt), iv).setAAD(Buffer.from(`${kind}:${id}`))
  const data = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()])
  return { salt: salt.toString('base64'), iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: data.toString('base64') }
}

export async function unseal(sealed: Sealed, kind: LoginKind, id: string, secret: string) {
  const key = await deriveKey(kind, secret, Buffer.from(sealed.salt, 'base64'))
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(sealed.iv, 'base64'), { authTagLength: 16 }).setAAD(Buffer.from(`${kind}:${id}`)).setAuthTag(Buffer.from(sealed.tag, 'base64'))
    return decipher.update(sealed.data, 'base64', 'utf8') + decipher.final('utf8')
  } catch {
    return null
  }
}

export function createLimiter(free = 5, now = Date.now) {
  let attempts = 0
  let blockedUntil = 0
  return {
    take() {
      if (now() < blockedUntil) return Math.ceil((blockedUntil - now()) / 1000)
      attempts++
      if (attempts >= free) blockedUntil = now() + Math.min(900, 30 * 2 ** (attempts - free)) * 1000
      return 0
    },
    reset() {
      attempts = 0
      blockedUntil = 0
    }
  }
}
