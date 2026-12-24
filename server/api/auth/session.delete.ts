import { TOKEN_COOKIE } from '../../utils/freebox'

export default defineEventHandler(async (event) => {
  const token = requireToken(event)
  const session = await freeboxSession(token).catch(() => null)
  if (session) {
    await freeboxCall('/login/logout/', { method: 'POST', headers: { 'x-fbx-app-auth': session.session_token } }).catch(() => null)
  }
  forgetSession(token)
  deleteCookie(event, TOKEN_COOKIE, { path: '/' })
  return { ok: true }
})
