import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export function ownsSource(path) {
  return !path.startsWith('apps/website/') && /\.[cm]?tsx?$/.test(path)
}

export function verify(pin, versions, sources, included) {
  if (!/^\d+\.\d+\.\d+$/.test(pin) || versions.some((v) => v !== pin))
    throw Error('TypeScript pin mismatch ' + JSON.stringify([pin, ...versions]))
  if (!sources.length) throw Error('No TypeScript sources')
  const missing = sources.filter((file) => !included.has(resolve(file)))
  if (missing.length) throw Error('Unchecked TypeScript files: ' + missing.join(', '))
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const json = (file) => JSON.parse(readFileSync(file, 'utf8'))
  const lock = json('package-lock.json').packages
  const tsc = (...args) =>
    execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', ...args], { encoding: 'utf8' }).trim()
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter((f) => ownsSource(f) && existsSync(f))
  verify(
    json('package.json').devDependencies.typescript,
    [
      lock[''].devDependencies.typescript,
      lock['node_modules/typescript'].version,
      json('node_modules/typescript/package.json').version,
      tsc('--version').replace(/^Version /, '')
    ],
    files,
    new Set(
      tsc('--listFilesOnly')
        .split(/\r?\n/)
        .map((f) => resolve(f))
    )
  )
  console.log(tsc('--version'), files.length, 'owned TypeScript files covered')
}
