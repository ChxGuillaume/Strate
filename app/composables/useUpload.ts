const CHUNK = 512 * 1024
const WINDOW = 8

export function uploadFile(file: File, dirname: string, options: { onProgress: (sent: number) => void, onConflict: () => Promise<boolean>, signal: AbortSignal }) {
  return new Promise<void>((resolve, reject) => {
    let offset = 0
    let inFlight = 0
    let finalizing = false
    let settled = false
    const finish = (error?: Error) => {
      if (settled) return
      settled = true
      socket.close()
      if (error) reject(error)
      else resolve()
    }
    const command = (body: Dict) => socket.send(new Blob([new Uint8Array([0]), JSON.stringify({ request_id: 1, ...body })]))
    const start = (force: string) => command({ action: 'upload_start', size: file.size, dirname, filename: file.name, force })
    const pump = () => {
      while (inFlight < WINDOW && offset < file.size) {
        socket.send(new Blob([new Uint8Array([1]), file.slice(offset, offset + CHUNK)]))
        offset += CHUNK
        inFlight++
      }
      if (!inFlight && !finalizing) {
        finalizing = true
        command({ action: 'upload_finalize' })
      }
    }
    const socket = useSocket('/ws/upload', async (raw) => {
      const message = JSON.parse(raw)
      if (!message.success) {
        if (message.action === 'upload_start' && /conflict/.test(message.error_code || '')) {
          return await options.onConflict() ? start('overwrite') : finish(new Error('Skipped, the file already exists'))
        }
        return finish(new Error(message.msg || message.error_code || 'Upload failed'))
      }
      if (message.action === 'upload_start') pump()
      if (message.action === 'upload_data') {
        inFlight--
        options.onProgress(Math.min(file.size, message.result?.total_len ?? offset))
        pump()
      }
      if (message.action === 'upload_finalize') finish()
    })
    socket.onopen = () => start('missing')
    socket.onclose = () => finish(new Error('Connection to the Freebox lost'))
    options.signal.addEventListener('abort', () => {
      if (socket.readyState === WebSocket.OPEN) command({ action: 'upload_cancel' })
      setTimeout(() => finish(new Error('Cancelled')), 300)
    })
  })
}
