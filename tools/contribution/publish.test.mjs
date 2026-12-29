import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { publish } from '../../apps/website/publish.mjs'

const fixture = {
  GITHUB_EVENT_NAME: 'workflow_dispatch',
  GITHUB_REPOSITORY: 'VitoJacksonOld/kpk',
  GITHUB_REF: 'refs/heads/main',
  GITHUB_RUN_ID: '123',
  GITHUB_RUN_ATTEMPT: '2',
  GITHUB_SHA: 'a'.repeat(40),
  CLOUDFLARE_ACCOUNT_ID: '7bbfef3b7d4c76808c67d3566e725efc',
  CLOUDFLARE_API_TOKEN: 'fixture'
}
const names = ['CRM_READY', 'ACCESS_AUD', 'ACCESS_ISSUER', 'MARS_EDITOR_EMAIL']
const secrets = (keys) => JSON.stringify(keys.map((name) => ({ name })))
test('website deployment promotes only the uploaded version in the selected environment', () => {
  for (const [target, config] of [
    ['stage', 'wrangler.jsonc'],
    ['candidate', 'wrangler.candidate.jsonc'],
    ['production', 'wrangler.production.jsonc']
  ]) {
    const calls = []
    publish(target, { ...fixture, WEB_CRM_MODE: target }, (args) => {
      calls.push(args)
      return secrets(target === 'production' ? [...names, 'PRODUCTION_ACCESS_AUD'] : names)
    })
    const message = 'KPK ' + target + ' ' + fixture.GITHUB_SHA
    assert.deepEqual(calls, [
      ['secret', 'list', '--config', config, '--format', 'json'],
      ['versions', 'upload', '--config', config, '--keep-vars', '--tag', 'kpk-123-2', '--message', message],
      [
        'versions',
        'deploy',
        '--config',
        config,
        '--version-tag',
        'kpk-123-2@100%',
        '--message',
        message,
        '--yes'
      ]
    ])
  }
})
test('wrong branch, event, repo, environment and missing credentials stop before Wrangler', () => {
  for (const change of [
    { GITHUB_REF: 'refs/heads/v6' },
    { GITHUB_EVENT_NAME: 'pull_request' },
    { GITHUB_REPOSITORY: 'other/kpk' },
    { WEB_CRM_MODE: 'candidate' },
    { WEB_CRM_MODE: '' },
    { CLOUDFLARE_API_TOKEN: '' },
    { CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32) },
    { CLOUDFLARE_ACCOUNT_ID: '' }
  ]) {
    let called = false
    assert.throws(() =>
      publish('production', { ...fixture, WEB_CRM_MODE: 'production', ...change }, () => {
        called = true
      })
    )
    assert.equal(called, false)
  }
})
test('missing bindings or a failed upload prevent activation', () => {
  const env = { ...fixture, WEB_CRM_MODE: 'candidate' }
  for (const missing of names) {
    const log = []
    assert.throws(
      () =>
        publish('candidate', env, (args) => {
          log.push(args[0])
          return secrets(names.filter((n) => n !== missing))
        }),
      /Missing Worker secret/
    )
    assert.deepEqual(log, ['secret'])
  }
  const calls = []
  assert.throws(
    () =>
      publish('candidate', env, (args) => {
        calls.push(args[1])
        if (args[1] === 'upload') throw Error('upload failed')
        return secrets(names)
      }),
    /upload failed/
  )
  assert.deepEqual(calls, ['list', 'upload'])
})
test('manual website workflow separates validation from Cloudflare credentials and Pages', () => {
  const file = readFileSync('.github/workflows/cloudflare-website.yml', 'utf8')
  assert.match(file, /^  workflow_dispatch:/m)
  assert.doesNotMatch(file, /^  (push|pull_request|workflow_run):|deploy-pages|kpk-pages|wrangler deploy/m)
  const [checks, release] = file.split('\n  publish:')
  assert.ok(checks.includes('run check:cloudflare') && !checks.includes('secrets.'))
  assert.ok(
    release.includes('needs: check') &&
      release.includes('cloudflare-stage') &&
      release.includes('cloudflare-web')
  )
  assert.ok(release.includes('node apps/website/publish.mjs "$TARGET"'))
})

test('candidate credentials alone cannot publish production', () => {
  const calls = []
  assert.throws(
    () =>
      publish('production', { ...fixture, WEB_CRM_MODE: 'production' }, (args) => {
        calls.push(args[1])
        return secrets(names)
      }),
    /Missing production Access audience/
  )
  assert.deepEqual(calls, ['list'])
})
