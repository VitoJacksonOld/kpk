import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { packagePages } from './pages.mjs'

test('Pages artifact keeps KPK URLs and excludes workspace files', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'pages-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const out = join(dir, 'site')
  packagePages(out)
  const paths = readdirSync(out, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) =>
      join(e.parentPath, e.name)
        .slice(out.length + 1)
        .replaceAll('\\', '/')
    )
  for (const file of [
    'index.html',
    'app.css',
    'app.js',
    'sw.js',
    'manifest.webmanifest',
    'flash/index.html',
    'flash/fw/sensor.json',
    'flash/fw/sensor_app.bin',
    'pack/manifest.json',
    'lib/qr.js'
  ])
    assert.ok(paths.includes(file), file)
  for (const file of paths) {
    assert.match(
      file,
      /^(?:(?:index\.html|app\.css|app\.js|sw\.js|manifest\.webmanifest|lib\/qr\.js|flash\/index\.html)|flash\/fw\/[\w-]+\.(?:bin|json)|pack\/manifest\.json|fonts\/[\w-]+-LICENSE\.txt|(?:fonts|img|media|icons|pack)\/[\w./-]+\.(?:woff2|webp|png|mp3|ogg|jpg|mp4))$/
    )
    assert.ok(readFileSync(join(out, file)).equals(readFileSync(join('apps/kpk', file))), file)
  }
})
