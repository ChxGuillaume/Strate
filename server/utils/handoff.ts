import { createHash, randomBytes } from 'node:crypto'

interface Handoff { token: string, challenge: string, expires: number }

export function createHandoffs(lifetime = 60_000, now = Date.now) {
  const waiting = new Map<string, Handoff>()
  const dropExpired = () => {
    for (const [code, { expires }] of waiting) if (now() >= expires) waiting.delete(code)
  }
  return {
    issue(token: string, challenge: string) {
      dropExpired()
      const code = randomBytes(32).toString('base64url')
      waiting.set(code, { token, challenge, expires: now() + lifetime })
      return code
    },
    redeem(code: string, verifier: string) {
      dropExpired()
      const handoff = waiting.get(code)
      waiting.delete(code)
      return handoff && createHash('sha256').update(verifier).digest('base64url') === handoff.challenge ? handoff.token : null
    }
  }
}

export const handoffs = createHandoffs()
