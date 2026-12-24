const SALT = new TextEncoder().encode('better-freeboxos login v1')
const MESSAGES: Record<string, string> = {
  wrong_secret: 'That did not match. Try again.',
  unknown_login: 'This sign-in was removed from the server. Use another one or pair again.',
  password_too_short: 'Use at least 12 characters.',
  invalid_token: 'The Freebox revoked this access. Pair again, then save a new sign-in.',
  not_paired: 'This browser is signed out.'
}

export interface SavedLogin { id: string, kind: 'password' | 'passkey', name: string, created: number, used?: number, aaguid?: string, transports?: string[] }

export interface NewPasskey { id: string, transports: AuthenticatorTransport[], aaguid: string, external: boolean, secret?: string }

const TIMEOUT = 300000

export const canUsePasskey = () => isSecureContext && 'PublicKeyCredential' in window && !/^[\d.]+$|^\[/.test(location.hostname)

export function loginError(e: any) {
  if (e.name === 'NotAllowedError') return 'The browser got no passkey: the request was closed, timed out, or refused by the phone. You can try again.'
  if (e.name === 'InvalidStateError') return 'You already have a passkey saved there. Sign in with it, or remove it from the list first.'
  const code = e.data?.statusMessage
  if (code === 'too_many_attempts') return `Too many attempts. Wait ${duration(e.data.data?.wait)} and try again.`
  return MESSAGES[code] || (code ? label(code) : e.message)
}

const random = () => crypto.getRandomValues(new Uint8Array(32))
const toText = (value: BufferSource) => btoa(String.fromCharCode(...new Uint8Array(value instanceof ArrayBuffer ? value : value.buffer))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
const toBytes = (text: string) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0))

export async function openPasskey(created?: NewPasskey) {
  const credential = await navigator.credentials.get({
    publicKey: { challenge: random(), timeout: TIMEOUT, userVerification: 'required', hints: created?.transports.includes('hybrid') ? ['hybrid'] : [], allowCredentials: created?.id ? [{ type: 'public-key', id: toBytes(created.id) }] : [], extensions: { prf: { eval: { first: SALT } } } }
  } as CredentialRequestOptions) as PublicKeyCredential
  const secret = credential.getClientExtensionResults().prf?.results?.first
  if (!secret) throw new Error('This passkey works, but it did not return an encryption key (no PRF support). iPhones need iOS 18.4 or later. Try another passkey, or use a password.')
  return { kind: 'passkey' as const, id: credential.id, secret: toText(secret) }
}

export async function createPasskey(existing: string[]): Promise<NewPasskey> {
  const credential = await navigator.credentials.create({
    publicKey: {
      rp: { name: 'Strate' }, user: { id: new TextEncoder().encode('better-freeboxos'), name: 'Freebox', displayName: 'Freebox' }, challenge: random(), timeout: TIMEOUT,
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      excludeCredentials: existing.map(id => ({ type: 'public-key', id: toBytes(id) })),
      attestation: 'indirect',
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
      extensions: { prf: { eval: { first: SALT } } }
    }
  }) as PublicKeyCredential
  const response = credential.response as AuthenticatorAttestationResponse
  const secret = credential.getClientExtensionResults().prf?.results?.first
  const external = credential.authenticatorAttachment === 'cross-platform'
  const reported = response.getTransports() as AuthenticatorTransport[]
  const key = reported.filter(t => ['usb', 'nfc', 'ble'].includes(t))
  return { id: credential.id, external, transports: !external ? reported : key.length ? key : ['hybrid'], aaguid: readAaguid(new Uint8Array(response.getAuthenticatorData())), secret: secret && toText(secret) }
}

export function forgetPasskey(credentialId: string) {
  (PublicKeyCredential as any).signalUnknownCredential?.({ rpId: location.hostname, credentialId })?.catch(() => {})
}
