import { balance, damageReduction, defenses, wearReduction, repairDiscount } from './balance.ts'
import { historyLimit, log, vitalChange, suits, type Suit, type FieldState } from './fieldState.ts'
export { equipment, suits, bonus, type Suit } from './fieldState.ts'
export function recordGear(s: FieldState, text: string) {
  s.pendingEffects = (s.pendingEffects ?? []).filter((e) => e.source !== 'gear')
  const line = log(s, text, 'gear')
  s.gearHistory = [line, ...s.gearHistory].slice(0, historyLimit)
}
export function equip(s: FieldState, kind: Suit) {
  if (s.dead || !Object.hasOwn(suits, kind)) return false
  s.worn = [...new Set([...s.worn, kind])]
  s.suit = { kind, dur: 100 }
  recordGear(s, 'Вдягнуто · ' + suits[kind].name)
  return true
}
export function protection(s: FieldState) {
  const perks = defenses(s)
  const factor = s.suit ? Math.min(1, s.suit.dur / 50) : 0
  const d = s.suit ? suits[s.suit.kind] : suits.JACK
  const a = d.a * factor,
    r = d.r * factor,
    e = d.e * factor
  return {
    a,
    r,
    e,
    anomaly: Math.min(balance.suit.protectionCap, a + perks.anomaly + damageReduction(s)),
    radiation: Math.min(balance.suit.protectionCap, r + perks.radiation),
    emission: Math.min(balance.suit.protectionCap, e + perks.emission)
  }
}
export function wear(s: FieldState, x: number, source: string, absorbed = x) {
  if (!s.suit) return
  if (s.suit.dur <= 0) {
    s.suit = null
    recordGear(s, 'Костюм зруйновано')
    return
  }
  if (!x) return
  const death = source === 'Смерть'
  if (!death) s.absorbed += absorbed
  const dur = Math.max(0, s.suit.dur - x * (death ? 1 : 1 - wearReduction(s) / 100))
  if (death) recordGear(s, 'Смерть · міцність −' + +(s.suit.dur - dur).toFixed(1) + '%')
  else vitalChange(s, 'gear', source, dur - s.suit.dur)
  s.suit = { ...s.suit, dur }
}
export function repairPrice(kind: Suit, dur: number, discount: number) {
  return Math.ceil((balance.suit.repairPerPoint[kind] * (100 - dur) * (100 - discount)) / 100)
}
export function repair(s: FieldState) {
  if (!s.suit || s.suit.dur === 100) return null
  const { kind } = s.suit,
    dur = Math.floor(s.suit.dur),
    discount = repairDiscount(s)
  return {
    kind,
    dur,
    discount,
    cost: repairPrice(kind, dur, discount)
  }
}

export const traderSuits: Record<'T1' | 'T2', Suit[]> = { T1: ['JACK', 'STALK'], T2: ['SCI', 'MIL', 'EXO'] }
