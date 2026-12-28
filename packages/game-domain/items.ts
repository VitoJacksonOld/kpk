import { balance, medicineBonus, drinkDuration } from './balance.ts'
import { announced } from './emissions.ts'
export { announced }
import { displayCall } from './operations.ts'
import { equip, suits, type Suit, bonus } from './equipment.ts'
export { bonus }
import type { Info } from '../contracts/package.ts'
import { log, remaining, type FieldState } from './fieldState.ts'
export { supplies } from './fieldState.ts'

export const medicines = {
  MED50: 'Звичайна аптечка',
  MED75: 'Армійська аптечка',
  SCI: 'Наукова аптечка',
  ANTI: 'Антирад',
  VODKA: 'Чарка горілки',
  ANABIO: 'Анабіотик'
}
type Medicine = keyof typeof medicines
export function inject(s: FieldState) {
  if (s.dead || !announced(s) || s.immune || !s.reserve) return false
  s.reserve--
  s.immune = true
  log(s, 'Вколото анабіотик')
  return true
}
function applyMedicine(s: FieldState, k: Medicine, purchased: boolean) {
  const strength = 1 + medicineBonus(s) / 100
  switch (k) {
    case 'MED50':
    case 'MED75':
      s.hp = Math.min(
        100,
        s.hp + (k === 'MED50' ? balance.medicine.standard : balance.medicine.army) * strength
      )
      break
    case 'ANTI':
      s.rad = 0
      break
    case 'SCI':
      s.hp = 100
      break
    case 'VODKA':
      s.drinks++
      s.vodkaUntil = Math.min(
        s.time + balance.drink.maximumSeconds,
        Math.max(s.time, s.vodkaUntil) + drinkDuration(s)
      )
      break
    case 'ANABIO':
      if (purchased) s.reserve++
      else if (announced(s)) s.immune = true
      else return false
  }
  return true
}
export function medicine(s: FieldState, k: Medicine, purchased = false) {
  const hp = s.hp,
    rad = s.rad
  if (s.dead) {
    if ((k !== 'MED75' && k !== 'SCI') || !remaining(s)) return false
    s.dead = ''
    s.hp = balance.medicine.rescue
    s.revival = 0
    s.rescues++
  } else {
    if (!applyMedicine(s, k, purchased)) return false
  }
  if (k === 'SCI') {
    s.rad = 0
    s.scientific++
    if (s.scientific >= 3 || bonus(s, 'sci')) s.sciUntil = s.time + 600
  }
  if (['MED50', 'MED75', 'SCI'].includes(k)) s.meds++
  const changes = [
    s.hp > hp && '+' + +(s.hp - hp).toFixed(2) + '% здоров’я',
    rad > s.rad && '−' + +(rad - s.rad).toFixed(2) + '% радіації',
    k === 'VODKA' && 'до ' + s.vodkaUntil + ' с',
    k === 'ANABIO' && (purchased ? 'У запасі · ' + s.reserve : 'Захист активний')
  ].filter(Boolean)
  log(s, medicines[k] + ' · ' + (changes.join(' · ') || 'Без змін показників'), 'medicine', undefined, {
    vitals: [...(s.hp > hp ? ['hp'] : []), ...(rad > s.rad || k === 'VODKA' ? ['dose'] : [])]
  })
  return true
}
export function playerId(raw: string) {
  const match = /^MARS:ID:1:([a-zA-Z0-9-]{1,96})(?::([\w-]{43})(?::([^:]{0,240})(?::([1-7]))?)?)?$/.exec(
    raw.trim()
  )
  if (!match?.[1]) return null
  try {
    return {
      team: Number(match[4]) || 0,
      id: match[1],
      key: match[2] || '',
      call: displayCall(decodeURIComponent(match[3] || ''))
    }
  } catch {
    return null
  }
}
function consumeStock(s: FieldState, k: string, id: string, code: string, invalid: string) {
  if (k === 'SUIT') {
    const kind = id.split('-')[0] as Suit
    const previous = s.suit && suits[s.suit.kind].name
    if (!equip(s, kind)) return invalid
    s.used = [...s.used, code]
    const suit = suits[kind]
    return (
      'Вдягнуто · ' +
      suit.name +
      (previous ? ' · Замість ' + previous : '') +
      ' · Аномалії −' +
      suit.a +
      '% · Радіація −' +
      suit.r +
      '% · Викид −' +
      suit.e +
      '%'
    )
  }
  if (!Object.hasOwn(medicines, k)) return invalid
  if (!medicine(s, k as Medicine)) return s.dead ? invalid : 'Анабіотик діє лише під час оголошеного викиду.'
  s.used = [...s.used, code]
  return (s.history[0] ?? invalid).split(' · ').slice(1).join(' · ')
}
function scanInventory(s: FieldState, value: string, g: Info, verifiedCard: boolean) {
  const code = value.toUpperCase()
  const [prefix, event, k, id, target, ...rest] = code.split(':')
  const invalid = s.dead ? 'Потрібна армійська або наукова аптечка цієї гри.' : 'Невідомий код цієї гри.'
  if (prefix !== 'MARS' || event !== g.id.toUpperCase() || !k || !id) return invalid
  const rejectUnsupported = () => {
    if (s.dead && k !== 'MED75' && k !== 'SCI') return invalid
    if (['REPR', 'HAND'].includes(k)) return 'Цей код сканує торговець.'
    if (k === 'SUM') return 'Цей код сканує організатор.'
    if (['JOIN', 'ORG', 'SALE', 'RPR', 'PAY'].includes(k)) return 'Код для іншої операції · ' + k
    if (rest.length) return invalid
    return undefined
  }
  const rejection = rejectUnsupported()
  if (rejection) return rejection

  const missingStock = () =>
    !(k === 'MED75' && target === undefined && g.field?.armyKits.includes(id)) &&
    !g.field?.stock?.includes(code.split(':').slice(2).join(':'))
  if (missingStock()) return invalid
  if (target && target !== s.id.toUpperCase()) return 'Призначено іншому гравцю.'
  if (s.used.includes(code)) return 'Цей код уже використано.'
  if (g.field?.authority && !g.field.training && !verifiedCard)
    return 'Потрібна підписана картка організатора.'
  return consumeStock(s, k, id, code, invalid)
}
export function scan(s: FieldState, raw: string, g: Info, verifiedCard = false) {
  const value = raw.trim()
  const note = [g.mapCode, g.audioCode].indexOf(value)
  if (!s.dead && note >= 0) {
    const title = note ? g.audioTitle : g.mapTitle
    if (s.notes.includes(value)) return 'У журналі · ' + title
    const item = note ? '@radio' : '@map'
    s.copies = s.copies.filter((k) => k !== item)
    s.acquired = { ...s.acquired, [item]: Date.now() }
    s.notes = [...s.notes, value]
    log(s, title)
    return 'Новий запис · ' + title
  }
  const player = playerId(value)
  if (!s.dead && player)
    return player.id === s.id
      ? 'Це ваш ID'
      : 'ID гравця · ' + player.id + ' · Для переказу відкрийте Гаманець'
  return scanInventory(s, value, g, verifiedCard)
}
