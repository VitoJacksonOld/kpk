import { events, http } from './events.mjs'
import { readFileSync } from 'node:fs'
import { isAbsolute } from 'node:path'
const [action, event, file] = process.argv.slice(2)
const { MARS_DB, MARS_ORIGIN } = process.env
if (!MARS_DB || !isAbsolute(MARS_DB)) throw Error('Set MARS_DB to a private absolute SQLite path')
process.umask(0o077)
const service = events(MARS_DB)
if (action === 'serve') {
  if (!MARS_ORIGIN) throw Error('Set MARS_ORIGIN to the client origin')
  http(service, MARS_ORIGIN).listen(4188, '127.0.0.1')
} else {
  try {
    console.log(
      JSON.stringify(service.manage(event, action, file ? JSON.parse(readFileSync(file, 'utf8')) : {}))
    )
  } finally {
    service.close()
  }
}
