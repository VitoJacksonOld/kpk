import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'
import { openArchive } from './archive.mjs'
import { copySnapshot } from './copy.mjs'
import { archiveDestination } from './destination.mjs'

async function rehearse(raw, key, run) {
  const source = openArchive(raw, key, run)
  // No Wrangler configuration, remote bindings or HTTP routes to the bucket.
  const runtime = new Miniflare(
    convertV4MiniflareOptions({
      r2Persist: false,
      script: 'addEventListener("fetch", e => e.respondWith(new Response(null, {status:404})))',
      compatibilityDate: '2026-01-01',
      r2Buckets: ['REHEARSAL']
    })
  )
  try {
    const bucket = await runtime.getR2Bucket('REHEARSAL')
    assert.equal((await bucket.list()).objects.length, 0)
    const restored = await copySnapshot(source, archiveDestination(bucket, 'restore'))
    const verified = await copySnapshot(source, archiveDestination(bucket, 'verify'))
    assert.deepEqual(verified, restored)
    return { ...verified, archiveSha256: createHash('sha256').update(raw).digest('hex') }
  } finally {
    await runtime.dispose()
  }
}

const [archive, keyFile, ...extra] = process.argv.slice(2)
if (!keyFile || extra.length) {
  console.error('Usage: node migration/rehearse.mjs SNAPSHOT KEY_FILE')
  process.exitCode = 1
} else {
  try {
    const result = await rehearse(readFileSync(archive), readFileSync(keyFile), process.env.MARS_HANDOFF_RUN)
    console.log(JSON.stringify(result))
  } catch {
    // Underlying errors can contain private object names and assertion values.
    console.error(
      'Local rehearsal failed. Check the input files, handoff run and local runtime. Do not transfer.'
    )
    process.exitCode = 1
  }
}
