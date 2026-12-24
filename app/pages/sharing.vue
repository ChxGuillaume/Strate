<script setup lang="ts">
const receivers = useFbx<any[]>('/airmedia/receivers/')
const act = useAct()
const stop = (r: any, type: string) => act(() => fbx(`/airmedia/receivers/${encodeURIComponent(r.name)}/`, { method: 'POST', body: { action: 'stop', media_type: type } }), 'Playback stopped')
const MACS = ['powerbook', 'powermac', 'macmini', 'imac', 'macbook', 'macbookpro', 'macbookair', 'macpro', 'appletv', 'airport', 'xserve']
</script>

<template>
  <Page title="Sharing">
    <Settings title="Windows (SMB)" path="/netshare/samba/" :fields="[{ key: 'file_share_enabled', label: 'Share files', type: 'switch' }, { key: 'print_share_enabled', label: 'Share printers', type: 'switch' }, { key: 'smbv2_enabled', label: 'Use SMB 2 and 3', type: 'switch' }, { key: 'logon_enabled', label: 'Ask for a password', type: 'switch' }, { key: 'workgroup', label: 'Workgroup' }, { key: 'logon_user', label: 'User name' }, { key: 'logon_password', label: 'Password', type: 'password' }]" />
    <Settings title="Mac (AFP)" path="/netshare/afp/" :fields="[{ key: 'enabled', label: 'Share files', type: 'switch' }, { key: 'guest_allow', label: 'Allow guests', type: 'switch' }, { key: 'server_type', label: 'Icon shown on Macs', type: 'select', options: options(...MACS) }, { key: 'login_name', label: 'User name' }, { key: 'login_password', label: 'Password', type: 'password' }]" />
    <Settings title="FTP" path="/ftp/config/" :fields="[{ key: 'enabled', label: 'Run the FTP server', type: 'switch' }, { key: 'allow_anonymous', label: 'Allow anonymous access', type: 'switch' }, { key: 'allow_anonymous_write', label: 'Anonymous users can write', type: 'switch' }, { key: 'allow_remote_access', label: 'Reachable from the internet', type: 'switch', help: 'Needs a strong password' }, { key: 'password', label: 'Password', type: 'password' }, { key: 'port_ctrl', label: 'Control port', type: 'number' }, { key: 'port_data', label: 'Data port', type: 'number' }]">
      <template #before="{ data }"><p v-if="data.weak_password" class="flex items-center gap-2 text-sm text-toned"><UIcon name="i-lucide-triangle-alert" class="size-4 text-warning" />The password is too weak for remote access.</p></template>
    </Settings>
    <Settings title="TFTP" description="Serves boot files to network devices." path="/tftp/config/" :fields="[{ key: 'enabled', label: 'Run the TFTP server', type: 'switch' }, { key: 'root', label: 'Folder', type: 'path' }]" />
    <Settings title="Media server (UPnP AV)" description="TVs and consoles can browse your films, music and photos." path="/upnpav/config/" :fields="[{ key: 'enabled', label: 'Run the media server', type: 'switch' }]" />
    <Settings title="AirMedia" description="Phones and Macs can play sound on the Freebox." path="/airmedia/config/" :fields="[{ key: 'enabled', label: 'Accept AirMedia', type: 'switch' }, { key: 'password', label: 'Password', type: 'password' }]" />
    <Section title="AirMedia screens" description="Start playback from the file browser.">
      <Loadable :q="receivers" empty="No screen found."><ul class="divide-y divide-default text-sm"><li v-for="r in receivers.data" :key="r.name" class="flex items-center justify-between gap-4 py-2"><span><span class="text-highlighted">{{ r.name }}</span><span class="block text-xs text-muted">{{ Object.entries(r.capabilities || {}).filter(([, on]) => on).map(([k]) => k).join(', ') }}{{ r.password_protected ? ', password protected' : '' }}</span></span><span class="flex gap-1"><UButton size="sm" color="neutral" variant="ghost" label="Stop video" @click="stop(r, 'video')" /><UButton size="sm" color="neutral" variant="ghost" label="Stop photo" @click="stop(r, 'photo')" /></span></li></ul></Loadable>
    </Section>
  </Page>
</template>
