import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const source = 'd1b50c0914d1da98ed53e54cf9d7716385741f7a'
const tree = 'b64b706482e942566d33ef12a0a9f09114a46742'

function git(cwd, ...args) {
  return execFileSync('git', ['--no-replace-objects', ...args], { cwd, maxBuffer: 64 * 1024 * 1024 })
}
function extract(repo, ref, cwd) {
  mkdirSync(cwd)
  execFileSync('tar', ['xf', '-', '-C', cwd], { input: git(repo, 'archive', '--format=tar', ref) })
}
function assets(root) {
  const dir = join(root, 'dist/client')
  return new Map(
    readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile())
      .map((f) => {
        const file = join(f.parentPath, f.name)
        return [file.slice(dir.length + 1), readFileSync(file)]
      })
  )
}
export function compareAssets(reference, current) {
  assert.ok(reference.size, 'Empty Sites build')
  const changed = []
  for (const [path, contents] of reference) {
    assert.ok(current.has(path), 'Missing public asset ' + path)
    if (contents.equals(current.get(path))) continue
    assert.match(path, /\.(?:js|css|html)$/, 'Changed static file ' + path)
    changed.push(path)
  }
  return {
    total: reference.size,
    changed: changed.sort(),
    added: [...current.keys()].filter((path) => !reference.has(path))
  }
}
function checkData(a, b) {
  for (const file of [
    'migration-v2.json',
    ...Array.from({ length: 5 }, (_, i) => 'reading-v' + (i + 1) + '.json')
  ]) {
    const json = (root) => JSON.parse(readFileSync(join(root, file), 'utf8'))
    assert.deepEqual(json(a), json(b), file)
  }
}
function run(root, file) {
  return execFileSync(process.execPath, [file], { cwd: root, encoding: 'utf8', timeout: 60000 })
}
export function extractSites(repo, dir) {
  assert.ok(repo, 'Supply a local Sites Git checkout containing v53')
  assert.equal(
    git(repo, 'rev-parse', '--verify', source + '^{tree}')
      .toString()
      .trim(),
    tree
  )
  extract(repo, source, dir)
}
function compare(repo) {
  const head = git('.', 'rev-parse', 'HEAD').toString().trim()
  const temp = mkdtempSync(join(tmpdir(), 'sites-comparison-'))
  try {
    const a = join(temp, 'sites'),
      b = join(temp, 'kpk')
    extractSites(repo, a)
    extract('.', head + ':apps/website', b)
    checkData(a, b)
    for (const dir of [a, b]) run(dir, 'build.mjs')
    console.log('Sites v53 compared with KPK', head, compareAssets(assets(a), assets(b)))
    for (const [test, origin] of [
      ['Sites', a],
      ['KPK', b]
    ]) {
      for (const [build, dir] of [
        ['Sites', a],
        ['KPK', b]
      ]) {
        writeFileSync(join(dir, 'compare-test.mjs'), readFileSync(join(origin, 'test.mjs')))
        const result = run(dir, 'compare-test.mjs')
        for (const label of [
          'Private authorship,',
          'Access, isolation,',
          'Audio upload,',
          'Formatted drafts,',
          'Migration, preservation,',
          'Analytics access,'
        ]) {
          assert.ok(
            result.split(/\r?\n/).some((line) => line.startsWith(label) && line.endsWith(' passed')),
            'Missing result for ' + label
          )
        }
        console.log(test, 'test suite passed on', build)
      }
    }
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) compare(process.argv[2])
