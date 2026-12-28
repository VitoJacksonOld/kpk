import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { ownsSource, verify } from './compiler.mjs'

test('compiler policy catches pin drift and uncovered sources', () => {
  const check = (pin, files = ['a.ts']) => verify(pin, ['7.0.2'], files, new Set([resolve('a.ts')]))
  check('7.0.2')
  assert.throws(() => check('^7.0.2'), /pin mismatch/)
  assert.throws(() => check('7.0.3'), /pin mismatch/)
  assert.throws(() => check('7.0.2', []), /No TypeScript/)
  assert.throws(() => check('7.0.2', ['a.ts', 'b.ts']), /Unchecked TypeScript files: b.ts/)
})

test('the workspace compiler covers relocated sources and excludes the separate website', () => {
  for (const file of [
    'apps/kpk/src.tsx',
    'apps/kpk/ui/Field.tsx',
    'packages/contracts/package.ts',
    'packages/game-domain/operations.ts',
    'services/event-server/example.ts'
  ]) {
    assert.ok(ownsSource(file), file)
    assert.throws(() => verify('7.0.2', ['7.0.2'], [file], new Set()), /Unchecked TypeScript files/)
  }
  assert.equal(ownsSource('apps/website/worker.ts'), false)
  assert.equal(ownsSource('apps/kpk/index.html'), false)
})
