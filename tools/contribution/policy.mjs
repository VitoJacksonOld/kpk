import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, lstatSync } from 'node:fs'

export const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trimEnd()
const names = (...args) =>
  git(...args, '-z')
    .split('\0')
    .filter(Boolean)
export function changes(base) {
  const start = git('merge-base', base, 'HEAD')
  return [
    ...new Set([
      ...names('diff', '--name-only', '--no-renames', start),
      ...names('ls-files', '--others', '--exclude-standard')
    ])
  ]
}
export function impact(files) {
  const jobs = new Set(['guard']),
    review = []
  for (const f of files) {
    if (
      /test|spec|snapshot|baseline|^(\.pipeline\/|\.github|\.githooks|tools\/|\.agents|\.claude)|AGENTS\.md|CLAUDE\.md|package.*json|wrangler|migration|deploy|contracts\/|permission|auth/i.test(
        f
      )
    )
      review.push(f)
    if (/^(docs\/.*|README|CONTRIBUTING)\.md$/.test(f)) continue
    if (f.startsWith('apps/website/')) jobs.add('worker')
    else if (f.startsWith('apps/kpk/')) jobs.add('kpk')
    else {
      jobs.add('kpk')
      jobs.add('worker')
    }
  }
  return { jobs: [...jobs], review, files }
}
export function prohibited(f, body) {
  if (f.split('/').some((part) => /KEEP_SECRET|^org_pass/i.test(part))) return true
  if (/^\.pipeline\/(tasks|worktrees|state|engine|runtime)\//.test(f)) return true
  if (
    /(^|\/)(\.dev\.vars(?:\..*)?|\.env(?:\..*)?|\.local|\.wrangler|\.codex-attachments|node_modules|dist|private|exports?|organizer-data|player-data|coverage|playwright-report|test-results|public\/field)(\/|$)|\.(mars|p12|pfx|pem|key|keystore|jks|sqlite3?|db|apk|aab|sql|dump|har|zip)(-[a-z]+)?$|(?:crm[-_]?export|players?|registration|organizer|participants?|unlock[-_]?keys?)[^/]*\.(csv|tsv|txt|jsonl?|xlsx?)$/i.test(
      f
    )
  )
    return true
  return (
    /-----BEGIN (?:[A-Z0-9 ]*PRIVATE KEY)-----|github_pat_[\w]{60,}|gh[pousr]_[A-Za-z0-9]{36,}|AKIA[0-9A-Z]{16}/.test(
      body
    ) ||
    (/"kty"\s*:/.test(body) && /"(?:d|k)"\s*:/.test(body))
  )
}
export function inspect(files, ref) {
  for (const f of files) {
    let body
    if (ref !== undefined) body = git('show', ref + ':' + f)
    else {
      if (!existsSync(f) || !lstatSync(f).isFile()) continue
      body = readFileSync(f, 'utf8')
    }
    if (prohibited(f, body))
      throw Error('Private or generated material blocked. Inspect ' + JSON.stringify(f))
  }
}
export function history(range) {
  for (const sha of git('rev-list', range).split('\n').filter(Boolean)) {
    inspect(
      names(
        'diff-tree',
        '--root',
        '--first-parent',
        '-m',
        '--no-commit-id',
        '--name-only',
        '--diff-filter=ACMRT',
        '-r',
        sha
      ),
      sha
    )
  }
}
export function commit() {
  if (['v6', 'main', 'master'].includes(git('branch', '--show-current')))
    throw Error('Create a feature branch before committing.')
  inspect(names('diff', '--cached', '--name-only', '--diff-filter=ACMRT'), '')
}
export function push(input) {
  for (const line of input.trim().split('\n').filter(Boolean)) {
    const [, src, dest, old] = line.split(' ')
    if (['refs/heads/master', 'refs/heads/main', 'refs/heads/v6'].includes(dest))
      throw Error('Use a feature branch and pull request.')
    if (/^0+$/.test(src)) continue
    // Peel annotated tags. Reject refs to standalone blobs or trees without
    // commit history that can be checked against the project.
    const tip = git('rev-parse', '--verify', src + '^{commit}')
    const fresh = /^0+$/.test(old)
    if (!fresh) git('merge-base', '--is-ancestor', old, tip)
    history((fresh ? git('merge-base', 'origin/v6', tip) : old) + '..' + tip)
  }
}
