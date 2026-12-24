export const NAV: { label: string, items: { label: string, icon: string, to: string, needs?: string }[] }[] = [
  { label: 'Network', items: [
    { label: 'Overview', icon: 'i-lucide-radar', to: '/' },
    { label: 'Internet', icon: 'i-lucide-globe', to: '/internet' },
    { label: 'Devices', icon: 'i-lucide-monitor-smartphone', to: '/devices' },
    { label: 'Wi-Fi', icon: 'i-lucide-wifi', to: '/wifi' },
    { label: 'Local network', icon: 'i-lucide-network', to: '/lan' },
    { label: 'Ports', icon: 'i-lucide-door-open', to: '/ports' },
    { label: 'VPN', icon: 'i-lucide-shield', to: '/vpn' },
    { label: 'Access profiles', icon: 'i-lucide-users', to: '/profiles' }
  ] },
  { label: 'Content', items: [
    { label: 'Files', icon: 'i-lucide-folder', to: '/files' },
    { label: 'Downloads', icon: 'i-lucide-download', to: '/downloads' },
    { label: 'TV', icon: 'i-lucide-tv', to: '/tv' },
    { label: 'Phone', icon: 'i-lucide-phone', to: '/phone' },
    { label: 'Home', icon: 'i-lucide-house', to: '/home', needs: 'has_home_automation' }
  ] },
  { label: 'Box', items: [
    { label: 'Storage', icon: 'i-lucide-hard-drive', to: '/storage' },
    { label: 'Sharing', icon: 'i-lucide-share-2', to: '/sharing' },
    { label: 'Virtual machines', icon: 'i-lucide-server', to: '/vms', needs: 'has_vm' },
    { label: 'System', icon: 'i-lucide-cpu', to: '/system' }
  ] }
]
