import assert from 'node:assert/strict'
const config = JSON.parse(readFileSync('tsconfig.worker.json', 'utf8'))
assert.equal(config.compilerOptions.allowJs, true)
assert.ok(!config.compilerOptions.noCheck)
for (const file of [
  'www.mjs',
  'cloudflare.mjs',
  'stage.mjs',
  'candidate.mjs',
  'production.mjs',
  'format.js'
]) {
  assert.ok(config.files.includes(file), 'Missing worker check ' + file)
  assert.match(readFileSync(file, 'utf8'), /^\/\/ @ts-check\r?\n/, 'Missing JS typing ' + file)
}
import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
const { outputFiles } = await build({
  entryPoints: ['format-editor.js'],
  bundle: true,
  minify: true,
  tsconfigRaw: {},
  write: false
})
if (!readFileSync('writer.bundle.js').equals(outputFiles[0].contents))
  throw Error('Stale organizer writer. Run npm run writer in apps/website')
