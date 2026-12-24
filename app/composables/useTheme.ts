export const PALETTES = [{ value: 'red', label: 'Free red' }, { value: 'sunset', label: 'Sunset' }, { value: 'lagoon', label: 'Lagoon' }]
export const MODES = [{ value: 'system', label: 'System', icon: 'i-lucide-monitor' }, { value: 'dark', label: 'Dark', icon: 'i-lucide-moon' }, { value: 'light', label: 'Light', icon: 'i-lucide-sun' }]

export function usePalette() {
  const saved = useState('palette', () => localStorage.getItem('palette') || 'red')
  return computed({
    get: () => saved.value,
    set: (value) => {
      saved.value = value
      localStorage.setItem('palette', value)
      document.documentElement.dataset.palette = value
    }
  })
}
