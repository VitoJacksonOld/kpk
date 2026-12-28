import { createServer } from 'node:http'
import { once } from 'node:events'
import { resolve, sep, extname } from 'node:path'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

export async function offline(browser, root) {
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.webmanifest': 'application/manifest+json',
    '.woff2': 'font/woff2',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp'
  }
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost')
      const file = resolve(
        root,
        '.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname))
      )
      if (!file.startsWith(root + sep)) throw Error('path')
      const body = await readFile(file)
      res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' })
      res.end(body)
    } catch {
      res.writeHead(404)
      res.end()
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  const context = await browser.newContext({ viewport: { width: 360, height: 707 } })
  try {
    await context.route('**/*', (route) =>
      route
        .request()
        .url()
        .startsWith(origin + '/')
        ? route.continue()
        : route.abort()
    )
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(origin + '/')
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 })
    await context.setOffline(true)
    const response = await page.reload()
    assert.ok(response.fromServiceWorker())
    await page.locator('#ver').filter({ hasText: /v6/ }).waitFor({ state: 'attached', timeout: 5000 })
    await page.locator('#rgNext').click({ timeout: 5000 })
    await page.locator('#regCs').fill('Fixture', { timeout: 5000 })
    assert.equal(await page.locator('#regCs').inputValue(), 'Fixture')
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
    server.close()
  }
}
