import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compareAssets } from './sites-comparison.mjs'
test('Sites comparison rejects missing pages, changed media and empty builds', () => {
  const base = new Map([
    ['games.html', Buffer.from('page')],
    ['photos/a.webp', Buffer.from('photo')]
  ])
  const other = new Map(base)
  other.set('games.html', Buffer.from('new markup'))
  assert.deepEqual(compareAssets(base, other).changed, ['games.html'])
  other.set('photos/a.webp', Buffer.from('wrong photo'))
  assert.throws(() => compareAssets(base, other), /Changed static file/)
  other.delete('games.html')
  assert.throws(() => compareAssets(base, other), /Missing public asset/)
  assert.throws(() => compareAssets(new Map(), other), /Empty Sites build/)
})
