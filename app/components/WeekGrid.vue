<script setup lang="ts">
const model = defineModel<any[]>({ required: true })
const props = defineProps<{ perDay: number, modes: { value: any, label: string, tone: string }[] }>()
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const brush = ref(props.modes.length - 1)
const painting = ref(false)
const range = reactive({ days: [0], from: '22:00', to: '07:00' })

const tone = (value: any) => props.modes.find(m => m.value === value)?.tone || 'bg-elevated'
function paint(index: number) {
  if (model.value[index] === props.modes[brush.value]!.value) return
  const next = [...model.value]
  next[index] = props.modes[brush.value]!.value
  model.value = next
}
function applyRange() {
  model.value = paintRange(model.value, props.perDay, range.days, toMinutes(range.from), toMinutes(range.to), props.modes[brush.value]!.value)
}
function drag(e: PointerEvent) {
  if (!painting.value) return
  const slot = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.dataset.slot
  if (slot?.startsWith('w')) paint(Number(slot.slice(1)))
}
useEventListenerUp(() => painting.value = false)
function useEventListenerUp(stop: () => void) {
  onMounted(() => window.addEventListener('pointerup', stop))
  onBeforeUnmount(() => window.removeEventListener('pointerup', stop))
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Paint with">
      <button
        v-for="(m, i) in modes" :key="m.label" type="button" role="radio" :aria-checked="brush === i"
        class="flex items-center gap-2 rounded-md px-3 py-1.5 text-sm ring ring-default" :class="brush === i ? 'bg-elevated font-medium text-highlighted ring-2 ring-inverted' : 'text-muted'" @click="brush = i"
      ><span class="size-3 rounded-sm" :class="m.tone" />{{ m.label }}</button>
    </div>
    <div class="overflow-x-auto">
      <div class="min-w-160 touch-none select-none" @pointermove="drag">
        <div class="num ml-12 flex justify-between text-[0.65rem] text-muted"><span v-for="h in [0, 6, 12, 18, 24]" :key="h">{{ h }}h</span></div>
        <div v-for="(day, d) in DAYS" :key="day" class="flex items-center">
          <span class="w-12 text-xs text-muted">{{ day.slice(0, 3) }}</span>
          <div class="flex h-7 flex-1 gap-px py-0.5">
            <div
              v-for="s in perDay" :key="s" :data-slot="`w${d * perDay + s - 1}`" class="flex-1 cursor-crosshair first:rounded-l last:rounded-r"
              :class="tone(model[d * perDay + s - 1])" :title="`${day} ${toClock((s - 1) * 1440 / perDay)}`"
              @pointerdown.prevent="painting = true; paint(d * perDay + s - 1)"
            />
          </div>
        </div>
      </div>
    </div>
    <div class="flex flex-wrap items-end gap-2">
      <UFormField label="Days" size="sm"><USelect v-model="range.days" multiple size="sm" class="w-48" :items="DAYS.map((l, value) => ({ label: l, value }))" /></UFormField>
      <UFormField label="From" size="sm"><UInput v-model="range.from" type="time" size="sm" /></UFormField>
      <UFormField label="To" size="sm"><UInput v-model="range.to" type="time" size="sm" /></UFormField>
      <UButton size="sm" color="neutral" variant="outline" :label="`Set to ${modes[brush]!.label}`" @click="applyRange" />
    </div>
  </div>
</template>
