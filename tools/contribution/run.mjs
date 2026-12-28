import { createHash } from 'node:crypto'
import { statSync, lstatSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { readFileSync, existsSync, mkdirSync, writeFileSync, chmodSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { git, changes, impact, inspect, history, commit, push } from './policy.mjs'

function fingerprint(files) {
  const hash = createHash('sha256')
  for (const f of [...files].sort()) {
    hash.update(JSON.stringify(f))
    if (existsSync(f) && lstatSync(f).isFile()) hash.update(readFileSync(f))
    else hash.update('<removed>')
  }
  return hash.digest('hex')
}
const mode = process.argv[2]
const base = process.env.MARS_BASE || 'origin/v6'
const report = {
  checks: [],
  fixtures: 'KPK demo and synthetic records',
  versions: { node: process.version },
  evidence: {},
  skipped: ['KPK Python scenarios', 'Physical hardware', 'Firmware builds', 'Live services']
}
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
function run(cmd, ...args) {
  const t = Date.now()
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' && cmd === 'npm' })
  report.checks.push({ command: [cmd, ...args].join(' '), ms: Date.now() - t, passed: r.status === 0 })
  if (report.destination) writeFileSync(report.destination, JSON.stringify(report, null, 2))
  if (r.status !== 0) throw r.error || Error('Failed ' + [cmd, ...args].join(' '))
}
const node = (...args) => run(process.execPath, ...args)
const npm = (...args) => run('npm', ...args)
function setup() {
  if (existsSync('.git') && !existsSync('.git/config'))
    throw Error('Use a standalone clone for hook installation. Linked worktrees share configuration.')
  const current = git('config', '--get-regexp', '^(core\\.hookspath|core\\.repositoryformatversion)$')
  if (
    current.split('\n').some((l) => l.startsWith('core.hookspath ') && l !== 'core.hookspath .githooks') ||
    readdirSync('.git/hooks').some((f) => !f.endsWith('.sample'))
  )
    throw Error('Existing hooks detected. Preserve and reconcile them before setup.')
  for (const h of ['pre-push', 'pre-commit']) chmodSync('.githooks/' + h, 0o755)
  git('config', '--local', 'core.hooksPath', '.githooks')
  npm('ci')
  npm('--prefix', 'apps/website', 'ci')
  npm('--prefix', 'apps/kpk', 'ci', '--ignore-scripts')
  node('node_modules/playwright/cli.js', 'install', 'chromium')
  run('bash', 'tools/contribution/python.sh')
}
async function doctor() {
  const version = readFileSync('.node-version', 'utf8').trim()
  const checks = {
    [`Node ${version}`]: process.versions.node === version,
    'Git identity': () => git('var', 'GIT_AUTHOR_IDENT'),
    'Hooks installed': () =>
      git('config', 'core.hooksPath') === '.githooks' &&
      ['pre-push', 'pre-commit'].every(
        (h) =>
          existsSync('.githooks/' + h) &&
          (process.platform === 'win32' || (statSync('.githooks/' + h).mode & 0o111) !== 0)
      ),
    'Root dependencies': existsSync('node_modules/vite'),
    'Worker dependencies': existsSync('apps/website/node_modules/wrangler'),
    'KPK dependencies':
      existsSync('apps/kpk/node_modules/prettier') && existsSync('node_modules/oxlint/bin/oxlint'),
    'Python fixtures': async () =>
      spawnSync((await import('./inputs.mjs')).python, ['-c', 'import PIL, playwright.sync_api']).status ===
      0,
    Chromium: async () => {
      const b = await (await import('playwright')).chromium.launch()
      await b.close()
      return true
    }
  }
  for (const [label, test] of Object.entries(checks)) {
    let ok = false
    try {
      ok = typeof test === 'function' ? await test() : test
    } catch {}
    console.log(ok ? 'OK' : 'MISSING', label)
    if (!ok) process.exitCode = 1
  }
  if (spawnSync('python3', ['--version']).status !== 0) throw Error('Python 3 required for npm run dev')
  if (process.exitCode) console.error('See CONTRIBUTING.md for setup and Git identity.')
}
function verifyWorker() {
  report.versions.wrangler = readJson('apps/website/node_modules/wrangler/package.json').version
  npm('--prefix', 'apps/website', 'run', 'check:js')
  npm('--prefix', 'apps/website', 'run', 'check:worker')
  for (const config of ['www', 'candidate']) {
    node(
      'apps/website/node_modules/wrangler/bin/wrangler.js',
      'deploy',
      '--dry-run',
      '--cwd',
      'apps/website',
      '--config',
      'wrangler.' + config + '.jsonc'
    )
  }
}
async function main() {
  if (mode === 'commit') {
    commit()
    return node('tools/contribution/format.mjs', '--staged')
  }
  if (mode === 'push') return push(readFileSync(0, 'utf8'))
  if (mode === 'doctor' || mode === 'setup') {
    if (mode === 'setup') setup()
    return doctor()
  }
  if (mode === 'report') {
    const last = JSON.parse(readFileSync('.local/verification.json', 'utf8'))
    if (
      last.head !== git('rev-parse', 'HEAD') ||
      last.base !== git('rev-parse', base) ||
      last.source !== fingerprint(changes(base))
    )
      throw Error('Stale verification. Rerun checks.')
    return console.log(JSON.stringify(last, null, 2))
  }
  const files = changes(base)
  const plan = impact(files)
  console.log(JSON.stringify(plan, null, 2))
  if (mode === 'impact') return
  if (!['check', 'all', 'affected', 'safety'].includes(mode)) throw Error('Unknown verification mode')
  Object.assign(report, {
    plan,
    source: fingerprint(files),
    head: git('rev-parse', 'HEAD'),
    base: git('rev-parse', base),
    mode,
    passed: false
  })
  mkdirSync('.local', { recursive: true })
  report.destination = resolve('.local/verification.json')
  const save = () => writeFileSync('.local/verification.json', JSON.stringify(report, null, 2))
  save()
  try {
    history(base + '..HEAD')
    inspect(files)
    if (mode !== 'safety') {
      npm('run', 'check:quality-policy')
      report.ownership = (await import('./ownership.mjs')).audit()
      if (mode !== 'commit') npm('run', 'qa:critical')
      npm('run', 'format:check')
      run('git', 'diff', '--check', '-M', git('merge-base', base, 'HEAD'))
      npm('run', 'kpk:check')
      if (mode === 'all' || (mode === 'affected' && plan.jobs.includes('kpk'))) {
        npm('run', 'qa:visual')
        npm('run', 'qa:scenarios', '--', 'card', 'offline_update', 'rating')
        report.skipped[0] = 'Remaining Python scenarios (run npm run qa:scenarios)'
      } else report.skipped.push('Visual comparison')
      npm('run', 'lint', '--', '--record')
      report.lint = readJson('.local/lint-summary.json')
      npm('run', 'check:types')
      node(
        '--test',
        '--test-reporter=spec',
        '--test-reporter-destination=stdout',
        '--test-reporter=./tools/contribution/execution.mjs',
        '--test-reporter-destination=stderr',
        'tests/*.test.mjs'
      )
      if (mode === 'all' || (mode === 'affected' && plan.jobs.includes('worker'))) verifyWorker()
      else report.skipped.push('Worker integration')
    }
    if (report.source !== fingerprint(changes(base)) || report.head !== git('rev-parse', 'HEAD'))
      throw Error('Source changed during checks')
    if (mode === 'safety') report.skipped.push('All non-safety checks')
    report.passed = true
  } finally {
    save()
  }
}
main().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
