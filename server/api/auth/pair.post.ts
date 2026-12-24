import { APP } from '../../utils/freebox'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const deviceName = String(body?.device_name || 'Browser').slice(0, 60)
  const { app_token, track_id } = await freeboxCall('/login/authorize/', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...APP, device_name: deviceName })
  })
  setTokenCookie(event, app_token)
  return { track_id: track_id as number }
})
