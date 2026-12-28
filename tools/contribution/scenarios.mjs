import { copyInputs, python } from './inputs.mjs'
import { generateKeyPairSync } from 'node:crypto'
import { readFileSync, writeFileSync, mkdtempSync, rmSync, mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const dir = mkdtempSync(join(tmpdir(), 'kpk-synthetic-'))
const cwd = join(dir, 'game')
try {
  const tests = 'apps/kpk/tests'
  const names = readdirSync(tests)
    .filter((f) => f.endsWith('.py') && !['start.py', 'run.py'].includes(f))
    .map((f) => f.slice(0, -3))
  const selected = process.argv.slice(2)
  assert.ok(names.length && selected.every((n) => names.includes(n)), 'Unknown or empty KPK test selection')
  assert.deepEqual(readdirSync(tests + '/expected').sort(), names.map((n) => n + '.txt').sort())
  const key = join(dir, 'fixture.json')
  const pair = generateKeyPairSync('ec', { namedCurve: 'P-256' })
  writeFileSync(key, JSON.stringify(pair.privateKey.export({ format: 'jwk' })), { mode: 0o600 })
  copyInputs(cwd)
  const src = join(cwd, 'src/js/link/signed-commands.js')
  const original = readFileSync(src, 'utf8')
  const replaced = original.replace(
    /const ORG_PUB = \{[^}]+\};/,
    'const ORG_PUB = ' + JSON.stringify(pair.publicKey.export({ format: 'jwk' })) + ';'
  )
  assert.notEqual(original, replaced)
  writeFileSync(src, replaced)
  execFileSync(process.execPath, ['tools/build.mjs'], { cwd, stdio: 'inherit' })
  const output = join(dir, 'screens')
  mkdirSync(output)
  for (const name of [...names, 'start']) {
    const file = join(cwd, 'tests', name + '.py')
    const launch =
      'p.chromium.launch(executable_path=' +
      JSON.stringify(chromium.executablePath()) +
      ',args=["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1","--no-proxy-server"])'
    writeFileSync(
      file,
      readFileSync(file, 'utf8')
        .replaceAll('p.chromium.launch()', launch)
        .replaceAll('/tmp/kpk-tests', output)
    )
  }
  console.log('Running synthetic scenarios:', selected.length ? selected : names)
  const env = { ...process.env, KPK_ORG_KEY: key, KPK_TEST_OUT: output, PYTHONUNBUFFERED: '1' }
  delete env.KPK_OLD
  execFileSync(python, ['tests/run.py', ...selected], { cwd, env, stdio: 'inherit' })
} finally {
  rmSync(dir, { recursive: true, force: true })
}
