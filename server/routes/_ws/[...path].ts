import { TOKEN_COOKIE } from '../../utils/freebox'

const ALLOWED = /^\/(ws\/event|ws\/upload|vm\/\d+\/(console|vnc))$/

type Frame = string | Uint8Array<ArrayBuffer>

interface Link {
  path: string
  upstream?: WebSocket
  queue: Frame[]
  closed: boolean
}
const links = new Map<string, Link>()

function toFrame(path: string, bytes: Uint8Array<ArrayBuffer>): Frame {
  if (path === '/ws/event') return new TextDecoder().decode(bytes)
  if (path === '/ws/upload') return bytes[0] === 0 ? new TextDecoder().decode(bytes.subarray(1)) : bytes.subarray(1)
  return bytes
}

function readToken(cookies: string | null) {
  const pair = cookies?.split(/;\s*/).find(c => c.startsWith(`${TOKEN_COOKIE}=`))
  return pair ? decodeURIComponent(pair.slice(TOKEN_COOKIE.length + 1)) : ''
}

export default defineWebSocketHandler({
  upgrade(request) {
    const headers = new Headers(request.headers as HeadersInit)
    const origin = headers.get('origin')
    const host = headers.get('x-forwarded-host') || headers.get('host')
    if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) {
      return new Response('cross_origin_denied', { status: 403 })
    }
  },
  async open(peer) {
    const path = new URL(peer.request.url, 'http://localhost').pathname.replace('/_ws', '')
    const token = readToken(peer.request.headers.get('cookie'))
    if (!token || !ALLOWED.test(path)) return peer.close(4403, 'forbidden')

    const link: Link = { path, queue: [], closed: false }
    links.set(peer.id, link)
    try {
      const { session_token } = await freeboxSession(token)
      const url = (await freeboxApiBase()).replace(/^http/, 'ws') + path
      if (link.closed) return
      const upstream = new WebSocket(url, { headers: { 'x-fbx-app-auth': session_token } } as never)
      upstream.binaryType = 'arraybuffer'
      link.upstream = upstream
      upstream.onopen = () => link.queue.splice(0).forEach(m => upstream.send(m))
      upstream.onmessage = ({ data }) => peer.send(typeof data === 'string' ? data : new Uint8Array(data))
      upstream.onerror = () => {
        forgetSession(token)
        peer.close(4502, 'freebox error')
      }
      upstream.onclose = () => peer.close(1000, 'freebox closed')
    } catch {
      peer.close(4502, 'freebox unreachable')
    }
  },
  message(peer, message) {
    const link = links.get(peer.id)
    if (!link) return
    const frame = toFrame(link.path, new Uint8Array(message.uint8Array()))
    if (link.upstream?.readyState === WebSocket.OPEN) link.upstream.send(frame)
    else link.queue.push(frame)
  },
  close(peer) {
    const link = links.get(peer.id)
    if (!link) return
    link.closed = true
    link.upstream?.close()
    links.delete(peer.id)
  }
})
