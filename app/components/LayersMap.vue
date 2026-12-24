<script setup lang="ts">
const props = defineProps<{ peers: Peer[], down: number[], up: number[], times: number[], online: boolean, rates: Record<string, number>, trends: Record<string, number[]> }>()
const emit = defineEmits<{ select: [peer: Peer] }>()
const at = defineModel<number | null>('at', { required: true })
const box = useTemplateRef<SVGSVGElement>('box')
const size = reactive({ w: 1360, h: 826 })
let observer: ResizeObserver
onMounted(() => {
  observer = new ResizeObserver(([e]) => Object.assign(size, { w: e!.contentRect.width || 1360, h: e!.contentRect.height || 826 }))
  observer.observe(box.value!)
})
onBeforeUnmount(() => observer.disconnect())

const phone = computed(() => size.w < 900)
const view = computed(() => {
  const ratio = size.w / size.h
  if (phone.value) {
    const W = Math.max(640, 790 * ratio)
    return { W, H: W / ratio, k: 0.62, cx: W / 2, fy: 130, top: 285, gap: 112, squash: 0.42 }
  }
  const W = Math.max(1360, 800 * ratio)
  const H = Math.max(800, 1360 / ratio)
  const k = Math.min(1.18, H / 800)
  return { W, H, k, cx: W / 2, fy: 128 * k, top: 252 * k, gap: 88 * k, squash: 0.27 }
})
const peak = (values: number[]) => Math.max(125000, ...values)
const EDGE = 54
const downX = (i: number) => (view.value.cx - EDGE) * i / (POINTS - 1)
const upX = (i: number) => view.value.W - (view.value.W - view.value.cx - EDGE) * i / (POINTS - 1)
const stream = computed(() => {
  const { fy } = view.value
  const side = (values: number[], x: (i: number) => number, tones: string[]) => tones.map((tone, i) => ({ tone, d: ribbon(values, peak(values), x, fy, 84, 1 - i / tones.length) }))
  return [...side(props.down, downX, ['var(--b3)', 'var(--b4)', 'var(--b5)', 'var(--b6)']), ...side(props.up, upX, ['var(--u1)', 'var(--u2)', 'var(--u3)'])]
})
const layers = computed(() => LAYERS.map((layer, i) => {
  const { cx, top, gap, k, squash } = view.value
  const y = top + i * gap
  const turn = 0.6 + i * 0.5
  const peers = props.peers.filter(p => p.host.active && p.link === layer.link)
    .sort((a, b) => ((b.station?.tx_rate || 0) + (b.station?.rx_rate || 0)) - ((a.station?.tx_rate || 0) + (a.station?.rx_rate || 0)))
  const named = !phone.value && peers.length <= [4, 5, 7, 8][i]!
  const { shown, more } = crowd(peers, (phone.value ? [4, 6, 8, 9] : [7, 11, 15, 18])[i]!)
  const count = shown.length + (more ? 1 : 0)
  const spot = (j: number) => {
    const spread = count < 2 ? 0 : (j / (count - 1) * 2 - 1) * Math.min(0.86, 0.3 + count * 0.14)
    return rim(cx, y - (i ? 6 : 10) * k, layer.r * k * (named && j % 2 ? 0.7 : 0.82), Math.acos(-spread), turn, 1.12, squash)
  }
  const [edge, ey] = rim(cx, y, layer.r * k, 0, turn, 1.12, squash)
  const ex = Math.min(edge, view.value.W - 190)
  const trend = props.trends[layer.link] || []
  const high = Math.max(1, ...trend)
  return {
    ...layer, named, more, moreAt: spot(count - 1), ex, ey, y, count: peers.length,
    nodes: shown.map((peer, j) => ({ peer, x: spot(j)[0], y: spot(j)[1] })),
    trend: trend.length > 1 ? smooth(trend.map((v, j) => [ex + 126 + j / (trend.length - 1) * 42, ey + 10 - v / high * 20])) : ''
  }
}))
const hint = computed(() => {
  if (at.value == null) return null
  const { W, fy } = view.value
  const when = props.times[at.value]
  if (!when) return null
  const time = new Date(when * 1000).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' })
  const text = `${rate(props.down[at.value])} down, ${rate(props.up[at.value])} up, ${time}`
  const width = text.length * 8.4 + 28
  const place = (x: number) => ({ x, label: Math.min(Math.max(x, width / 2 + 8), W - width / 2 - 8) })
  return { text, width, fy, ...place(over.value === 'up' ? upX(at.value) : downX(at.value)) }
})
const over = ref<'down' | 'up'>('down')
function move(e: PointerEvent) {
  const { W, H, cx, fy } = view.value
  const area = box.value!.getBoundingClientRect()
  const x = (e.clientX - area.left) / area.width * W
  const y = (e.clientY - area.top) / area.height * H
  if (Math.abs(y - fy) > 92 || Math.abs(x - cx) < EDGE) return at.value = null
  over.value = x < cx ? 'down' : 'up'
  const share = x < cx ? x / (cx - EDGE) : (W - x) / (W - cx - EDGE)
  at.value = Math.max(0, Math.min(POINTS - 1, Math.round(share * (POINTS - 1))))
}
</script>

<template>
  <svg ref="box" :viewBox="`0 0 ${view.W} ${view.H}`" preserveAspectRatio="none" role="group" aria-label="Your Freebox with download flowing in from the left, upload flowing out to the right, and devices on one layer per connection" @pointermove="move" @pointerleave="at = null">
    <LayersArt :width="view.W" :cx="view.cx" :top="view.top" :gap="view.gap" :k="view.k" :squash="view.squash">
      <path v-for="(s, i) in stream" :key="i" :d="s.d" :fill="s.tone" class="ribbon" />
      <g v-if="online" class="flow"><path :d="`M0 ${view.fy}H${view.cx - EDGE}`" /><path :d="`M${view.cx + EDGE} ${view.fy}H${view.W}`" /></g>
    </LayersArt>
    <path :d="`M${view.cx} ${view.fy + 24}V${view.top}`" class="flow" />

    <g v-for="l in layers" :key="l.link">
      <g v-if="!phone" class="tag">
        <path :d="`M${l.ex - 14} ${l.ey}h46`" stroke="var(--ink)" stroke-width="2" opacity="0.7" />
        <rect :x="l.ex + 30" :y="l.ey - 21" width="150" height="42" rx="14" />
        <text :x="l.ex + 43" :y="l.ey - 3">{{ l.label }}</text><text :x="l.ex + 43" :y="l.ey + 14" class="accent">{{ rates[l.link] == null ? `${l.count} online` : rate(rates[l.link]) }}</text>
        <path :d="l.trend" fill="none" stroke="var(--accent)" stroke-width="2" />
      </g>
      <g v-else class="tag"><rect x="8" :y="l.y - 46" :width="l.label.length * 12 + 24" height="34" rx="17" /><text x="20" :y="l.y - 23" style="font-size: 19px">{{ l.label }}</text></g>
      <g
        v-for="n in l.nodes" :key="n.peer.host.id" class="node" tabindex="0" role="button" :aria-label="`${hostName(n.peer.host)}, ${l.label}, open details`" :transform="`translate(${n.x} ${n.y})`"
        @click="emit('select', n.peer)" @keydown.enter="emit('select', n.peer)" @keydown.space.prevent="emit('select', n.peer)"
      >
        <title>{{ hostName(n.peer.host) }}{{ n.peer.station ? `, ${n.peer.station.signal} dBm` : '' }}</title>
        <circle :r="phone ? 21 : 16" />
        <foreignObject :x="phone ? -12 : -9" :y="phone ? -12 : -9" :width="phone ? 24 : 18" :height="phone ? 24 : 18"><UIcon :name="hostIcon(n.peer.host.host_type)" class="block size-full" /></foreignObject>
        <text v-if="l.named" y="32" text-anchor="middle" class="name">{{ hostName(n.peer.host).slice(0, 16) }}</text>
      </g>
      <NuxtLink v-if="l.more" v-slot="{ href, navigate }" to="/devices" custom>
        <a :href="href" class="node" :aria-label="`${l.more} more on ${l.label}`" :transform="`translate(${l.moreAt[0]} ${l.moreAt[1]})`" @click="navigate"><rect x="-23" :y="phone ? -21 : -16" width="46" :height="phone ? 42 : 32" rx="21" /><text y="5" text-anchor="middle" class="more">+{{ l.more }}</text></a>
      </NuxtLink>
    </g>

    <g><rect :x="view.cx - 52" :y="view.fy - 25" width="104" height="50" rx="16" fill="var(--sheet)" /><text :x="view.cx" :y="view.fy + 6" text-anchor="middle" class="title">{{ online ? 'Freebox' : 'Offline' }}</text></g>
    <g v-if="hint" class="tag pointer-events-none"><path :d="`M${hint.x} ${hint.fy - 70}V${hint.fy + 84}`" stroke="var(--ink)" stroke-width="2" /><rect :x="hint.label - hint.width / 2" :y="hint.fy - 100" :width="hint.width" height="30" rx="15" /><text :x="hint.label" :y="hint.fy - 80" text-anchor="middle">{{ hint.text }}</text></g>
  </svg>
</template>

<style scoped>
text { fill: var(--ink); font: 600 14px var(--font-sans); }
.tag text { font-family: var(--font-mono); }
.tag .accent { fill: var(--accent); }
.tag rect { fill: var(--sheet); }
.title { font: 800 17px var(--font-display); }
.ribbon { transition: d 0.7s linear; }
.flow { fill: none; stroke: var(--ink); stroke-width: 4; stroke-linecap: round; stroke-dasharray: 1 13; animation: flow 1.1s linear infinite; }
@keyframes flow { to { stroke-dashoffset: -28; } }
.node { cursor: pointer; outline: none; color: var(--ink); }
.node circle, .node rect { fill: var(--sheet); stroke: var(--ink); stroke-width: 2; transition: fill 0.15s; }
.node:is(:hover, :focus-visible) { color: var(--sheet); }
.node:is(:hover, :focus-visible) :is(circle, rect) { fill: var(--accent); stroke: var(--sheet); }
.node:is(:hover, :focus-visible) .more { fill: var(--sheet); }
.node .more { font-weight: 700; }
.name { paint-order: stroke; stroke: var(--sheet); stroke-width: 4px; stroke-linejoin: round; }
</style>
