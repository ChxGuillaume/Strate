import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { decodePath, diff, encodePath, paintRange, parseReply, setPath } from '../app/utils/fbx.ts'
import { createHandoffs } from '../server/utils/handoff.ts'
import { createLimiter, seal, unseal } from '../server/utils/seal.ts'
import { describeBrowser, guessAaguid, passkeyPlace, readAaguid } from '../app/utils/passkeys.ts'
import { poolOptions } from '../app/utils/fields.ts'
import { between, hostIp, hostMatches, ipKey, sortBy } from '../app/utils/hosts.ts'
import { crowd, fillLive, resample, ribbon } from '../app/utils/layers.ts'

test('diff keeps only changed leaves and whole arrays', () => {
  const before = { a: 1, bt: { max: 5, dht: true }, dns: ['1', '2'] }
  assert.deepEqual(diff(before, { a: 1, bt: { max: 6, dht: true }, dns: ['1'] }), { bt: { max: 6 }, dns: ['1'] })
  assert.deepEqual(diff(before, structuredClone(before)), {})
})

test('paths survive base64 with accents', () => {
  assert.equal(encodePath('/Disque dur/Téléchargements/'), 'L0Rpc3F1ZSBkdXIvVMOpbMOpY2hhcmdlbWVudHMv')
  assert.equal(decodePath(encodePath('/été ☀')), '/été ☀')
})

test('empty lists sent as {} become arrays', () => {
  assert.deepEqual(parseReply('{"result":{"data":{},"dns":["1"],"host":{"id":1}}}'), { result: { data: [], dns: ['1'], host: { id: 1 } } })
})

test('setPath creates missing parents', () => {
  const target = {}
  setPath(target, 'a.b', 1)
  assert.deepEqual(target, { a: { b: 1 } })
})

test('paintRange wraps past midnight and past sunday', () => {
  const day = paintRange(Array(168).fill(0), 24, [0], 22 * 60, 2 * 60, 1)
  assert.deepEqual(day.flatMap((v, i) => v ? [i] : []), [22, 23, 24, 25])
  const week = paintRange(Array(168).fill(0), 24, [6], 23 * 60, 60, 1)
  assert.deepEqual(week.flatMap((v, i) => v ? [i] : []), [0, 167])
})

test('resample averages down, pads live data on the old side and survives no data', () => {
  assert.deepEqual(resample([1, 3, 5, 7], 2), [2, 6])
  assert.deepEqual(resample([4, 5], 4, true), [0, 0, 4, 5])
  assert.deepEqual(resample([1, 2], 4), [1, 1, 2, 2])
  assert.deepEqual(resample([], 2), [0, 0])
})

test('box history is stretched to the live step', () => {
  assert.deepEqual(fillLive([{ time: 0, v: 0 }, { time: 4, v: 8 }], 2), [{ time: 0, v: 0 }, { time: 2, v: 4 }, { time: 4, v: 8 }])
  assert.deepEqual(fillLive([], 2), [])
})

test('crowded layers keep room for the overflow marker', () => {
  assert.deepEqual(crowd([1, 2, 3], 3), { shown: [1, 2, 3], more: 0 })
  assert.deepEqual(crowd([1, 2, 3, 4], 3), { shown: [1, 2], more: 2 })
})

test('a stream fills its height whatever its own peak is', () => {
  const tallest = (peak: number) => Math.min(...ribbon(Array(90).fill(peak), peak, i => i, 100, 80, 1).match(/-?[\d.]+/g)!.map(Number).filter((_, i) => i % 2))
  assert.equal(tallest(1000), tallest(5))
  assert.ok(tallest(5) < 20)
})

test('VPN pool offers the whole range and marks taken addresses', () => {
  const list = poolOptions({ ip_start: '192.168.27.254', ip_end: '192.168.28.1', reservations: [{ login: 'test', ip: '192.168.27.254' }] })
  assert.deepEqual(list.map(o => o.value), ['192.168.27.254', '192.168.27.255', '192.168.28.0', '192.168.28.1'])
  assert.deepEqual(list.filter(o => o.disabled).map(o => o.label), ['192.168.27.254 (test)'])
  assert.deepEqual(poolOptions(null), [])
})

test('addresses sort as numbers and missing ones stay last both ways', () => {
  const sorted = (list: (string | undefined)[], down = false) => sortBy(list, ipKey, down)
  assert.deepEqual(sorted(['192.168.1.10', undefined, '192.168.1.9']), ['192.168.1.9', '192.168.1.10', undefined])
  assert.deepEqual(sorted(['192.168.1.9', undefined, '192.168.1.10'], true), ['192.168.1.10', '192.168.1.9', undefined])
  assert.deepEqual(sorted(['2a01::10', '2a01::9', '2a01:0:0:1::1']), ['2a01::9', '2a01::10', '2a01:0:0:1::1'])
})

test('the main IPv6 is an active public one', () => {
  const host = { l3connectivities: [{ af: 'ipv6', addr: '2a01::1', active: false }, { af: 'ipv6', addr: 'fe80::1', active: true }, { af: 'ipv6', addr: '2a01::2', active: true }] }
  assert.equal(hostIp(host, 'ipv6'), '2a01::2')
  assert.equal(hostIp(host), undefined)
})

test('a saved token opens only with its own secret, kind and id', async () => {
  for (const [kind, secret, wrong] of [['password', 'correct horse battery', 'correct horse batterY'], ['passkey', 'A'.repeat(43), 'B'.repeat(43)]] as const) {
    const sealed = await seal('app/token+1', kind, 'one', secret)
    assert.ok(!JSON.stringify(sealed).includes('app/token'))
    assert.equal(await unseal(sealed, kind, 'one', secret), 'app/token+1')
    assert.equal(await unseal(sealed, kind, 'one', wrong), null)
    assert.equal(await unseal(sealed, kind, 'two', secret), null)
    assert.equal(await unseal({ ...sealed, data: Buffer.from('xxxxxxxxxxx').toString('base64') }, kind, 'one', secret), null)
    assert.notEqual((await seal('app/token+1', kind, 'one', secret)).data, sealed.data)
  }
})

test('password guesses are slowed down until a success', () => {
  let time = 0
  const limiter = createLimiter(3, () => time)
  assert.deepEqual([limiter.take(), limiter.take(), limiter.take(), limiter.take()], [0, 0, 0, 30])
  time = 30_000
  assert.deepEqual([limiter.take(), limiter.take()], [0, 60])
  limiter.reset()
  assert.equal(limiter.take(), 0)
})

test('passkeys are named after their provider, place and browser', () => {
  const data = new Uint8Array(60)
  data.set(Buffer.from('fbfc3007154e4ecc8c0b6e020557d7bd', 'hex'), 37)
  assert.equal(readAaguid(data), '')
  data[32] = 0x45
  assert.equal(readAaguid(data), 'fbfc3007-154e-4ecc-8c0b-6e020557d7bd')
  assert.equal(describeBrowser('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/143.0 Safari/537.36 Edg/143.0'), 'Edge on Windows')
  assert.equal(describeBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) Version/18.4 Safari/604.1'), 'Safari on iPhone')
  const appleId = Buffer.alloc(20).toString('base64url')
  assert.equal(guessAaguid(appleId, ['hybrid']), 'f24a8e70-d0d3-f82c-2937-32523cc4de5a')
  assert.equal(guessAaguid(appleId, ['internal']), '')
  assert.equal(guessAaguid(Buffer.alloc(16).toString('base64url'), ['hybrid']), '')
  assert.deepEqual([['hybrid'], ['usb', 'nfc'], ['internal', 'hybrid'], undefined].map(t => passkeyPlace(t).name), ['Phone or tablet', 'Security key', 'Passkey', 'Passkey'])
})

test('devices are found by name, brand, MAC or any address', () => {
  const host = { primary_name: 'Living room TV', vendor_name: 'Samsung', l2ident: { id: 'AA:BB:CC:00:00:02' }, l3connectivities: [{ af: 'ipv4', addr: '192.168.1.76' }, { af: 'ipv6', addr: '2001:db8::2006' }] }
  for (const text of ['living', ' SAMSUNG ', 'aa:bb:cc', '1.76', 'DB8::2006', '']) assert.ok(hostMatches(host, text), text)
  assert.ok(!hostMatches(host, 'sonos'))
  assert.ok(!hostMatches({ l2ident: { id: 'AA' } }, 'undefined'))
})

test('a range covers both ends in either direction', () => {
  const list = ['a', 'b', 'c', 'd']
  assert.deepEqual(between(list, 'b', 'd'), ['b', 'c', 'd'])
  assert.deepEqual(between(list, 'd', 'b'), ['b', 'c', 'd'])
  assert.deepEqual(between(list, 'gone', 'c'), ['c'])
  assert.deepEqual(between(list, undefined, 'c'), ['c'])
})

test('a phone redeems its code once, in time, and only with its own verifier', () => {
  let time = 0
  const handoffs = createHandoffs(60_000, () => time)
  const challenge = createHash('sha256').update('verifier').digest('base64url')
  const issue = () => handoffs.issue('token', challenge)
  const code = issue()
  assert.equal(handoffs.redeem(code, 'verifier'), 'token')
  assert.equal(handoffs.redeem(code, 'verifier'), null)
  const stolen = issue()
  assert.equal(handoffs.redeem(stolen, 'guess'), null)
  assert.equal(handoffs.redeem(stolen, 'verifier'), null)
  const late = issue()
  time = 60_000
  assert.equal(handoffs.redeem(late, 'verifier'), null)
  assert.equal(handoffs.redeem('unknown', 'verifier'), null)
})
