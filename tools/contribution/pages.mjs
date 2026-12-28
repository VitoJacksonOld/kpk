import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { copyInputs } from './inputs.mjs'

export function publicFiles(root) {
  const read = (file) => readFileSync(join(root, file), 'utf8')
  const files = new Set([
    'index.html',
    'app.js',
    'app.css',
    'sw.js',
    'flash/index.html',
    'pack/manifest.json',
    'fonts/oswald-LICENSE.txt',
    'fonts/roboto-condensed-LICENSE.txt'
  ])
  function add(file, allowed) {
    assert.ok(
      allowed.test(file) && !file.split('/').some((part) => !part || part.startsWith('.')),
      'Unexpected Pages path ' + file
    )
    files.add(file)
  }
  const assets = JSON.parse(read('sw.js').match(/const ASSETS = (\{[^}]+\})/)[1])
  for (const f of Object.keys(assets))
    add(
      f,
      /^(?:manifest\.webmanifest|lib\/qr\.js|(?:media|icons|fonts|img)\/[\w./-]+\.(?:mp3|png|webp|woff2))$/
    )
  assert.ok(files.has('manifest.webmanifest') && files.has('lib/qr.js'))
  for (const item of JSON.parse(read('pack/manifest.json')).items) {
    for (const name of [item.file, item.img, item.bg].filter(Boolean))
      add('pack/' + name, /^pack\/[\w./-]+\.(?:mp3|png|webp|jpg|ogg|mp4)$/)
  }
  const boards = [...read('flash/index.html').matchAll(/<option\s+value="([\w-]+)"/g)]
  assert.ok(
    boards.some((m) => m[1] === 'sensor'),
    'Missing sensor installer'
  )
  for (const [, board] of boards) {
    const manifest = 'flash/fw/' + board + '.json'
    files.add(manifest)
    for (const build of JSON.parse(read(manifest)).builds)
      for (const part of build.parts) add('flash/fw/' + part.path, /^flash\/fw\/[\w-]+\.bin$/)
  }
  return files
}
export function packagePages(out) {
  const cwd = mkdtempSync(join(tmpdir(), 'kpk-site-'))
  try {
    copyInputs(cwd)
    execFileSync(process.execPath, ['tools/build.mjs'], { cwd })
    for (const file of ['app.js', 'app.css', 'index.html', 'sw.js'])
      assert.ok(
        readFileSync(join(cwd, file)).equals(readFileSync(join('apps/kpk', file))),
        'Stale KPK output ' + file
      )
    const files = publicFiles(cwd)
    mkdirSync(out)
    for (const file of files) {
      const dest = join(out, file)
      mkdirSync(dirname(dest), { recursive: true })
      copyFileSync(join(cwd, file), dest)
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  mkdirSync('.local', { recursive: true })
  const root = mkdtempSync('.local/pages-')
  const path = join(root, 'site')
  packagePages(path)
  console.log(path)
}
