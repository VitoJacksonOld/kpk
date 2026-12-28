import test from 'node:test'
import assert from 'node:assert/strict'
import { events, http, standings } from '../services/event-server/events.mjs'
import { keys, seal } from '../packages/game-domain/operations.ts'
import { defaultThresholds } from '../packages/game-domain/fieldState.ts'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('SQLite event isolation, rejection, restart and invalid HTTP sync', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'kpk-service-'))
  const file = join(dir, 'events.sqlite')
  let service = events(file)
  t.after(() => {
    service.close()
    rmSync(dir, { recursive: true })
  })
  const { publicKey: authority } = await keys()
  for (const name of ['A', 'B']) service.manage(name, 'create', { authority })
  const config = {
    version: 2,
    release: 1,
    clock: 'local',
    thresholds: defaultThresholds,
    schedule: [{ minute: 700, seconds: 120 }]
  }
  service.manage('A', 'publish', config)
  assert.throws(() => service.manage('A', 'create', { authority }))
  service.close()
  service = events(file)
  assert.equal(service.manage('A', 'results').config.version, 2)
  assert.equal(service.manage('B', 'results').config, null)
  const server = http(service, 'http://localhost')
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    for (const suffix of ['', '/publish', '/lookup']) {
      const response = await fetch('http://127.0.0.1:' + server.address().port + '/A' + suffix, {
        method: 'POST',
        body: '{'
      })
      assert.equal(response.status, 400)
      assert.equal(response.headers.get('cache-control'), 'no-store')
    }
    assert.equal(service.manage('A', 'results').players.length, 0)
  } finally {
    server.close()
  }
})
test('15 top twenty and personal row outside it', () => {
  const rows = Array.from({ length: 24 }, (_, i) => ({
    player: String(i),
    data: { call: String(i), alive: 0, quests: i, survived: 0, ach: 0, notes: 0, deaths: 0, stormDeaths: 0 }
  }))
  const rank = standings(rows, '0')
  assert.equal(rank.top.length, 20)
  assert.equal(rank.total, 24)
  assert.equal(rank.own.rank, 24)
  assert.equal(standings(rows, 'nobody').own, null)
  rows[0].data.quests = 23
  assert.equal(standings(rows, '0').own.rank, 1)
})
test('E21 signed publish, lost response, readback, conflict, release and permissions', async (t) => {
  const db = events(':memory:'),
    admin = await keys(),
    net = http(db, 'http://127.0.0.1')
  net.listen(0, '127.0.0.1')
  await once(net, 'listening')
  t.after(() => {
    net.close()
    db.close()
  })
  db.manage('TRAIN', 'create', { authority: admin.publicKey, release: 2 })
  const cfg = { version: 1, release: 2, schedule: [], thresholds: defaultThresholds, clock: 'local' }
  async function publish(data, key = admin, event = 'TRAIN') {
    const raw = await seal(
      {
        kind: 'CONFIG',
        from: 'a',
        op: crypto.randomUUID(),
        issuer: key.publicKey,
        event,
        item: JSON.stringify(data)
      },
      key.secret
    )
    const response = await fetch('http://127.0.0.1:' + net.address().port + '/TRAIN/publish', {
      method: 'POST',
      body: raw
    })
    assert.ok(response.ok)
    return response.json()
  }
  await publish(cfg)
  assert.deepEqual(await publish(cfg), cfg)
  await assert.rejects(publish({ ...cfg, version: 2, release: 1 }))
  await assert.rejects(publish(cfg, await keys()))
  await assert.rejects(publish(cfg, admin, 'OTHER'))
  await publish({ ...cfg, version: 2 })
  await assert.rejects(publish(cfg))
})
