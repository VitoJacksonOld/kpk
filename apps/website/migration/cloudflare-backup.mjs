// Offline only. No HTTP endpoint and no writes to either R2 binding.
import { createHash, createPublicKey } from 'node:crypto'
import { createWriteStream, readFileSync } from 'node:fs'
import { isAbsolute } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { getPlatformProxy } from 'wrangler'
import { exportSnapshot } from './export.mjs'

export async function backup(bucket, pem, path) {
  if (!isAbsolute(path) || !pem.trim().startsWith('-----BEGIN PUBLIC KEY-----'))
    throw Error('Expected a public SPKI key and absolute output path')
  const key = createPublicKey(pem).toCryptoKey({ name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['wrapKey'])
  const hash = createHash('sha256')
  async function* encrypted() {
    for await (const chunk of exportSnapshot(bucket, key)) {
      hash.update(chunk)
      yield chunk
    }
  }
  await pipeline(encrypted(), createWriteStream(path, { flags: 'wx', mode: 0o600 }))
  return hash.digest('hex')
}

if (import.meta.main) {
  const [pem, path, ...extra] = process.argv.slice(2)
  if (!path || extra.length) throw Error('Expected public.pem /private/new.bin')
  const configPath = fileURLToPath(new URL('./remote.jsonc', import.meta.url))
  const config = JSON.parse(readFileSync(configPath, 'utf8'))
  const bindings = config.r2_buckets.filter((row) => row.binding === 'CANDIDATE')
  if (
    config.account_id !== '7bbfef3b7d4c76808c67d3566e725efc' ||
    process.env.CLOUDFLARE_ACCOUNT_ID !== config.account_id ||
    bindings.length !== 1 ||
    bindings[0].bucket_name !== 'mars-web-crm' ||
    bindings[0].remote !== true
  )
    throw Error('Unexpected source account or binding')
  const session = await getPlatformProxy({ configPath, persist: false, remoteBindings: true })
  try {
    console.log(
      'Encrypted snapshot SHA-256',
      await backup(session.env.CANDIDATE, readFileSync(pem, 'utf8'), path)
    )
  } finally {
    await session.dispose()
  }
}
