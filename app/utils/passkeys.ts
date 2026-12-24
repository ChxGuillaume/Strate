export function readAaguid(data: Uint8Array) {
  if (data.length < 53 || !(data[32]! & 64)) return ''
  const hex = Array.from(data.subarray(37, 53), byte => byte.toString(16).padStart(2, '0')).join('')
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}

export function describeBrowser(agent: string) {
  const find = (list: [RegExp, string][]) => list.find(([pattern]) => pattern.test(agent))?.[1]
  const browser = find([[/Edg/, 'Edge'], [/OPR/, 'Opera'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']]) || 'a browser'
  const system = find([[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Windows/, 'Windows'], [/Mac OS/, 'Mac'], [/Linux|CrOS/, 'Linux']])
  return system ? `${browser} on ${system}` : browser
}

export function passkeyPlace(transports: string[] = []) {
  if (transports.includes('hybrid') && !transports.includes('internal')) return { name: 'Phone or tablet', icon: 'i-lucide-smartphone' }
  if (['usb', 'nfc', 'ble'].some(t => transports.includes(t))) return { name: 'Security key', icon: 'i-lucide-usb' }
  return { name: 'Passkey', icon: 'i-lucide-fingerprint' }
}

const APPLE = 'f24a8e70-d0d3-f82c-2937-32523cc4de5a'
const APPLE_ID_LENGTH = 27

export function guessAaguid(id: string, transports: string[] = []) {
  return transports.join() === 'hybrid' && id.length === APPLE_ID_LENGTH ? APPLE : ''
}
