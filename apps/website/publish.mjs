import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const targets = new Map([
  ['stage', ['wrangler.jsonc', 'stage.mjs', 'mars-web-crm-stage']],
  ['candidate', ['wrangler.candidate.jsonc', 'candidate.mjs', 'mars-web-crm']],
  ['production', ['wrangler.production.jsonc', 'production.mjs', 'mars-web-crm']]
])

export function plan(target, env) {
  assert.ok(targets.has(target), 'Unknown deployment target')
  const [config, main, name] = targets.get(target)
  const cfg = JSON.parse(readFileSync(new URL(config, import.meta.url), 'utf8'))
  assert.equal(cfg.name, name)
  const account = JSON.parse(
    readFileSync(new URL('./migration/remote.jsonc', import.meta.url), 'utf8')
  ).account_id
  assert.equal(cfg.account_id, account)
  assert.equal(env.CLOUDFLARE_ACCOUNT_ID, account, 'Expected dedicated MARS account')
  assert.equal(cfg.main, main)
  assert.deepEqual(cfg.assets, { directory: './dist/client', binding: 'ASSETS', run_worker_first: true })
  assert.deepEqual(cfg.r2_buckets, [{ binding: 'BUCKET', bucket_name: name }])
  assert.deepEqual(cfg.routes ?? [], [])
  assert.ok(!cfg.route && !cfg.triggers && !cfg.preview_urls)
  assert.equal(env.GITHUB_EVENT_NAME, 'workflow_dispatch')
  assert.equal(env.GITHUB_REPOSITORY?.toLowerCase(), 'vitojacksonold/kpk')
  assert.equal(env.GITHUB_REF, 'refs/heads/main')
  assert.equal(env.WEB_CRM_MODE, target, 'Environment is not enabled for this target')
  assert.ok(
    env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_API_TOKEN,
    'Missing Cloudflare environment credentials'
  )
  assert.match(env.GITHUB_SHA ?? '', /^[a-f0-9]{40}$/)
  const tag = 'kpk-' + env.GITHUB_RUN_ID + '-' + env.GITHUB_RUN_ATTEMPT
  assert.match(tag, /^kpk-\d+-\d+$/)
  const message = 'KPK ' + target + ' ' + env.GITHUB_SHA
  return [
    ['secret', 'list', '--config', config, '--format', 'json'],
    ['versions', 'upload', '--config', config, '--keep-vars', '--tag', tag, '--message', message],
    ['versions', 'deploy', '--config', config, '--version-tag', tag + '@100%', '--message', message, '--yes']
  ]
}

export function publish(target, env, run) {
  const [list, upload, deploy] = plan(target, env)
  const names = JSON.parse(run(list)).map((s) => s.name)
  if (target === 'production')
    assert.ok(names.includes('PRODUCTION_ACCESS_AUD'), 'Missing production Access audience')
  for (const key of ['CRM_READY', 'ACCESS_AUD', 'ACCESS_ISSUER', 'MARS_EDITOR_EMAIL'])
    assert.ok(names.includes(key), 'Missing Worker secret ' + key)
  run(upload)
  run(deploy)
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  publish(process.argv[2], process.env, (args) =>
    execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', ...args], {
      cwd: import.meta.dirname,
      encoding: 'utf8',
      stdio: args[0] === 'secret' ? ['ignore', 'pipe', 'inherit'] : 'inherit'
    })
  )
}
