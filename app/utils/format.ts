const scale = (value: number, base: number, units: string[]) => {
  let index = 0
  while (Math.abs(value) >= base && index < units.length - 1) {
    value /= base
    index++
  }
  return `${value.toLocaleString('en', { maximumFractionDigits: value >= 100 || index === 0 ? 0 : 1 })} ${units[index]}`
}

export const bytes = (value?: number) => value == null ? '–' : scale(value, 1000, ['B', 'KB', 'MB', 'GB', 'TB', 'PB'])
export const bits = (value?: number) => value == null ? '–' : scale(value, 1000, ['b/s', 'kb/s', 'Mb/s', 'Gb/s'])
export const rate = (bytesPerSecond?: number) => bytesPerSecond == null ? '–' : bits(bytesPerSecond * 8)
export const byteRate = (value?: number) => value == null ? '–' : `${bytes(value)}/s`

export function duration(seconds?: number) {
  if (seconds == null || seconds < 0) return '–'
  const parts: [number, string][] = [[Math.floor(seconds / 86400), 'd'], [Math.floor(seconds / 3600) % 24, 'h'], [Math.floor(seconds / 60) % 60, 'm'], [Math.floor(seconds) % 60, 's']]
  const first = parts.findIndex(([n]) => n > 0)
  return first < 0 ? '0s' : parts.slice(first, first + 2).filter(([n]) => n > 0).map(([n, u]) => `${n}${u}`).join(' ')
}

export const date = (timestamp?: number) => timestamp
  ? new Date(timestamp > 1e11 ? timestamp : timestamp * 1000).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
  : '–'

export function ago(timestamp?: number) {
  if (!timestamp) return '–'
  const seconds = Date.now() / 1000 - timestamp
  return seconds < 60 ? 'just now' : `${duration(seconds).split(' ')[0]} ago`
}

export const label = (value: unknown) => {
  const text = String(value ?? '–').replace(/_/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export const options = (...values: string[]) => values.map(value => ({ value, label: label(value) }))
