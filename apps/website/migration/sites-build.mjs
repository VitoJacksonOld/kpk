import { build } from 'esbuild'
import { createPublicKey } from 'node:crypto'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { namespace } from './fence.mjs'

export async function buildMaintenance(siteDir, out, run, publicPem, expires) {
  namespace(run)
  if (!Number.isSafeInteger(expires) || expires <= Date.now() || expires > Date.now() + 3600000)
    throw Error('Choose an expiry within one hour')
  if (
    !/^-----BEGIN PUBLIC KEY-----[\s\S]+-----END PUBLIC KEY-----$/.test(publicPem.trim()) ||
    publicPem.includes('PRIVATE KEY')
  )
    throw Error('Supply only a public SPKI PEM')
  const key = createPublicKey(publicPem)
  if (key.asymmetricKeyType !== 'rsa' || key.asymmetricKeyDetails.modulusLength !== 3072)
    throw Error('Expected RSA 3072')
  const recipient = key.export({ format: 'jwk' })
  const entry = join(siteDir, 'dist/server/index.js')
  const original = readFileSync(entry, 'utf8')
  for (const phase of ['buffer', 'sealed', 'rollback']) {
    const settings = JSON.stringify({ phase, run, recipient, expires })
    await build({
      stdin: {
        contents:
          'import {maintenance} from "./sites-source.mjs";' +
          (phase === 'buffer' ? 'import site from ' + JSON.stringify(entry) + ';' : 'const site=null;') +
          'export default maintenance(site,' +
          settings +
          ')',
        resolveDir: import.meta.dirname
      },
      bundle: true,
      format: 'esm',
      platform: 'browser',
      target: 'es2022',
      outfile: join(out, phase + '.mjs')
    })
  }
  if (original !== readFileSync(entry, 'utf8')) throw Error('Source changed during packaging')
}
