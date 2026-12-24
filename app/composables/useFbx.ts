export class FbxError extends Error {
  constructor(public code: string, message: string) {
    super(message)
  }
}

const HINTS: Record<string, string> = {
  insufficient_rights: 'This browser lacks the permission. Grant it in Freebox OS → Paramètres → Gestion des accès → Applications.',
  not_paired: 'This browser is not paired with the Freebox.',
  invalid_token: 'The Freebox revoked this browser. Pair it again.'
}

export async function fbx<T = any>(path: string, options: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE', body?: any } = {}): Promise<T> {
  const res = await fetch(`/api/fbx${path}`, {
    method: options.method,
    headers: options.body === undefined || options.body instanceof FormData ? undefined : { 'content-type': 'application/json' },
    body: options.body === undefined || options.body instanceof FormData ? options.body : JSON.stringify(options.body)
  })
  const text = await res.text()
  let reply: any
  try {
    reply = parseReply(text)
  } catch {
    if (res.ok) return text as T
  }
  if (!res.ok || !reply?.success) {
    const code = reply?.error_code || reply?.data?.error_code || reply?.statusMessage || `http_${res.status}`
    if (code === 'not_paired' || code === 'invalid_token') navigateTo('/pair')
    throw new FbxError(code, HINTS[code] || reply?.msg || reply?.data?.msg || label(code))
  }
  return reply.result
}

export function useFbx<T = any>(path: MaybeRefOrGetter<string>, poll = 0, map: (value: any) => T = v => v) {
  const { data, error, status, refresh } = useAsyncData<T>(
    computed(() => toValue(path)),
    async () => map(await fbx(toValue(path)) ?? null),
    { deep: false }
  )
  if (poll) {
    let timer: ReturnType<typeof setInterval>
    onMounted(() => {
      timer = setInterval(() => {
        if (!document.hidden && status.value !== 'pending') refresh()
      }, poll)
    })
    onBeforeUnmount(() => clearInterval(timer))
  }
  return reactive({ data, error, status, refresh: () => refresh() })
}

export function useAct() {
  const toast = useToast()
  return async (action: () => Promise<unknown>, success?: string) => {
    try {
      await action()
      if (success) toast.add({ title: success, color: 'success', icon: 'i-lucide-check' })
      return true
    } catch (e: any) {
      toast.add({ title: 'The Freebox refused', description: e.message, color: 'error', icon: 'i-lucide-triangle-alert' })
      return false
    }
  }
}

interface Confirmation {
  title: string
  description?: string
  label?: string
  resolve: (ok: boolean) => void
}

export const useConfirmation = () => useState<Confirmation | null>('confirmation', () => null)

export function useConfirm() {
  const state = useConfirmation()
  return (title: string, description?: string, label?: string) =>
    new Promise<boolean>((resolve) => {
      state.value = { title, description, label, resolve }
    })
}

export const usePermissions = () => useState<Record<string, boolean> | null>('permissions', () => null)
export const useBox = () => useState<any>('box', () => null)

export function useTab(first: string) {
  const route = useRoute()
  return computed(() => String(route.query.tab || first))
}

export function useSocket(path: string, onMessage: (data: any) => void) {
  const socket = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/_ws${path}`)
  socket.binaryType = 'arraybuffer'
  socket.onmessage = e => onMessage(e.data)
  return socket
}

export function useFbxEvents(events: string[], onEvent: (event: string, result: any) => void) {
  let socket: WebSocket | undefined
  onMounted(() => {
    socket = useSocket('/ws/event', (data) => {
      const message = JSON.parse(data)
      if (message.action === 'notification') onEvent(`${message.source}_${message.event}`, message.result)
    })
    socket.onopen = () => socket!.send(JSON.stringify({ action: 'register', events }))
  })
  onBeforeUnmount(() => socket?.close())
}
