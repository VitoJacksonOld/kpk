import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from 'node:fs'
import {
  canApply,
  delivery,
  scheduleMinute,
  seconds,
  startOffset
} from '../../packages/game-domain/identity.ts'
test('delivery and schedule boundaries', () => {
  const s = { id: 'a', used: ['b'], rejected: ['c'] }
  for (const [from, op, state] of [
    ['a', 'd', 'foreign'],
    ['z', 'b', 'used'],
    ['z', 'c', 'rejected'],
    ['z', 'd', 'available']
  ]) {
    assert.equal(delivery(s, from, op), state)
    assert.equal(canApply[state], state === 'available')
  }
  assert.equal(delivery(s, 'z', 'd', 'other'), 'foreign')
  assert.equal(startOffset(scheduleMinute(0), seconds(60), seconds(61)), 86339)
  assert.equal(startOffset(scheduleMinute(0), seconds(60), seconds(60)), -60)
  assert.throws(() => scheduleMinute(1440), /minute/)
  assert.throws(() => seconds(NaN), /seconds/)
})
test('compiler distinguishes verified identities, units and complete delivery tables', (t) => {
  mkdirSync('.local', { recursive: true })
  const dir = mkdtempSync('.local/typing-')
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = dir + '/probe.ts'
  writeFileSync(
    file,
    [
      "import {delivery,startOffset,scheduleMinute,seconds,canApply,type PlayerId,type OperationId,type Delivery} from '../../packages/game-domain/identity.ts'",
      'declare const p:PlayerId, o:OperationId, s:Parameters<typeof delivery>[0]',
      'delivery(s,p,o);startOffset(scheduleMinute(1),seconds(60),seconds(0));canApply satisfies Record<Delivery,boolean>',
      'delivery(s,o,p)',
      'startOffset(seconds(0),scheduleMinute(1),seconds(60))',
      'const partial: Record<Delivery, boolean> = {foreign:false,rejected:false,available:true}'
    ].join('\n')
  )
  const result = spawnSync(
    process.execPath,
    [
      'node_modules/typescript/bin/tsc',
      '--ignoreConfig',
      '--pretty',
      'false',
      '--strict',
      '--skipLibCheck',
      '--allowImportingTsExtensions',
      '--noEmit',
      file
    ],
    { encoding: 'utf8' }
  )
  assert.equal(result.stdout.match(/error TS/g)?.length, 3, result.stdout)
  assert.equal(result.status, 1, result.stderr + result.stdout)
  assert.deepEqual(
    [...result.stdout.matchAll(/probe\.ts\((\d+),\d+\): error TS(\d+)/g)].map((m) => m.slice(1)),
    [
      ['4', '2345'],
      ['5', '2345'],
      ['6', '2741']
    ],
    result.stdout
  )
})
