import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { impact, prohibited } from './policy.mjs'

test('Pipeline uses a locked private package independent of app installs', () => {
  const name = '@zonzujiro/pipeline'
  const read = (file) => readFileSync('.pipeline/' + file, 'utf8')
  const pkg = JSON.parse(read('cli/package.json'))
  const lock = JSON.parse(read('cli/package-lock.json')).packages
  const version = pkg.dependencies[name]
  assert.equal(pkg.private, true)
  assert.match(version, /^\d+\.\d+\.\d+$/)
  assert.equal(lock[''].dependencies[name], version)
  assert.equal(lock['node_modules/' + name].version, version)
  assert.match(lock['node_modules/' + name].integrity, /^sha512-/)
  assert.equal(read('cli/.npmrc').trim(), '@zonzujiro:registry=https://npm.pkg.github.com')
  for (const file of ['package.json', 'apps/website/package.json'])
    assert.ok(!readFileSync(file, 'utf8').includes(name))
  for (const path of [
    '.pipeline/profile.yaml',
    '.pipeline/run',
    '.pipeline/scripts/setup.sh',
    '.pipeline/cli/.npmrc'
  ]) {
    assert.deepEqual(impact([path]).review, [path])
    assert.deepEqual(impact([path]).jobs, ['guard', 'kpk', 'worker'])
    assert.equal(prohibited(path, ''), false)
  }
  for (const dir of ['tasks', 'worktrees', 'state', 'engine', 'runtime', 'node_modules'])
    assert.ok(prohibited('.pipeline/' + dir + '/record.md', ''))
  assert.ok(read('scripts/setup.sh').includes('npm --prefix apps/kpk ci --ignore-scripts --prefer-offline'))
  const cleanup = read('profile.yaml').split('disposable_ignored_folders:')[1].split('scripts:')[0]
  const paths = cleanup
    .split('\n')
    .map((line) => line.trim().replace(/^- /, ''))
    .filter(Boolean)
  assert.deepEqual(paths, [
    'node_modules',
    'apps/website/node_modules',
    'apps/kpk/node_modules',
    'apps/website/dist/client',
    'apps/website/dist/server/index.js',
    '.local/lint-summary.json',
    '.local/typescript/contracts.tsbuildinfo',
    '.local/worker.tsbuildinfo',
    '.local/training-*',
    '.local/verification.json'
  ])
  for (const [key, mode] of [
    ['quick_checks', 'affected'],
    ['full_checks', 'all']
  ])
    assert.ok(read('profile.yaml').includes(key + ': bash .pipeline/scripts/check.sh check:' + mode))
})

if (process.platform === 'linux')
  test('launcher rejects missing and stale installs and forwards arguments to the local CLI', (t) => {
    const cwd = mkdtempSync(join(tmpdir(), 'mars pipeline-'))
    t.after(() => rmSync(cwd, { recursive: true, force: true }))
    const local = join(cwd, '.pipeline/cli/node_modules')
    const pkg = join(local, '@zonzujiro/pipeline')
    mkdirSync(pkg, { recursive: true })
    mkdirSync(join(local, '.bin'))
    for (const file of ['.node-version', '.pipeline/run', '.pipeline/cli/package.json'])
      copyFileSync(file, join(cwd, file))
    execFileSync('git', ['init', '-q'], { cwd })
    const script = (path, body) => {
      writeFileSync(path, '#!/bin/bash\nset -eu\n' + body)
      chmodSync(path, 0o755)
    }
    script(
      join(cwd, 'fnm'),
      '[[ "$1" == exec && "$2" == "--using=$(cat "$(git rev-parse --show-toplevel)/.node-version")" ]]\nshift 2\nexec "$@"'
    )
    const env = { ...process.env, PIPELINE_CLAUDE_FILE: '', PATH: cwd + ':' + process.env.PATH }
    const args = ['send', 'back', '42', 'two words']
    const run = () => spawnSync('./.pipeline/run', args, { cwd, env, encoding: 'utf8' })
    assert.match(run().stderr, /setup first/)
    script(
      join(local, '.bin/pipeline'),
      '[[ "$PIPELINE_CLAUDE_FILE" == "$PWD/.pipeline/claude.json" ]] && printf "%s\\n" "$@"'
    )
    const pin = JSON.parse(readFileSync('.pipeline/cli/package.json', 'utf8')).dependencies[
      '@zonzujiro/pipeline'
    ]
    for (const version of ['0.0.0', pin]) {
      writeFileSync(join(pkg, 'package.json'), JSON.stringify({ version }))
      const result = run()
      if (version === pin) assert.deepEqual(result.stdout.trim().split('\n'), args)
      else assert.match(result.stderr, /setup first/)
    }
    script(join(cwd, 'gh'), 'case "$1" in auth) exit 0 ;; api) echo true ;; *) exit 2 ;; esac')
    script(join(cwd, 'claude'), 'exit 99')
    script(join(cwd, 'npm'), 'exit 98')
    mkdirSync(join(cwd, '.pipeline/state'))
    const blocked = spawnSync('flock', ['.pipeline/state/worker.lock', './.pipeline/run', 'setup'], {
      cwd,
      env,
      encoding: 'utf8'
    })
    assert.equal(blocked.status, 1)
    assert.match(blocked.stderr, /Pipeline is running/)
    script(join(cwd, 'npm'), 'printf "%s %s\\n" "$PWD" "$*" >> "$LOG"')
    const log = join(cwd, 'installs')
    execFileSync('./.pipeline/run', ['setup'], { cwd, env: { ...env, LOG: log } })
    assert.deepEqual(readFileSync(log, 'utf8').trim().split('\n'), [
      join(cwd, '.pipeline/cli') + ' ci --ignore-scripts --no-audit --no-fund',
      cwd + ' run setup'
    ])
    const config = join(cwd, '.pipeline/claude.json')
    assert.deepEqual(JSON.parse(readFileSync(config)), { program: join(cwd, 'claude') })
    const custom = JSON.stringify({ program: join(cwd, 'claude'), model: 'test-model' })
    writeFileSync(config, custom)
    execFileSync('./.pipeline/run', ['setup'], { cwd, env: { ...env, LOG: log } })
    assert.equal(readFileSync(config, 'utf8'), custom)
    for (const file of ['.pipeline/run', '.pipeline/scripts/setup.sh', '.pipeline/scripts/check.sh'])
      execFileSync('bash', ['-n', file])
    assert.equal(spawnSync('bash', ['.pipeline/scripts/check.sh', 'deploy']).status, 2)
  })
