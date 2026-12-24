export type Dict = Record<string, any>

export function parseReply(text: string) {
  return JSON.parse(text, (_, value) => value && typeof value === 'object' && !Array.isArray(value) && !Object.keys(value).length ? [] : value)
}

export function getPath(source: any, path: string) {
  return path.split('.').reduce((value, key) => value?.[key], source)
}

export function setPath(target: Dict, path: string, value: unknown) {
  const keys = path.split('.')
  const last = keys.pop()!
  let node = target
  for (const key of keys) node = node[key] ??= {}
  node[last] = value
}

export function diff(before: any, after: any): Dict {
  const changes: Dict = {}
  for (const key of Object.keys(after)) {
    const next = after[key]
    if (next && typeof next === 'object' && !Array.isArray(next)) {
      const nested = diff(before?.[key], next)
      if (Object.keys(nested).length) changes[key] = nested
    } else if (JSON.stringify(before?.[key]) !== JSON.stringify(next)) {
      changes[key] = next
    }
  }
  return changes
}

export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value ?? null))
}

export function encodePath(path: string) {
  return btoa(String.fromCharCode(...new TextEncoder().encode(path)))
}

export function decodePath(encoded: string) {
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(encoded), c => c.charCodeAt(0)))
  } catch {
    return encoded
  }
}

export function toMinutes(time: string) {
  const [hours = 0, minutes = 0] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export function toClock(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

export function paintRange<T>(mapping: T[], perDay: number, days: number[], from: number, to: number, value: T) {
  const next = [...mapping]
  const slot = 1440 / perDay
  const total = 7 * perDay
  const start = Math.floor(from / slot)
  const length = Math.ceil((to <= from ? to + 1440 : to) / slot) - start
  for (const day of days) {
    for (let i = 0; i < length; i++) next[(day * perDay + start + i) % total] = value
  }
  return next
}
