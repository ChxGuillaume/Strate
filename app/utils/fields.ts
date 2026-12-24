import type { Dict } from './fbx'

export interface Field {
  key: string
  label: string
  type?: 'switch' | 'text' | 'password' | 'number' | 'select' | 'tags' | 'textarea' | 'datetime' | 'path' | 'multi'
  options?: { value: any, label: string, disabled?: boolean }[]
  help?: string
  min?: number
  max?: number
  unit?: string
  always?: boolean
  createOnly?: boolean
  required?: boolean
  show?: (form: Dict) => boolean
}

export const toLocalInput = (ts?: number) => {
  if (!ts) return ''
  const d = new Date(ts * 1000)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
export const fromLocalInput = (value: string) => value ? Math.floor(new Date(value).getTime() / 1000) : 0

export function poolOptions(pool?: { ip_start: string, ip_end: string, reservations?: { login: string, ip: string }[] } | null) {
  if (!pool?.ip_start || !pool.ip_end) return []
  const toNumber = (ip: string) => ip.split('.').reduce((sum, part) => sum * 256 + Number(part), 0)
  const start = toNumber(pool.ip_start)
  return Array.from({ length: Math.max(0, toNumber(pool.ip_end) - start + 1) }, (_, i) => {
    const value = [24, 16, 8, 0].map(shift => (start + i) >>> shift & 255).join('.')
    const owner = pool.reservations?.find(r => r.ip === value)
    return { value, label: owner ? `${value} (${owner.login})` : value, disabled: !!owner }
  })
}
