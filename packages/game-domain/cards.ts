import type { Info } from '../contracts/package.ts'
import type { FieldState } from './fieldState.ts'
import { balance } from './balance.ts'
import { suits } from './fieldState.ts'
import { medicines, scan } from './items.ts'
import { seal, type Envelope, type Signer } from './operations.ts'

export const cardItems = [
  ...Object.entries(medicines).map(([item, name]) => ({ item, name })),
  ...Object.entries(suits).map(([key, s]) => ({ item: 'SUIT:' + key, name: s.name }))
]
const serialPattern = /^[A-Z0-9][A-Z0-9-]{0,39}$/
export async function printCard(g: Info, signer: Signer, item: string, serial: string, reusable = false) {
  const id = serial.trim().toUpperCase()
  if (!g.field?.authority || signer.publicKey !== g.field.authority) throw Error('Потрібен ключ цієї гри')
  if (!serialPattern.test(id) || !cardItems.some((c) => c.item === item))
    throw Error('Перевірте тип і номер картки')
  return seal(
    {
      kind: 'CARD',
      event: g.id,
      op: id,
      from: 'organizer',
      issuer: signer.publicKey,
      item,
      ...(reusable ? { reusable: true } : {})
    },
    signer.secret
  )
}

// Called only after envelope verification. Use the existing stock identity for
// replay protection, including older packs that already contain this serial.
export function redeemCard(s: FieldState, g: Info, b: Envelope) {
  const card = cardItems.find((c) => c.item === b.item)
  if (
    !card ||
    !g.field?.authority ||
    b.issuer !== g.field.authority ||
    !serialPattern.test(b.op) ||
    b.to !== undefined
  )
    return 'Картку не підтверджено організатором цієї гри'
  if (/(^|-)TEST/.test(b.op)) return 'Пробна картка · ' + card.name + ' · підпис дійсний, без змін'
  const code = card.item + (card.item.startsWith('SUIT:') ? '-' : ':') + b.op
  if (b.reusable === true) {
    const now = Date.now()
    const wait = balance.reusableCardSeconds * 1000 - (now - (s.cardTimes[code] ?? 0))
    if (wait > 0) return 'Щойно використано · повторіть через ' + Math.ceil(wait / 1000) + ' с'
    const serial = card.item + (card.item.startsWith('SUIT:') ? '-' : ':') + crypto.randomUUID().toUpperCase()
    const used = s.used
    const result = scan(
      s,
      'MARS:' + g.id + ':' + serial,
      { ...g, field: { ...g.field, stock: [serial] } },
      true
    )
    if (s.used !== used) {
      s.used = used
      s.cardTimes = { ...s.cardTimes, [code]: now }
    }
    return result
  }
  return scan(s, 'MARS:' + g.id + ':' + code, { ...g, field: { ...g.field, stock: [code] } }, true)
}
