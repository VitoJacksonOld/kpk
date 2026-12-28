import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inspectModule } from './ownership.mjs'
test('platform calls require explicit owners', () => {
  for (const code of [
    'fetch(url)',
    'new WebSocket(url)',
    'localStorage.setItem(key,data)',
    'navigator.onLine',
    'setInterval(fn,1)',
    'URL.createObjectURL(blob)'
  ])
    assert.throws(() => inspectModule('apps/kpk/src/new.js', code), /Platform ownership/)
})
test('SQLite sync, publication and management cannot lose transaction boundaries', () => {
  const file = 'services/event-server/events.mjs'
  const good = readFileSync(file, 'utf8')
  inspectModule(file, good)
  for (const [from, to, reason] of [
    ['const result = work()', 'const result = undefined', /Transaction lifecycle/],
    ['const result = work()', "db.exec('COMMIT');const result=work()", /Transaction lifecycle/],
    ['save(event, e)', 'queueMicrotask(()=>save(event,e))', /Unprotected save/],
    ['ROLLBACK', 'COMMIT', /Transaction lifecycle/],
    ['transaction(() =>', 'transaction(async () =>', /Synchronous transaction/],
    ['transaction(() => manage', 'outside(() => manage', /Unprotected manage/],
    ['return transaction(() =>', 'return outside(() =>', /Unprotected save|Missing transaction/]
  ]) {
    assert.ok(good.includes(from))
    assert.throws(() => inspectModule(file, good.replace(from, to)), reason)
  }
})
