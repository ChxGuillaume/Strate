<script setup lang="ts">
const act = useAct()
const confirm = useConfirm()
const vms = useFbx<any[]>('/vm/', 0, v => v || [])
const info = useFbx('/vm/info/')
const distros = useFbx<any[]>('/vm/distros/')
const terminal = ref<any>(null)
const screen = ref<any>(null)
const editing = ref<any>(null)
const form = ref<Dict>({})
const saving = ref(false)
const waiting = new Map<number, (ok: boolean) => void>()
const finished = new Map<number, boolean>()
useFbxEvents(['vm_state_changed', 'vm_disk_task_done'], (event, result) => {
  if (event === 'vm_state_changed') {
    vms.refresh()
    info.refresh()
  } else if (waiting.has(result.id)) {
    waiting.get(result.id)!(!result.error)
  } else finished.set(result.id, !result.error)
})
async function diskTask(id: number) {
  let timer!: ReturnType<typeof setInterval>
  const ok = finished.get(id) ?? await new Promise<boolean>((resolve) => {
    waiting.set(id, resolve)
    timer = setInterval(async () => {
      const task = await fbx(`/vm/disk/task/${id}`).catch(() => null)
      if (task?.done) resolve(!task.error)
    }, 5000)
  })
  clearInterval(timer)
  waiting.delete(id)
  finished.delete(id)
  await fbx(`/vm/disk/task/${id}`, { method: 'DELETE' }).catch(() => null)
  if (!ok) throw new Error('The disk operation failed.')
}
const OSES = options('debian', 'ubuntu', 'fedora', 'centos', 'opensuse', 'freebsd', 'jeedom', 'homebridge', 'unknown')
const fields = computed<Field[]>(() => [
  { key: 'name', label: 'Name', required: true }, { key: 'os', label: 'System', type: 'select', options: OSES }, { key: 'memory', label: 'Memory', type: 'number', min: 256, max: info.data?.total_memory, unit: 'MB', required: true }, { key: 'vcpus', label: 'Processors', type: 'number', min: 1, max: info.data?.total_cpus, required: true },
  { key: 'enable_screen', label: 'Virtual screen', type: 'switch' }, { key: 'enable_cloudinit', label: 'Set up on first boot with cloud-init', type: 'switch' }, { key: 'cloudinit_hostname', label: 'Host name', show: f => f.enable_cloudinit }, { key: 'cloudinit_userdata', label: 'cloud-init user-data', type: 'textarea', show: f => f.enable_cloudinit },
  { key: 'bind_usb_ports', label: 'USB ports', type: 'multi', options: (info.data?.usb_ports || []).map((value: string) => ({ value, label: value })) }
])
function start(vm: any = null) {
  form.value = clone(vm || { name: '', os: 'debian', memory: 1024, vcpus: 1, enable_screen: true, enable_cloudinit: true, cloudinit_hostname: '', cloudinit_userdata: '#cloud-config\n', bind_usb_ports: [], disk_type: 'qcow2', disk_path: '', cd_path: '', new_disk: false, disk_folder: '', disk_size: 20 })
  form.value.bind_usb_ports ||= []
  editing.value = vm || {}
}
async function save() {
  saving.value = true
  const { new_disk, disk_folder, disk_size, status, mac, id, ...vm } = form.value
  const ok = await act(async () => {
    if (new_disk) {
      vm.disk_path = encodePath(`${decodePath(disk_folder).replace(/\/$/, '')}/${vm.name}.${vm.disk_type}`)
      const task = await fbx('/vm/disk/create', { method: 'POST', body: { disk_path: vm.disk_path, size: disk_size * 1e9, disk_type: vm.disk_type } })
      await diskTask(typeof task === 'object' ? task.id : task)
    }
    if (!vm.disk_path) throw new Error('Choose a disk image or create one.')
    if (!vm.cd_path) delete vm.cd_path
    await fbx(id == null ? '/vm/' : `/vm/${id}`, { method: id == null ? 'POST' : 'PUT', body: vm })
  }, id == null ? 'Virtual machine created' : 'Virtual machine saved')
  saving.value = false
  if (ok) editing.value = null
  vms.refresh()
}
const command = (vm: any, name: string) => act(() => fbx(`/vm/${vm.id}/${name}`, { method: 'POST' })).then(vms.refresh)
async function force(vm: any, name: string, title: string) {
  if (await confirm(`${title} ${vm.name}?`, 'This is like pulling the plug: unsaved data is lost.', title)) command(vm, name)
}
async function drop(vm: any) {
  if (await confirm(`Delete ${vm.name}?`, 'The disk image stays in your files.', 'Delete')) act(() => fbx(`/vm/${vm.id}`, { method: 'DELETE' }), 'Virtual machine deleted').then(vms.refresh)
}
const getDistro = (d: any) => act(async () => {
  const res = await fetch('/api/fbx/downloads/add', { method: 'POST', body: new URLSearchParams({ download_url: d.url, hash: d.hash || '' }) }).then(r => r.json())
  if (!res.success) throw new Error(res.msg || res.error_code || res.statusMessage)
}, 'Image added to your downloads')
const resize = ref<{ vm: any, info: any, size: number } | null>(null)
const openResize = (vm: any) => act(async () => {
  const disk = await fbx('/vm/disk/info', { method: 'POST', body: { disk_path: vm.disk_path } })
  resize.value = { vm, info: disk, size: Math.round(disk.virtual_size / 1e9) }
})
async function applyResize() {
  const { vm, size, info } = resize.value!
  if (size * 1e9 < info.virtual_size) return act(() => Promise.reject(new Error('Shrinking a disk destroys data, so only growing is offered.')))
  resize.value = null
  await act(async () => {
    const task = await fbx('/vm/disk/resize', { method: 'POST', body: { disk_path: vm.disk_path, size: size * 1e9, shrink_allow: false } })
    await diskTask(typeof task === 'object' ? task.id : task)
  }, 'Disk resized')
}
const menu = (vm: any) => vm.status === 'stopped'
  ? [[{ label: 'Edit', onSelect: () => start(vm) }, { label: 'Resize disk', onSelect: () => openResize(vm) }], [{ label: 'Delete', color: 'error' as const, onSelect: () => drop(vm) }]]
  : [[{ label: 'Restart now', onSelect: () => force(vm, 'restart', 'Restart') }, { label: 'Stop now', color: 'error' as const, onSelect: () => force(vm, 'stop', 'Stop') }]]
</script>

<template>
  <Page title="Virtual machines">
    <template #actions><UButton icon="i-lucide-plus" label="Create" @click="start()" /></template>
    <div v-if="info.data" class="grid gap-8 border-b border-default py-8 sm:grid-cols-2">
      <div v-for="r in [{ name: 'Memory', used: info.data.used_memory, total: info.data.total_memory, unit: 'MB' }, { name: 'Processors', used: info.data.used_cpus, total: info.data.total_cpus, unit: '' }]" :key="r.name"><p class="mb-2 flex justify-between text-sm"><span class="text-muted">{{ r.name }}</span><span class="num text-highlighted">{{ r.used }} of {{ r.total }} {{ r.unit }}</span></p><UProgress color="secondary" :model-value="r.used" :max="r.total || 1" :aria-label="`${r.name} in use`" /></div>
    </div>
    <Section title="Machines" wide>
      <Loadable :q="vms" empty="No virtual machine yet. Download a system below, then create one.">
        <ul class="divide-y divide-default">
          <li v-for="vm in vms.data" :key="vm.id" class="flex flex-wrap items-center gap-4 py-4">
            <span class="size-2.5 rounded-full" :class="vm.status === 'running' ? 'bg-success' : vm.status === 'stopped' ? 'bg-accented' : 'animate-pulse bg-warning'" />
            <span class="min-w-40 flex-1"><span class="block font-medium text-highlighted">{{ vm.name }}</span><span class="text-xs text-muted">{{ label(vm.status) }}, {{ label(vm.os) }}, {{ vm.vcpus }} CPU, {{ vm.memory }} MB</span></span>
            <UButton v-if="vm.status === 'stopped'" size="sm" icon="i-lucide-play" label="Start" @click="command(vm, 'start')" />
            <template v-if="vm.status === 'running'"><UButton size="sm" color="neutral" variant="outline" icon="i-lucide-square-terminal" label="Console" @click="terminal = vm" /><UButton v-if="vm.enable_screen" size="sm" color="neutral" variant="outline" icon="i-lucide-monitor" label="Screen" @click="screen = vm" /><UButton size="sm" color="neutral" variant="outline" icon="i-lucide-power" label="Shut down" @click="command(vm, 'powerbutton')" /></template>
            <UDropdownMenu :items="menu(vm)"><UButton size="sm" color="neutral" variant="ghost" icon="i-lucide-ellipsis" aria-label="More" /></UDropdownMenu>
          </li>
        </ul>
      </Loadable>
    </Section>
    <Section title="Ready-made systems" description="Downloads a disk image to your Freebox."><Loadable :q="distros"><ul class="divide-y divide-default text-sm"><li v-for="d in distros.data" :key="d.url" class="flex items-center justify-between gap-4 py-2"><span>{{ d.name }}</span><UButton size="sm" color="neutral" variant="ghost" icon="i-lucide-download" label="Download" @click="getDistro(d)" /></li></ul></Loadable></Section>

    <USlideover :open="!!editing" :title="editing?.id == null ? 'Create a virtual machine' : `Edit ${editing.name}`" description=" " :ui="{ content: 'max-w-xl' }" @update:open="o => { if (!o && !saving) editing = null }">
      <template #body>
        <form id="vm-form" class="space-y-6" @submit.prevent="save">
          <Fields :form="form" :fields="fields" :disabled="saving" />
          <template v-if="editing?.id == null"><USwitch v-model="form.new_disk" label="Create an empty disk" description="Otherwise use an image you downloaded" /><USelect v-model="form.disk_type" class="w-40" :items="['qcow2', 'raw']" aria-label="Disk format" /></template>
          <template v-if="form.new_disk"><UFormField label="Folder for the disk"><FolderInput v-model="form.disk_folder" /></UFormField><UFormField label="Disk size"><UInput v-model.number="form.disk_size" type="number" min="1"><template #trailing><span class="text-xs text-muted">GB</span></template></UInput></UFormField></template>
          <UFormField v-else label="Disk image"><FolderInput v-model="form.disk_path" files /></UFormField>
          <UFormField label="Installation CD (ISO), optional"><FolderInput v-model="form.cd_path" files /></UFormField>
        </form>
      </template>
      <template #footer><UButton type="submit" form="vm-form" :loading="saving" :label="editing?.id == null ? 'Create machine' : 'Save changes'" /></template>
    </USlideover>
    <UModal :open="!!resize" title="Resize disk" :description="resize ? `Uses ${bytes(resize.info.actual_size)} on your storage today.` : ''" @update:open="o => { if (!o) resize = null }"><template #body><UFormField v-if="resize" label="New size"><UInput v-model.number="resize.size" type="number" class="w-full"><template #trailing><span class="text-xs text-muted">GB</span></template></UInput></UFormField></template><template #footer><UButton label="Resize" @click="applyResize" /></template></UModal>
    <UModal :open="!!terminal" :title="terminal?.name" description="Serial console" :ui="{ content: 'max-w-5xl' }" @update:open="o => { if (!o) terminal = null }"><template #body><VmConsole v-if="terminal" :id="terminal.id" /></template></UModal>
    <UModal :open="!!screen" :title="screen?.name" description="Virtual screen" fullscreen @update:open="o => { if (!o) screen = null }"><template #body><VmScreen v-if="screen" :id="screen.id" /></template></UModal>
  </Page>
</template>
