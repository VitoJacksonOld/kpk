import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { owned } from './format.mjs'

test('formatting reads the staged snapshot, preserves unstaged changes and excludes generated files', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'mars-format-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const git = (...args) => execFileSync('git', args, { cwd })
  git('init', '-q')
  const config = join(cwd, '.prettierrc.json')
  copyFileSync('.prettierrc.json', config)
  const example = join(cwd, 'demo.ts')
  writeFileSync(example, 'const a=1;')
  git('add', '.')
  writeFileSync(example, 'const a = 1\n')
  const check = () =>
    execFileSync(process.execPath, [resolve('tools/contribution/format.mjs'), '--staged'], {
      cwd,
      stdio: 'pipe'
    })
  assert.throws(check, /demo.ts/)
  git('add', '.')
  writeFileSync(example, 'const a=2;')
  check()
  assert.equal(readFileSync(example, 'utf8'), 'const a=2;')
  for (const path of [
    'apps/website/writer.bundle.js',
    'package-lock.json',
    'apps/website/package-lock.json',
    'public/field/test.js'
  ])
    assert.equal(owned(path), false)
  for (const path of [
    'apps/website/worker.mjs',
    'docs/guide.md',
    'ui/a.tsx',
    'pilot.css',
    'contracts/test.json'
  ])
    assert.equal(owned(path), true)
})
