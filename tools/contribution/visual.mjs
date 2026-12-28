import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { copyInputs, python } from './inputs.mjs'
const dir = mkdtempSync(join(tmpdir(), 'kpk-preview-'))
const ref = process.env.MARS_BASE || 'origin/v6'
const base = execFileSync('git', ['rev-parse', '--verify', ref + '^{commit}'], { encoding: 'utf8' }).trim()
const nested = execFileSync('git', ['ls-tree', base, 'apps/kpk']).length > 0
const shots = 'apps/kpk/tests/look/'
mkdirSync('.local', { recursive: true })
const out = mkdtempSync(resolve('.local', 'visual-'))
try {
  for (const label of ['base', 'candidate']) {
    const cwd = join(dir, label)
    mkdirSync(cwd)
    if (label === 'candidate') copyInputs(cwd)
    else
      execFileSync('tar', ['xf', '-', '-C', cwd], {
        input: execFileSync('git', ['archive', nested ? base + ':apps/kpk' : base], {
          maxBuffer: 128 * 1024 * 1024
        })
      })
    execFileSync(process.execPath, ['tools/build.mjs', '--preview'], { cwd })
    for (const [w, h] of [
      [360, 707],
      [740, 360]
    ]) {
      const folder = join(out, label, w + 'x' + h)
      console.log(label, folder)
      execFileSync(
        process.execPath,
        [shots + 'shots.mjs', 'http://127.0.0.1:8766/preview/index.html', folder, String(w), String(h)],
        { stdio: 'inherit', env: { ...process.env, KPK_LOOK_ROOT: cwd } }
      )
      if (label === 'candidate')
        execFileSync(python, [shots + 'compare.py', join(out, 'base', w + 'x' + h), folder], {
          stdio: 'inherit'
        })
    }
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
