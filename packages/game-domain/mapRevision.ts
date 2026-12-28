import { object, array, numeric, parse } from '../contracts/input.ts'
import { seal, type Signer, type Envelope } from './operations.ts'
import type { FieldState } from './fieldState.ts'
import type { Info } from '../contracts/package.ts'
export type Feature = {
  x: number
  y: number
  w: number
  h: number
  angle: number
  name: string
  description?: string
}
export function validFeatures(list: unknown): list is Feature[] {
  return (
    array(list) &&
    list.length <= 100 &&
    list.every(
      (f) =>
        object(f) &&
        numeric(f['x']) &&
        numeric(f['y']) &&
        numeric(f['w']) &&
        numeric(f['h']) &&
        numeric(f['angle']) &&
        typeof f['name'] === 'string' &&
        f['name'].length <= 24 &&
        (f['description'] === undefined || typeof f['description'] === 'string') &&
        [f['x'], f['y'], f['w'], f['h'], f['angle']].every(Number.isFinite) &&
        [f['x'], f['y'], f['w'], f['h']].every((value) => value >= 0 && value <= 100) &&
        f['angle'] >= 0 &&
        f['angle'] <= 360 &&
        ((f['w'] > 0 && f['h'] > 0) || (f['w'] === 0 && f['h'] === 0 && f['name'].trim().length > 0))
    )
  )
}
export async function signMap(s: FieldState, g: Info, key: Signer, remote = false) {
  const list = s.mapDraft ?? s.mapObjects
  if (remote && (!g.field?.service || g.field.training || !g.field.release)) throw Error('Сервер недоступний')
  if (!validFeatures(list) || (!g.field?.training && key.publicKey !== g.field?.authority))
    throw Error('Перевірте ключ та об’єкти мапи')
  const stamp = Math.max(Date.now(), s.mapVersion + 1)
  const op = crypto.randomUUID()
  const item = JSON.stringify(
    list.map((f) => [
      f['x'],
      f['y'],
      f['w'],
      f['h'],
      f['angle'],
      f['name'],
      ...(f['description'] ? [f['description']] : [])
    ])
  )
  const code = await seal(
    {
      kind: 'MAP',
      event: g.id,
      issuer: key.publicKey,
      from: 'organizer',
      op,
      item,
      ...(remote ? { release: g.field!.release } : {}),
      stamp
    },
    key.secret
  )
  return { code, stamp, list, op }
}
export async function publishMap(s: FieldState, g: Info, key: Signer) {
  const { code, stamp, list } = await signMap(s, g, key)
  if (code.length > 2850)
    throw Error('Мапа завелика для одного QR. Скоротіть підписи або зменште кількість об’єктів.')
  s.mapVersion = stamp
  s.mapObjects = list
  s.mapDraft = null
  return code
}
export function mapFeatures(b: Envelope) {
  try {
    const rows = parse(b.item!)
    if (!array(rows) || !rows.every((r): r is unknown[] => array(r) && [6, 7].includes(r.length))) return null
    const list = rows.map(([x, y, w, h, angle, name, description]: unknown[]) => ({
      x,
      y,
      w,
      h,
      angle,
      name,
      ...(description === undefined ? {} : { description })
    }))
    if (validFeatures(list)) return list
  } catch {}
  return null
}
export function acceptMap(s: FieldState, g: Info, b: Envelope) {
  if (
    (!g.field?.training && g.field?.authority !== b.issuer) ||
    !Number.isSafeInteger(b.stamp) ||
    b.to ||
    (b.release !== undefined && b.release !== g.field?.release)
  )
    return 'Мапу не підтверджено'
  if (b.stamp! <= s.mapVersion) return 'Ця версія мапи вже встановлена або застаріла'
  const list = mapFeatures(b)
  if (!list) return 'Пошкоджена мапа'
  s.mapObjects = list
  s.mapVersion = b.stamp!
  return 'Мапу оновлено · ' + list.length
}
