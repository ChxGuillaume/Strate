export const POINTS = 90
export const LAYERS = [
  { link: 'wired', label: 'Wired', r: 150, tone: 'var(--b5)', fill: 'var(--b4)' },
  { link: '6g', label: '6 GHz', r: 235, tone: 'var(--b4)', fill: 'var(--b3)' },
  { link: '5g', label: '5 GHz', r: 320, tone: 'var(--b3)', fill: 'var(--b2)' },
  { link: '2d4g', label: '2.4 GHz', r: 405, tone: 'var(--b2)', fill: 'var(--b1)' }
]

type Point = [number, number]
const f = (n: number) => n.toFixed(1)
const wobble = (t: number, k: number) => 1 + 0.085 * Math.sin(3 * t + k) + 0.05 * Math.sin(5 * t - k * 1.4) + 0.035 * Math.cos(2 * t + k)

export function rim(cx: number, cy: number, r: number, angle: number, k: number, sx: number, sy: number): Point {
  const q = r * wobble(angle, k)
  return [cx + q * sx * Math.cos(angle), cy + q * sy * Math.sin(angle)]
}

export function blob(cx: number, cy: number, r: number, k: number, sx: number, sy: number) {
  const points = Array.from({ length: 60 }, (_, i) => rim(cx, cy, r, i * Math.PI / 30, k, sx, sy))
  return `${points.map(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % 60]!
    return `${i ? `Q${f(x)} ${f(y)} ` : 'M'}${f((x + nx) / 2)} ${f((y + ny) / 2)}`
  }).join('')}Z`
}

export function smooth(points: Point[]) {
  if (!points.length) return ''
  let path = `M${f(points[0]![0])} ${f(points[0]![1])}`
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i]!
    const [nx, ny] = points[i + 1]!
    path += `Q${f(x)} ${f(y)} ${f((x + nx) / 2)} ${f((y + ny) / 2)}`
  }
  const last = points.at(-1)!
  return `${path}L${f(last[0])} ${f(last[1])}`
}

export function ribbon(values: number[], peak: number, x: (i: number) => number, y: number, half: number, share: number) {
  const last = values.length - 1
  const thick = (v: number, i: number) => (6 + Math.min(1, v / peak) * half) * share * Math.min(1, 0.16 + (last - i) / last * 5.5)
  const upper = values.map((v, i): Point => [x(i), y - thick(v, i)])
  const lower = values.map((v, i): Point => [x(i), y + thick(v, i)]).reverse()
  return `${smooth(upper)}L${smooth(lower).slice(1)}Z`
}

export function resample(values: number[], size: number, pad = false) {
  if (pad && values.length < size) return [...Array(size - values.length).fill(0), ...values]
  if (!values.length) return Array(size).fill(0)
  return Array.from({ length: size }, (_, i) => {
    const from = Math.floor(i * values.length / size)
    const part = values.slice(from, Math.max(from + 1, Math.floor((i + 1) * values.length / size)))
    return part.reduce((sum, v) => sum + v, 0) / part.length
  })
}

export function fillLive<T extends { time: number, [key: string]: number }>(rows: T[], step: number) {
  return rows.flatMap((row, i) => {
    const next = rows[i + 1]
    if (!next) return [row]
    const count = Math.max(1, Math.round((next.time - row.time) / step))
    return Array.from({ length: count }, (_, j) => Object.fromEntries(Object.keys(row).map(k => [k, row[k]! + (next[k]! - row[k]!) * j / count])) as T)
  })
}

export function crowd<T>(items: T[], room: number) {
  return items.length <= room ? { shown: items, more: 0 } : { shown: items.slice(0, room - 1), more: items.length - room + 1 }
}
