import { readFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { extractSites } from './sites-comparison.mjs'
import { buildMaintenance } from '../../apps/website/migration/sites-build.mjs'

const [repo, publicFile, run, expiry, ...extra] = process.argv.slice(2)
if (!expiry || extra.length) throw Error('Expected Sites checkout, public PEM, run ID and ISO expiry')
mkdirSync('.local', { recursive: true })
const out = mkdtempSync(resolve('.local/sites-handoff-'))
try {
  const dir = join(out, 'v53')
  extractSites(repo, dir)
  execFileSync(process.execPath, ['build.mjs'], { cwd: dir, timeout: 60000 })
  await buildMaintenance(dir, out, run, readFileSync(publicFile, 'utf8'), Date.parse(expiry))
  console.log('Local maintenance modules only. No deployment.', out)
} catch (e) {
  rmSync(out, { recursive: true, force: true })
  throw e
}
