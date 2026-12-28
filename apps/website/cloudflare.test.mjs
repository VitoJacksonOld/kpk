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
  [env.MARS_SECOND_EDITOR_EMAIL, 403]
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
