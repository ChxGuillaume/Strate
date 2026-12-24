<script setup lang="ts">
const model = defineModel<{ id: string, val: string }[]>({ required: true })
const IDS = 'time_offset time_server log_server cookie_server lpr_server impress_server resource_location_server hostname merit_dump_file domain_name swap_server root_path extensions_path ip_fwd ip_fwd_non_local ip_max_reassembly_size ip_ttl ip_pmtu_timeout mtu local_subnets mask_discovery mask_supplier perform_rd rs_address trailer_encapsulation arp_cache_timeout eth_encapsulation tcp_ttl tcp_keepalive_interval tcp_keepalive_garbage nis_domain nis_server ntp_server vendor_specific nis_plus_domain nis_plus_server tftp_server_name bootfile_name mobile_ip_agent smtp_server pop3_server nntp_server www_server finger_server irc_server streettalk_server stda_server slp_directory_agent slp_service_scope nds_servers nds_tree_name nds_context ldap_servers timezone_posix timezone_database name_service domain_search classless_static_route capwap_ac tftp_server_address'.split(' ')
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="mb-2 text-sm font-medium text-highlighted">Extra DHCP options</legend>
    <div v-for="(o, i) in model" :key="i" class="flex gap-2">
      <USelectMenu v-model="o.id" :items="IDS" class="w-52" aria-label="Option" /><UInput v-model="o.val" class="flex-1" placeholder="Value" aria-label="Value" />
      <UButton color="neutral" variant="ghost" icon="i-lucide-trash-2" aria-label="Remove option" @click="model = model.filter((_, j) => j !== i)" />
    </div>
    <UButton size="sm" color="neutral" variant="outline" icon="i-lucide-plus" label="Add option" @click="model = [...model, { id: 'ntp_server', val: '' }]" />
  </fieldset>
</template>
