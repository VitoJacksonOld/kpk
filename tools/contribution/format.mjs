import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { changes } from './policy.mjs'

export function owned(file) {
  return (
    /\.(?:[cm]?[jt]sx?|css|json|md)$/i.test(file) &&
    !file.startsWith('apps/kpk/') &&
    !/(^|\/)(?:package-lock\.json|writer\.bundle\.js)$/.test(file) &&
    !/^(?:apps\/pda\/)?(?:android\/app\/src\/main\/assets\/public|public\/field)\//.test(file)
  )
}

export async function check(paths, staged = false, write = false) {
  const files = paths.filter(owned)
  if (!files.length) return
  const { format } = await import('prettier')
  const read = (file) =>
    staged
      ? execFileSync('git', ['show', ':' + file], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
      : readFileSync(file, 'utf8')
  const config = JSON.parse(read('.prettierrc.json'))
  const failed = []
  for (const file of files) {
    if (!staged && !existsSync(file)) continue
    if (!staged && !lstatSync(file).isFile()) throw Error('Unsupported formatting path ' + file)
    const source = read(file)
    const formatted = await format(source, { ...config, filepath: file })
    if (source === formatted) continue
    if (write && !staged) writeFileSync(file, formatted)
    else failed.push(file)
  }
  if (failed.length) throw Error('Run npm run format and review before staging:\n' + failed.join('\n'))
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const staged = process.argv.includes('--staged')
  const paths = staged
    ? execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMRT', '-z'], {
        encoding: 'utf8'
      }).split('\0')
    : changes(process.env.MARS_BASE || 'origin/v6')
  await check(paths, staged, process.argv.includes('--write'))
}
