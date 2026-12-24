export default defineEventHandler(async (event) => {
  const track = Number(getQuery(event).track_id)
  if (!Number.isInteger(track)) throw createError({ statusCode: 400, statusMessage: 'invalid_track_id' })
  const { status } = await freeboxCall(`/login/authorize/${track}`)
  return { status: status as 'pending' | 'granted' | 'denied' | 'timeout' | 'unknown' }
})
