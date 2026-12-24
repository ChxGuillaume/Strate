<script setup lang="ts">
const props = withDefaults(defineProps<{
  rows: { time: number, [key: string]: number }[]
  series: { key: string, label: string, color: string }[]
  format?: (value: number) => string
  height?: number
  live?: boolean
  strata?: boolean
}>(), { format: (v: number) => String(v), height: 180 })

const box = useTemplateRef('box')
const width = ref(600)
const hover = ref<number | null>(null)
let observer: ResizeObserver
onMounted(() => {
  observer = new ResizeObserver(([e]) => width.value = e!.contentRect.width)
  observer.observe(box.value!)
})
onBeforeUnmount(() => observer.disconnect())

const top = computed(() => {
  const max = Math.max(1, ...props.rows.flatMap(r => props.series.map(s => r[s.key] || 0)))
  const step = 10 ** Math.floor(Math.log10(max))
  return Math.ceil(max / step * 2) / 2 * step
})
const x = (i: number) => props.rows.length < 2 ? 0 : i / (props.rows.length - 1) * width.value
const y = (v: number) => 8 + (1 - (v || 0) / top.value) * (props.height - 16)
const area = (key: string, share: number) => `${props.rows.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y((r[key] || 0) * share).toFixed(1)}`).join('')}L${width.value},${y(0)}L0,${y(0)}Z`
const line = (key: string) => props.rows.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(r[key]!).toFixed(1)}`).join('')
const clock = (t: number) => new Date(t * 1000).toLocaleString('en-GB', props.live ? { timeStyle: 'medium' } : { dateStyle: 'short', timeStyle: 'short' })
function move(e: PointerEvent) {
  const left = box.value!.getBoundingClientRect().left
  hover.value = Math.max(0, Math.min(props.rows.length - 1, Math.round((e.clientX - left) / width.value * (props.rows.length - 1))))
}
function step(by: number) {
  hover.value = Math.max(0, Math.min(props.rows.length - 1, (hover.value ?? props.rows.length - 1) + by))
}
const current = computed(() => hover.value == null ? null : props.rows[hover.value])
</script>

<template>
  <figure>
    <figcaption class="mb-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted">
      <span v-for="s in series" :key="s.key" class="flex items-center gap-1.5">
        <span class="h-0.5 w-3 rounded" :style="{ background: s.color }" />{{ s.label }}
        <span class="num text-highlighted">{{ rows.length ? format((current || rows.at(-1)!)[s.key] || 0) : '–' }}</span>
      </span>
      <span class="num ml-auto">{{ current ? clock(current.time) : '' }}</span>
    </figcaption>
    <div
      ref="box" class="relative outline-none focus-visible:ring-2 focus-visible:ring-primary" tabindex="0" role="img" :aria-label="`${series.map(s => s.label).join(' and ')} over time`"
      @pointermove="move" @pointerleave="hover = null" @blur="hover = null" @keydown.left.prevent="step(-1)" @keydown.right.prevent="step(1)"
    >
      <svg :width="width" :height="height" class="block">
        <line v-for="t in [0, 0.5, 1]" :key="t" x1="0" :x2="width" :y1="y(top * t)" :y2="y(top * t)" stroke="var(--ui-border)" />
        <template v-if="rows.length > 1">
          <template v-for="s in series" :key="s.key">
            <template v-if="strata"><path v-for="(share, i) in [1, 0.68, 0.36]" :key="i" :d="area(s.key, share)" :fill="s.color" opacity="0.38" /></template>
            <path v-else-if="series.length <= 2" :d="`${line(s.key)}L${width},${height - 8}L0,${height - 8}Z`" :fill="s.color" opacity="0.1" />
            <path :d="line(s.key)" fill="none" :stroke="s.color" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
          </template>
          <template v-if="current">
            <line :x1="x(hover!)" :x2="x(hover!)" y1="0" :y2="height" stroke="var(--ui-text-dimmed)" />
            <circle v-for="s in series" :key="s.key" :cx="x(hover!)" :cy="y(current[s.key]!)" r="4" :fill="s.color" stroke="var(--ui-bg)" stroke-width="2" />
          </template>
        </template>
      </svg>
      <span v-for="t in [0.5, 1]" :key="t" class="num pointer-events-none absolute left-0 bg-default/80 pr-1 text-[0.65rem] text-muted" :style="{ top: `${y(top * t) + 2}px` }">{{ format(top * t) }}</span>
    </div>
  </figure>
</template>
