const owners = JSON.parse(readFileSync('tools/contribution/platform.json', 'utf8'))
import { parseSync } from 'vite'
import { readFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { inventory } from './lint.mjs'
import assert from 'node:assert/strict'
const name = (node) => node?.name ?? (node?.computed ? node.property?.value : node?.property?.name)
const fn = (node) =>
  ['ArrowFunctionExpression', 'FunctionDeclaration', 'FunctionExpression'].includes(node.type)
function checkTransaction(node) {
  const [begin, attempt] = node.body.body
  const exec = (s, sql) =>
    name(s?.expression?.callee) === 'exec' &&
    s.expression.callee.object?.name === 'db' &&
    s.expression.arguments[0]?.value === sql
  function commitsWork() {
    const [result, commit, done] = attempt?.block?.body ?? []
    const binding = result?.declarations?.[0]
    return (
      binding?.init?.type === 'CallExpression' &&
      binding.init.callee.name === node.params[0]?.name &&
      exec(commit, 'COMMIT') &&
      done?.type === 'ReturnStatement' &&
      done.argument?.name === binding.id.name
    )
  }
  function rollsBack() {
    const [rollback, rethrow] = attempt?.handler?.body?.body ?? []
    return (
      exec(rollback, 'ROLLBACK') &&
      rethrow?.type === 'ThrowStatement' &&
      rethrow.argument?.name === attempt.handler.param?.name
    )
  }

  assert.ok(
    !node.async &&
      exec(begin, 'BEGIN IMMEDIATE') &&
      attempt?.type === 'TryStatement' &&
      commitsWork() &&
      rollsBack(),
    'Transaction lifecycle'
  )
}
export function inspectModule(file, source) {
  const { program, errors } = parseSync(file, source)
  assert.deepEqual(errors, [], file)
  const client = file.startsWith('apps/kpk/src/') || file.startsWith('packages/')
  const server = file === 'services/event-server/events.mjs'
  const sql = [],
    operations = {}
  let maxFunction = 0,
    transactions = 0
  function checkPlatform(node) {
    if (server && node.type === 'FunctionDeclaration' && node.id?.name === 'transaction')
      checkTransaction(node)
    if (!client) return
    const op =
      node.type === 'MemberExpression' && name(node) === 'onLine'
        ? 'onLine'
        : ['CallExpression', 'NewExpression'].includes(node.type)
          ? name(node.callee)
          : null
    if (
      [
        'fetch',
        'sendBeacon',
        'XMLHttpRequest',
        'WebSocket',
        'EventSource',
        'onLine',
        'setInterval',
        'clearInterval',
        'createObjectURL',
        'revokeObjectURL',
        'setItem',
        'removeItem',
        'clear'
      ].includes(op)
    )
      operations[op] = (operations[op] ?? 0) + 1
  }
  function checkServerCall(op, arg, parents) {
    const enclosing = parents.findLast(fn)
    const owner = enclosing?.id?.name
    const protectedWrite = parents.some(
      (p) => p.type === 'CallExpression' && name(p.callee) === 'transaction' && p.arguments[0] === enclosing
    )
    if (op === 'transaction') {
      assert.ok(fn(arg) && !arg.async, 'Synchronous transaction required')
      transactions++
    }
    if (op === 'exec' && /^(BEGIN|COMMIT|ROLLBACK)/i.test(arg?.value)) {
      assert.equal(owner, 'transaction', 'Transaction owner')
      sql.push(arg.value)
    }
    if (op === 'save')
      assert.ok(protectedWrite || (owner === 'manage' && !enclosing.async), 'Unprotected save')
    if (op === 'manage') assert.ok(protectedWrite, 'Unprotected manage')
    if (op === 'run') assert.equal(owner, 'save', 'Database write owner')
  }
  function walk(node, parents = []) {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) {
      for (const v of node) walk(v, parents)
      return
    }
    if (fn(node)) maxFunction = Math.max(maxFunction, source.slice(node.start, node.end).split('\n').length)

    checkPlatform(node)
    if (node.type === 'CallExpression') {
      const op = name(node.callee)
      const arg = node.arguments[0]

      if (server) {
        checkServerCall(op, arg, parents)
      }
    }
    for (const value of Object.values(node))
      if (value && typeof value === 'object') walk(value, [...parents, node])
  }
  walk(program)
  if (client) assert.deepEqual(operations, owners[file] ?? {}, 'Platform ownership ' + file)
  if (server) {
    assert.deepEqual(sql, ['BEGIN IMMEDIATE', 'COMMIT', 'ROLLBACK'], 'Transaction lifecycle')
    assert.ok(transactions >= 4, 'Missing transaction wrapper')
  }
  return {
    file,
    lines: source.split('\n').length,
    maxFunction,
    intervals: operations.setInterval ?? 0,
    urls: operations.createObjectURL ?? 0,
    transactions
  }
}
export function audit() {
  const files = inventory(
    execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { encoding: 'utf8' })
      .split('\0')
      .filter((f) => existsSync(f))
  )
  assert.ok(files.includes('services/event-server/events.mjs'))
  const stats = files.map((file) => inspectModule(file, readFileSync(file, 'utf8')))
  return {
    files: files.length,
    intervals: stats.reduce((s, v) => s + v.intervals, 0),
    urls: stats.reduce((s, v) => s + v.urls, 0),
    transactions: stats.reduce((s, v) => s + v.transactions, 0),
    advisory: stats
      .filter((v) => v.lines > 500 || v.maxFunction > 150)
      .sort((a, b) => b.maxFunction - a.maxFunction)
      .map(({ file, lines, maxFunction }) => ({ file, lines, maxFunction }))
  }
}
