import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { parseSync } from 'vite'
import { delimiter, resolve, isAbsolute } from 'node:path'
import { pathToFileURL } from 'node:url'

export function inventory(paths) {
  const files = []
  for (const file of paths) {
    if (/(^|\/)(\.oxlintrc\.json|oxlint\.config\.[cm]?[jt]s|\.eslintignore)$/.test(file))
      throw Error('Unexpected lint configuration ' + file)
    if (!/\.[cm]?[jt]sx?$/.test(file) || file === 'apps/website/writer.bundle.js') continue
    files.push(file)
  }
  if (!files.length) throw Error('Empty lint inventory')
  return files
}

export function directives(file, source) {
  if (!/(?:oxlint|eslint)-|@ts-/.test(source)) return
  for (const comment of parseSync(file, source).comments) {
    if (/(?:oxlint|eslint)-(?:disable|enable)|@ts-(?:ignore|nocheck|expect-error)/.test(comment.value))
      throw Error('Suppression directive in ' + file)
  }
}

export function lint(files, audit = false) {
  return runOxlint(files, audit ? 'oxlint.advisory.json' : 'oxlint.json', audit)
}
export function lintBundles(directory) {
  return runOxlint(
    ['app.js', 'preview/app.js'].map((file) => resolve(directory, file)),
    'oxlint.kpk.json',
    false
  )
}
function runOxlint(files, config, audit) {
  if (!files.length) throw Error('Empty lint inventory')
  for (const file of files) directives(file, readFileSync(file, 'utf8'))
  const args = [
    'node_modules/oxlint/bin/oxlint',
    '--format',
    'json',
    '--config',
    config,
    '--type-aware',
    '--disable-nested-config',
    '--no-ignore',
    '--report-unused-disable-directives'
  ]
  if (!audit) args.push('--max-warnings', '0')
  const result = spawnSync(
    process.execPath,
    [...args, '--', ...files.map((f) => (isAbsolute(f) ? f : './' + f))],
    {
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
      env: { ...process.env, PATH: resolve('node_modules/.bin') + delimiter + process.env.PATH }
    }
  )
  if (result.error) throw result.error
  if (result.status !== 0) throw Error(result.stdout + result.stderr)
  const report = JSON.parse(result.stdout)
  if (report.number_of_files !== files.length || !report.number_of_rules)
    throw Error('Incomplete Oxlint coverage')
  return report.diagnostics
}

export function counts(diagnostics) {
  const totals = {}
  for (const { filename, code } of diagnostics) {
    if (!filename.startsWith('apps/kpk/') && !/^(typescript|react-hooks)\(/.test(code)) continue
    const key = filename + ' ' + code
    totals[key] = (totals[key] ?? 0) + 1
  }
  return Object.fromEntries(Object.entries(totals).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
}

export function limit(current, ceiling) {
  for (const [key, count] of Object.entries(current))
    if (count > (ceiling[key] ?? 0)) throw Error('New lint debt ' + key + ' ' + count)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const json = (path) => JSON.parse(readFileSync(path, 'utf8'))
  const pins = json('package.json').devDependencies
  for (const name of ['oxlint', 'oxlint-tsgolint']) {
    if (pins[name] !== json('node_modules/' + name + '/package.json').version)
      throw Error('Expected exact ' + name + ' pin')
  }
  if (pins['oxlint-tsgolint'].slice(0, -3) !== pins.typescript) throw Error('Mismatched TypeScript engine')
  const files = inventory(
    execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { encoding: 'utf8' })
      .split('\0')
      .filter((f) => existsSync(f))
  )
  const audit = process.argv.includes('--audit')
  if (!audit) lint(files)
  const findings = lint(files, true)
  if (process.argv.includes('--record'))
    writeFileSync(
      '.local/lint-summary.json',
      JSON.stringify({
        files: files.length,
        findings: findings.length,
        byRule: findings.reduce((a, d) => {
          a[d.code] = (a[d.code] ?? 0) + 1
          return a
        }, {})
      })
    )
  if (audit) {
    for (const d of findings) console.log(d.filename, d.labels[0]?.span.line, d.code, d.message)
  } else limit(counts(findings), json('tools/contribution/lint-ceiling.json'))
  console.log(files.length, 'files', findings.length, 'audit findings')
}
