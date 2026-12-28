import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseSync } from 'vite'
import { readFileSync } from 'node:fs'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync, execFileSync } from 'node:child_process'
function inventory(file, source) {
  if (!/^(tests\/|tools\/contribution\/)?[^/]+$/.test(file))
    throw Error('Nested suite outside runner ' + file)
  const { program, errors } = parseSync(file, source)
  assert.deepEqual(errors, [], file)
  const tests = new Set(),
    namespaces = new Set()
  for (const node of program.body)
    if (node.type === 'ImportDeclaration' && node.source.value === 'node:test') {
      for (const spec of node.specifiers) {
        if (spec.type === 'ImportNamespaceSpecifier') namespaces.add(spec.local.name)
        else if (spec.type === 'ImportDefaultSpecifier' || ['test', 'it'].includes(spec.imported.name))
          tests.add(spec.local.name)
      }
    }
  const key = (n) => (n?.computed ? n.property?.value : n?.property?.name)
  const isTest = (n) =>
    tests.has(n?.name) || (namespaces.has(n?.object?.name) && ['test', 'it'].includes(key(n)))
  let total = 0
  function walk(n) {
    if (!n || typeof n !== 'object') return
    if (n.type === 'CallExpression') {
      const fn = n.callee
      if (['skip', 'only', 'todo', 'runOnly'].includes(key(fn))) throw Error('Disabled test ' + file)
      if (isTest(fn)) {
        const callback = n.arguments.at(-1)
        if (
          ![
            'FunctionExpression',
            'ArrowFunctionExpression',
            'Identifier',
            'MemberExpression',
            'CallExpression'
          ].includes(callback?.type)
        )
          throw Error('Empty suite ' + file)
        const options = n.arguments.find((a) => a.type === 'ObjectExpression')
        for (const prop of options?.properties ?? []) {
          const name = prop.key?.name ?? prop.key?.value
          if (['only', 'skip', 'todo'].includes(name) && prop.value?.value !== false)
            throw Error('Disabled test ' + file)
        }
        total++
      }
    }
    for (const child of Object.values(n)) walk(child)
  }
  walk(program)
  assert.ok(total, 'Empty suite ' + file)
  return total
}
test('owned Node test suites are populated and unfocused', () => {
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter((f) => /^(?:tests\/.*\.mjs|tools\/contribution\/.*\.test\.mjs)$/.test(f))
  assert.ok(files.includes('tests/server.test.mjs') && files.includes('tests/architecture.test.mjs'))
  console.log(
    'Node test inventory',
    files.length,
    'files',
    files.reduce((n, file) => n + inventory(file, readFileSync(file, 'utf8')), 0),
    'call sites'
  )
})
test('empty, focused and skipped controls fail for the intended reason', () => {
  const check = (s) => inventory('probe.mjs', "import {test as run} from 'node:test';" + s)
  assert.equal(check("run('ok',()=>{})"), 1)
  assert.throws(() => check("run('empty')"), /Empty suite/)
  assert.throws(() => check(''), /Empty suite/)
  for (const s of [
    "run.only('one',()=>{})",
    "run('x',{skip:true},()=>{})",
    "run['todo']('later')",
    "run('x',t=>t.skip())"
  ])
    assert.throws(() => check(s), /Disabled test/)
})

test('runtime reporter rejects skipped and unreachable tests', (t) => {
  assert.throws(() => inventory('tests/deep/probe.test.mjs', ''), /Nested suite/)
  const dir = mkdtempSync(join(tmpdir(), 'mars-tests-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'probe.mjs')
  for (const [code, reason] of [
    ["test('valid',()=>{})", null],
    ["if(false)test('missing',()=>{})", 'Empty suite'],
    ["const opts={skip:true};test('skipped',opts,()=>{})", 'Disabled test']
  ]) {
    writeFileSync(file, "import test from 'node:test';" + code)
    const r = spawnSync(
      process.execPath,
      [
        '--test',
        ...'--test-reporter=spec --test-reporter-destination=stdout --test-reporter=./tools/contribution/execution.mjs --test-reporter-destination=stderr'.split(
          ' '
        ),
        file
      ],
      { encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: undefined } }
    )
    if (!reason) assert.equal(r.status, 0, r.stderr)
    else {
      assert.equal(r.status, 1, r.stderr)
      assert.ok(r.stderr.includes(reason), r.stderr)
    }
  }
})
