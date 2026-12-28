import { resolve } from 'node:path'
export default async function* execution(source) {
  let count = 0
  function reject(reason) {
    process.exitCode = 1
    console.error(reason)
  }
  for await (const { type, data } of source) {
    if (type === 'test:pass') {
      if (data.skip || data.todo) reject('Disabled test ' + data.name)
      if (
        data.file &&
        resolve(data.name) === resolve(data.file) &&
        resolve(data.file) !== resolve('tests/phase-training.mjs')
      )
        reject('Empty suite ' + data.name)
      count++
    }
    if (type === 'test:summary' && !data.file) {
      if (data.counts.skipped || data.counts.todo) reject('Disabled test in suite')
      if (!count && data.success) reject('Empty suite')
      yield 'Executed ' + count + ' passing test entries\n'
    }
  }
}
