import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync, mkdirSync, rmSync } from 'node:fs'
import { inventory, directives, lint, counts, limit, lintBundles } from './lint.mjs'

test('inventory covers new code and rejects local overrides', () => {
  assert.deepEqual(inventory(['apps/kpk/src/a.tsx', 'other/new.cjs', 'apps/website/writer.bundle.js']), [
    'apps/kpk/src/a.tsx',
    'other/new.cjs'
  ])
  assert.throws(() => inventory(['README.md']), /Empty lint/)
  assert.throws(() => inventory(['apps/kpk/src/.oxlintrc.json']), /Unexpected lint configuration/)
  assert.throws(() => directives('bad.ts', '// @ts-ignore\nx()'), /Suppression/)
  assert.throws(() => directives('bad.js', '/* oxlint-disable */'), /Suppression/)
  directives('valid.ts', 'const message = "// eslint-disable"')
})

test('invalid JS and TS fail for the intended rule', () => {
  const dir = mkdtempSync('lint-fixtures-')
  try {
    for (const [name, source, reason] of [
      ['demo.tsx', 'export const Broken = <img src="x" />', /alt-text/],
      ['demo.tsx', 'export const Broken = <button aria-ghost="x" />', /aria-props/],
      ['demo.tsx', 'export const Broken = <div onClick={()=>1} />', /click-events-have-key-events/],
      ['demo.js', 'debugger;', /no-debugger/],
      ['demo.ts', 'export const value: any = 1', /no-explicit-any/],
      ['demo.tsx', 'export const Broken = () => { if (true) return; return 1; debugger; }', /no-debugger/]
    ]) {
      const file = dir + '/' + name
      writeFileSync(file, source)
      try {
        assert.throws(() => lint([file]), reason)
      } finally {
        unlinkSync(file)
      }
    }
  } finally {
    rmdirSync(dir)
  }
})

test('per-file limits reject growth including new files', () => {
  const entry = { filename: 'packages/game-domain/a.ts', code: 'typescript(no-floating-promises)' }
  const cap = counts([entry])
  limit(counts([entry]), cap)
  assert.throws(() => limit(counts([entry, entry]), cap), /New lint debt/)
  assert.throws(() => limit(counts([{ ...entry, filename: 'other.ts' }]), cap), /New lint debt/)
})

test('type information is active in the audit', () => {
  const dir = mkdtempSync('packages/game-domain/lint-fixture-')
  const path = dir + '/demo.ts'
  try {
    writeFileSync(path, 'export function demo() { Promise.resolve(1) }')
    assert.throws(() => lint([path]), /no-floating-promises/)
    assert.ok(lint([path], true).some((d) => d.code === 'typescript(no-floating-promises)'))
  } finally {
    unlinkSync(path)
    rmdirSync(dir)
  }
})

test('KPK complexity is capped by file and rule', () => {
  const entry = { filename: 'apps/kpk/src/example.js', code: 'eslint(complexity)' }
  assert.throws(() => limit(counts([entry]), {}), /New lint debt/)
})

test('Oxlint checks both generated scripts with browser and QR globals', (t) => {
  const dir = mkdtempSync('bundle-fixtures-')
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(dir + '/preview')
  const good = 'window.result = jsQR(document.title, qrcode());'
  const files = [dir + '/app.js', dir + '/preview/app.js']
  for (const file of files) writeFileSync(file, good)
  assert.deepEqual(lintBundles(dir), [])
  for (const file of files) {
    for (const [source, reason] of [
      ['var unused = 1;', /no-unused-vars/],
      ['missingName();', /no-undef/],
      ['function f(){return;window.x=1} f();', /no-unreachable/],
      ['window.x={a:1,a:2}', /no-dupe-keys/],
      ['var x; var x; window.x=x;', /no-redeclare/],
      ['const x=1; x=2; window.x=x;', /no-const-assign/]
    ]) {
      writeFileSync(file, source)
      assert.throws(() => lintBundles(dir), reason)
    }
    writeFileSync(file, good)
  }
})
