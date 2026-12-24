export const RANGES = [{ value: 3600, label: 'Hour' }, { value: 86400, label: 'Day' }, { value: 604800, label: 'Week' }, { value: 2592000, label: 'Month' }]

export async function loadHistory(db: string, fields: string[], seconds: number, scale = 1) {
  const now = Math.floor(Date.now() / 1000)
  const res = await fbx('/rrd/', { method: 'POST', body: { db, date_start: now - seconds, date_end: now, precision: 10, fields } })
  return (res.data || []).map((row: any) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, k === 'time' ? v : (v as number) / 10 * scale]))) as { time: number, [key: string]: number }[]
}

export const useSamples = () => useState<{ time: number, rate_down: number, rate_up: number }[]>('samples', () => [])
export const useTrends = () => useState<Record<string, number[]>>('trends', () => ({}))
