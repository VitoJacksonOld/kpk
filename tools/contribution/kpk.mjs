import { budget } from './budget.mjs'
import { copyInputs } from './inputs.mjs'
import { offline } from './offline.mjs'
import { chromium } from 'playwright'
import { resolve, sep } from 'node:path'
import { existsSync } from 'node:fs'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

// The upstream builder rewrites outputs and deletes preview. Only run on disposable inputs.
const cwd = mkdtempSync(join(tmpdir(), 'kpk-check-'))
try {
  copyInputs(cwd)
  budget(cwd)
  for (const flags of [[], ['--preview']])
    execFileSync(process.execPath, ['tools/build.mjs', ...flags], { cwd, stdio: 'inherit' })
  for (const file of ['app.js', 'app.css', 'index.html', 'sw.js'])
    assert.ok(
      readFileSync(join(cwd, file)).equals(readFileSync(join('apps/kpk', file))),
      file + ' differs. Run npm run kpk:build'
    )
  assert.match(readFileSync(join(cwd, 'preview/index.html'), 'utf8'), /id="probe"/)
  for (const file of ['app.js', 'preview/app.js']) {
    execFileSync(
      process.execPath,
      ['node_modules/eslint/bin/eslint.js', '--stdin', '--stdin-filename', 'app.js'],
      { cwd: 'apps/kpk', input: readFileSync(join(cwd, file)), stdio: ['pipe', 'inherit', 'inherit'] }
    )
  }
  const browser = await chromium.launch()
  try {
    await offline(browser, cwd)
    const page = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 360, height: 707 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url())
      if (url.origin !== 'http://127.0.0.1:8766') return route.abort()
      const path = resolve(cwd, '.' + decodeURIComponent(url.pathname))
      if (!path.startsWith(cwd + sep) || !existsSync(path)) return route.fulfill({ status: 404, body: '' })
      return route.fulfill({ path })
    })
    await page.goto('http://127.0.0.1:8766/preview/index.html')
    for (const name of ['Привид', 'Вільні']) {
      await page.locator('#probe').getByText(name, { exact: true }).first().click({ timeout: 3000 })
      assert.equal(await page.evaluate(() => window.__kpk.S.faction), name)
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
} finally {
  rmSync(cwd, { recursive: true, force: true })
}
