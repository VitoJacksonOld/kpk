import test from 'node:test'
import assert from 'node:assert/strict'
import { parseSync } from 'vite'
import { posix } from 'node:path'
import { readFileSync } from 'node:fs'
import { git } from '../tools/contribution/policy.mjs'
const source = (file) => /^(apps|services|packages)\//.test(file) && /\.[cm]?[jt]sx?$/.test(file)
test('all supported client and contract extensions enter the scan', () => {
  for (const ext of ['js', 'mjs', 'cjs', 'jsx', 'ts', 'cts', 'mts', 'tsx'])
    assert.ok(source('apps/kpk/src/demo.' + ext), ext)
})
const owner = (file) =>
  file.startsWith('apps/') ? file.split('/').slice(0, 2).join('/') : file.split('/')[0]
function edge(file, spec) {
  if (!spec.startsWith('.')) return
  const dep = posix.join(posix.dirname(file), spec)
  assert.ok(
    owner(file) === owner(dep) || (owner(file) === 'services' && owner(dep) === 'packages'),
    file + ' crosses boundary ' + dep
  )
  return dep
}
function validate(graph) {
  const active = new Set(),
    done = new Set()
  function visit(file) {
    if (done.has(file)) return
    assert.ok(!active.has(file), 'Import cycle ' + [...active, file].join(' -> '))
    active.add(file)
    for (const dep of graph.get(file) ?? []) visit(dep)
    active.delete(file)
    done.add(file)
  }
  for (const file of graph.keys()) visit(file)
}
test('cycles fail', () =>
  assert.throws(
    () =>
      validate(
        new Map([
          ['a', ['b']],
          ['b', ['a']]
        ])
      ),
    /Import cycle/
  ))

test('client and server boundaries reject imports in both directions', () => {
  for (const pair of [
    ['apps/kpk/a.js', '../website/b.js'],
    ['apps/website/a.js', '../kpk/b.js'],
    ['services/event-server/a.js', '../../apps/kpk/app.js']
  ])
    assert.throws(() => edge(...pair), /crosses boundary/)
})
test('only KPK ships alongside website and event service', () => {
  const paths = git('ls-files', '-co', '--exclude-standard', '-z').split('\0').filter(Boolean)
  const apps = new Set(paths.filter((f) => f.startsWith('apps/')).map(owner))
  assert.deepEqual([...apps].sort(), ['apps/kpk', 'apps/website'])
  const files = paths.filter(source)
  for (const name of ['apps/kpk', 'apps/website', 'packages', 'services'])
    assert.ok(
      files.some((f) => owner(f) === name),
      name
    )
  const graph = new Map(files.map((f) => [f, []]))
  for (const file of files) {
    const { program, errors } = parseSync(file, readFileSync(file, 'utf8'))
    assert.deepEqual(errors, [], file)
    function walk(n) {
      if (!n || typeof n !== 'object') return
      if (n.type === 'CallExpression' && n.callee.name === 'require')
        n = { type: 'ImportExpression', source: n.arguments[0] }
      if (
        n.type === 'ImportExpression' &&
        file === 'apps/website/test.mjs' &&
        n.source.left?.value === './dist/server/index.js?build=' &&
        n.source.operator === '+'
      )
        return
      if (n.type === 'ImportExpression') assert.equal(typeof n.source.value, 'string', file)
      if (owner(file) === 'packages') checkBrowser(n, file)
      if (typeof n.source?.value === 'string') {
        const dep = edge(file, n.source.value)
        if (dep) {
          assert.ok(
            paths.includes(dep) || dep === 'apps/website/dist/server/index.js',
            'Missing import ' + dep
          )
          if (n.type !== 'TSImportType' && n.importKind !== 'type' && n.exportKind !== 'type')
            graph.get(file).push(dep)
        }
      }
      for (const value of Object.values(n)) walk(value)
    }
    walk(program)
  }
  validate(graph)
})

function checkBrowser(n, file) {
  const name =
    n.type === 'Identifier'
      ? n.name
      : n.type === 'MemberExpression' && n.computed
        ? n.property.value
        : undefined
  assert.ok(
    !['document', 'window', 'navigator', 'localStorage', 'sessionStorage', 'indexedDB'].includes(name),
    'Browser dependency ' + file
  )
}
test('shared packages reject browser storage including computed names', () => {
  for (const source of ['sessionStorage', "globalThis['localStorage']"]) {
    const { program } = parseSync('fixture.ts', source)
    assert.throws(() => checkBrowser(program.body[0].expression, 'fixture.ts'), /Browser dependency/)
  }
})
