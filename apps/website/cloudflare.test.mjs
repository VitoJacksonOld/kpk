import { production } from './production.mjs'
import { getPlatformProxy } from 'wrangler'
import assert from 'node:assert/strict'
import { generateKeyPair, SignJWT } from 'jose'
import { gateway } from './cloudflare.mjs'
import { candidate } from './candidate.mjs'

const { publicKey, privateKey } = await generateKeyPair('RS256')
const handler = gateway(() => publicKey)
const env = {
  BUCKET: { head: async () => ({ size: 1 }) },
  CRM_READY: 'yes',
  ACCESS_ISSUER: 'https://test.cloudflareaccess.com',
  ACCESS_AUD: 'organizers',
  MARS_EDITOR_EMAIL: 'editor@example.test',
  MARS_SECOND_EDITOR_EMAIL: 'second@example.test'
}
const token = (email, aud = env.ACCESS_AUD, exp = '2m') =>
  new SignJWT({ email })
    .setProtectedHeader({ alg: 'RS256' })
    .setSubject('subject')
    .setIssuer(env.ACCESS_ISSUER)
    .setAudience(aud)
    .setExpirationTime(exp)
    .sign(privateKey)
const get = (headers, path = '/organizer') =>
  handler.fetch(new Request('https://test.invalid' + path, { headers }), env)
for (const variant of [{ CRM_READY: undefined }, { BUCKET: { head: async () => null } }])
  assert.equal(
    (await handler.fetch(new Request('https://test.invalid/'), { ...env, ...variant })).status,
    503
  )
const spoof = {
  'oai-authenticated-user-id': '1',
  'oai-authenticated-user-email': env.MARS_EDITOR_EMAIL,
  'Cf-Access-Authenticated-User-Email': env.MARS_EDITOR_EMAIL
}
const stage = gateway(() => publicKey, { ownerOnly: true })
const preview = candidate(() => publicKey)
const valid = { 'cf-access-jwt-assertion': await token(env.MARS_EDITOR_EMAIL) }
assert.equal(
  (await preview.fetch(new Request('https://test.invalid/organizer', { headers: valid }), env)).status,
  200
)
for (const path of ['/api/editor', '/api/photo', '/api/audio', '/api/visit']) {
  assert.equal(
    (await preview.fetch(new Request('https://test.invalid' + path, { method: 'POST', headers: valid }), env))
      .status,
    405
  )
}
for (const path of ['/', '/site.js', '/organizer', '/api/editor', '/api/content', '/media/test']) {
  for (const headers of [
    spoof,
    { 'cf-access-jwt-assertion': await token(env.MARS_SECOND_EDITOR_EMAIL) },
    { 'cf-access-jwt-assertion': await token(env.MARS_EDITOR_EMAIL, 'wrong') }
  ]) {
    assert.equal((await stage.fetch(new Request('https://stage.test' + path, { headers }), env)).status, 403)
    assert.equal(
      (await preview.fetch(new Request('https://candidate.test' + path, { headers }), env)).status,
      403
    )
  }
}
assert.equal(
  (
    await stage.fetch(
      new Request('https://stage.test/organizer', {
        headers: { 'cf-access-jwt-assertion': await token(env.MARS_EDITOR_EMAIL) }
      }),
      env
    )
  ).status,
  200
)
assert.equal((await get(spoof, '/api/editor')).status, 403)
for (const t of [
  'bad',
  await token(env.MARS_EDITOR_EMAIL, 'wrong'),
  await token(env.MARS_EDITOR_EMAIL, undefined, 1),
  await token('other@example.test')
]) {
  assert.equal((await get({ ...spoof, 'cf-access-jwt-assertion': t }, '/api/editor')).status, 403)
}
for (const [email, status] of [
  [env.MARS_EDITOR_EMAIL, 200],
  [env.MARS_SECOND_EDITOR_EMAIL, 200],
  ['unlisted@example.test', 403]
]) {
  const t = await token(email)
  for (const h of [{ 'cf-access-jwt-assertion': t }, { cookie: 'CF_Authorization=' + t }]) {
    const r = await get(h)
    assert.equal(r.status, status)
    if (status === 200) assert.match(await r.text(), /\/api\/editor/)
    else
      for (const path of ['/api/editor', '/api/stats', '/api/photo', '/api/audio'])
        assert.equal((await get({ ...spoof, ...h }, path)).status, 403)
    assert.match(r.headers.get('cache-control'), /no-store/)
  }
}
console.log('Verified Access identities, forged headers, invalid sessions and editor allowlist')

const local = await getPlatformProxy({ configPath: 'migration/test.jsonc', persist: false })
try {
  const bucket = local.env.SOURCE
  const stateKey = 'organizer/state-v2.json'
  await bucket.put(
    stateKey,
    JSON.stringify({
      schema: 2,
      readingVersion: 5,
      rev: 7,
      live: {},
      drafts: {},
      offline: {},
      periods: [],
      credits: {}
    })
  )
  const config = { ...env, BUCKET: bucket }
  const second = { cookie: 'CF_Authorization=' + (await token('Second@example.test')) }
  const request = (headers, msg, settings = config, path = '/api/editor') =>
    handler.fetch(
      new Request('https://test.invalid' + path, {
        headers: { ...spoof, ...headers, origin: 'https://test.invalid', 'x-mars': 'editor' },
        ...(msg ? { method: 'POST', body: JSON.stringify(msg) } : {})
      }),
      settings
    )
  const item = { id: 'new-1234567890123', cat: 'people', title: 'Test', body: 'hidden example' }
  const save = { action: 'save', rev: 7, item }
  for (const value of [undefined, ' ', 'removed@example.test']) {
    assert.equal((await request(second, save, { ...config, MARS_SECOND_EDITOR_EMAIL: value })).status, 403)
  }
  assert.equal((await request(second, save, { ...config, MARS_EDITOR_EMAIL: ' ' })).status, 503)
  assert.equal((await request(second, save)).status, 200)
  const read = await (await request(valid)).json()
  assert.equal(read.drafts[item.id].body, item.body)
  assert.equal(read.credits[item.id].author.email, env.MARS_SECOND_EDITOR_EMAIL)
  assert.equal((await request(second, save)).status, 409)
  const publicResult = await request({}, null, config, '/api/content')
  assert.equal(publicResult.status, 200)
  assert.doesNotMatch(await publicResult.text(), /hidden example|second@example/)
  assert.equal(
    (await request(second, { ...save, rev: read.rev }, { ...config, MARS_SECOND_EDITOR_EMAIL: undefined }))
      .status,
    403
  )
  assert.equal((await (await bucket.get(stateKey)).json()).rev, 8)
} finally {
  await local.dispose()
}

const live = production(() => publicKey)
const liveEnv = { ...env, PRODUCTION_ACCESS_AUD: 'live' }
const organizer = 'https://mars.kyiv.ua/organizer'
const visit = (url, headers, settings = liveEnv) => live.fetch(new Request(url, { headers }), settings)
for (const url of [
  'https://mars-web-crm.mars-7bb.workers.dev/',
  'https://www.mars.kyiv.ua/',
  'https://pda.mars.kyiv.ua/',
  'http://mars.kyiv.ua/',
  'https://mars.kyiv.ua.example/api/editor'
])
  assert.equal((await visit(url, valid)).status, 404)
for (const id of [undefined, '  ', env.ACCESS_AUD, ' ' + env.ACCESS_AUD + ' '])
  assert.equal((await visit(organizer, valid, { ...liveEnv, PRODUCTION_ACCESS_AUD: id })).status, 503)
assert.equal((await visit(organizer, valid)).status, 403)
for (const email of [env.MARS_EDITOR_EMAIL, env.MARS_SECOND_EDITOR_EMAIL]) {
  const cookie = 'CF_Authorization=' + (await token(email, 'live'))
  assert.equal((await visit(organizer, { cookie })).status, 200)
  assert.equal((await preview.fetch(new Request(organizer, { headers: { cookie } }), liveEnv)).status, 403)
}
assert.equal(
  (await visit(organizer, { cookie: 'CF_Authorization=' + (await token('stranger@example.test', 'live')) }))
    .status,
  403
)
console.log('Production origin and editor audience isolation passed')
