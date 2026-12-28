import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, lstatSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import assert from 'node:assert/strict'
export function copyInputs(cwd) {
  for (const file of execFileSync('git', ['ls-files', '-z', '--', 'apps/kpk'], { encoding: 'utf8' })
    .split('\0')
    .filter(Boolean)) {
    assert.ok(lstatSync(file).isFile(), file)
    const path = join(cwd, file.slice('apps/kpk/'.length))
    mkdirSync(dirname(path), { recursive: true })
    copyFileSync(file, path)
  }
}
export const python =
  process.env.KPK_PYTHON ||
  (existsSync('.local/kpk-python/bin/python')
    ? join(process.cwd(), '.local/kpk-python/bin/python')
    : 'python3')
