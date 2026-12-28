import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, cpSync, rmSync, chmodSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { impact, prohibited } from './policy.mjs'
for (const [file, jobs] of [
  ['apps/kpk/src/js/core/state.js', ['kpk']],
  ['apps/website/test.mjs', ['worker']],
  ['docs/guide.md', []],
  ['apps/website/public/assets/free-1.webp', ['worker']],
  ...['free', 'ghost', 'chemist', 'bandit'].map((team) => [
    'apps/website/public/assets/' + team + '-2.webp',
    ['worker']
  ]),
  ...[
    'packages/contracts/example.ts',
    'packages/game-domain/items.ts',
    'unexpected/new',
    'package-lock.json',
    '.github/workflows/verify.yml',
    'services/event-server/events.mjs'
  ].map((f) => [f, ['kpk', 'worker']])
])
  test(file, () => assert.deepEqual(impact([file]).jobs, ['guard', ...jobs]))
test('rename includes old application and new one', () => {
  assert.deepEqual(impact(['apps/kpk/src/old', 'apps/website/new']).jobs, ['guard', 'kpk', 'worker'])
  assert.deepEqual(impact(['tests/removed.test.mjs']).review, ['tests/removed.test.mjs'])
})
test('private material and legitimate public key', () => {
  for (const f of [
    'apps/website/.dev.vars',
    'crm-export.json',
    'registrations.tsv',
    'unlock-keys.txt',
    'db.dump',
    'event.mars',
    'x/players.csv',
    'x/data.sqlite',
    'file.jks',
    '.local/export',
    'x/.env.local',
    'unlock-keys.json'
  ])
    assert.ok(prohibited(f, ''), f)
  assert.ok(prohibited('note.txt', '-----BEGIN ' + 'PRIVATE KEY-----'))
  assert.ok(prohibited('x', JSON.stringify({ kty: 'EC', d: 'sample' })))
  assert.equal(prohibited('pack-key.json', JSON.stringify({ kty: 'EC', x: 'fixture', y: 'fixture' })), false)
})
test('real clone, index, hook installation, history and disposable remote', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'mars-hooks-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const cwd = join(root, 'work')
  const env = { ...process.env }
  for (const k of Object.keys(env)) if (k.startsWith('GIT_')) delete env[k]
  const exec = (...args) => execFileSync('git', args, { cwd, env, stdio: 'pipe' })
  execFileSync('git', ['init', '-q', '-b', 'v6', cwd], { env })
  execFileSync('git', ['init', '-q', '--bare', join(root, 'remote')], { env })
  exec('config', 'user.name', 'Fixture')
  exec('config', 'user.email', 'test@example.invalid')
  exec('config', 'commit.gpgsign', 'false')
  exec('remote', 'add', 'origin', join(root, 'remote'))
  for (const f of ['.githooks', '.gitignore', 'tools/contribution', 'package.json'])
    cpSync(f, join(cwd, f), { recursive: true })
  for (const h of ['pre-commit', 'pre-push']) chmodSync(join(cwd, '.githooks', h), 0o755)
  exec('add', '.')
  exec('commit', '-qm', 'base')
  exec('push', 'origin', 'v6')
  exec('config', 'core.hooksPath', '.githooks')
  assert.throws(() => exec('commit', '--allow-empty', '-m', 'mistake'), /feature branch/)
  exec('switch', '-c', 'change')
  const attachment = '.codex-attachments/example.png'
  cpSync('package.json', join(cwd, attachment))
  assert.equal(exec('ls-files', '--others', '--exclude-standard').length, 0)
  exec('add', '-f', attachment)
  assert.throws(() => exec('commit', '-m', 'private attachment'), /blocked/)
  exec('restore', '--staged', attachment)
  const file = join(cwd, 'example')
  writeFileSync(file, '-----BEGIN ' + 'PRIVATE KEY-----')
  exec('add', 'example')
  writeFileSync(file, 'safe')
  assert.throws(() => exec('commit', '-m', 'index'), /blocked/)
  exec('add', 'example')
  exec('commit', '-qm', 'safe')
  assert.throws(() => exec('push', 'origin', 'HEAD:master'), /feature branch/)
  for (const name of ['main', 'v6'])
    assert.throws(() => exec('push', 'origin', 'HEAD:' + name), /feature branch/)
  exec('push', 'origin', 'change')
  exec('tag', '-a', 'safe-tag', '-m', 'fixture')
  exec('push', 'origin', 'refs/tags/safe-tag')
  assert.throws(() => exec('push', '--force', 'origin', 'v6:change'))
  writeFileSync(file, '-----BEGIN ' + 'PRIVATE KEY-----')
  exec('commit', '--no-verify', '-am', 'mistake')
  writeFileSync(file, 'removed')
  exec('commit', '-am', 'cleanup')
  assert.throws(() => exec('push', 'origin', 'change'), /blocked/)
  exec('tag', '-a', 'unsafe-tag', '-m', 'fixture')
  assert.throws(() => exec('push', 'origin', 'refs/tags/unsafe-tag'), /blocked/)
})

test('KPK organizer materials stay private even when explicitly staged', () => {
  for (const path of [
    'org_pass.txt',
    'apps/kpk/org_pass.txt',
    'KEY_KEEP_SECRET.txt',
    'apps/kpk/KEY_KEEP_SECRET.json'
  ])
    assert.equal(prohibited(path, 'fixture'), true)
})
