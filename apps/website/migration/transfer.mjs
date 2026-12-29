import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { archiveDestination } from './destination.mjs'
import { getPlatformProxy } from 'wrangler'
import { copySnapshot } from './copy.mjs'
import { openArchive } from './archive.mjs'

const [mode, target, archive, keyFile, baseFile, ...extra] = process.argv.slice(2)
if (
  !['plan', 'verify', 'restore'].includes(mode) ||
  !['CANDIDATE', 'RECOVERY'].includes(target) ||
  !keyFile ||
  extra.length ||
  (mode === 'verify' && baseFile) ||
  (target === 'RECOVERY' && baseFile)
)
  throw Error('Expected plan|verify|restore CANDIDATE|RECOVERY archive keyfile [common-baseline]')

const configPath = fileURLToPath(new URL('./remote.jsonc', import.meta.url))
const config = JSON.parse(readFileSync(configPath, 'utf8'))
const expected = target === 'CANDIDATE' ? 'mars-web-crm' : 'mars-web-crm-recovery'
const bindings = config.r2_buckets.filter((entry) => entry.binding === target)
if (
  bindings.length !== 1 ||
  bindings[0].bucket_name !== expected ||
  bindings[0].remote !== true ||
  !config.account_id ||
  (process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_ACCOUNT_ID !== config.account_id)
)
  throw Error('Cloudflare account or bucket mismatch')
process.env.CLOUDFLARE_ACCOUNT_ID = config.account_id
const key = readFileSync(keyFile)
const run = process.env.MARS_HANDOFF_RUN
if (run && target !== 'CANDIDATE') throw Error('Handoff requires candidate storage')
const raw = readFileSync(archive)
const archiveSha256 = createHash('sha256').update(raw).digest('hex')
const source = openArchive(raw, key, run)
const baselineRun = process.env.MARS_BASELINE_RUN
const baselineKey = process.env.MARS_BASELINE_KEY_FILE
if ((baselineRun || baselineKey) && !baseFile) throw Error('Missing handoff baseline')
const baseline = baseFile
  ? openArchive(readFileSync(baseFile), baselineKey ? readFileSync(baselineKey) : key, baselineRun)
  : undefined
const session = await getPlatformProxy({ configPath, persist: false, remoteBindings: true })
try {
  const bucket = session.env[target]
  const destination = archiveDestination(bucket, mode)
  const planOnly = mode === 'plan'
  const result = await copySnapshot(source, destination, { baseline, planOnly })
  console.log(target, planOnly ? 'planned' : 'verified', { ...result, archiveSha256 })
} finally {
  await session.dispose()
}
