import type { FieldState } from './fieldState.ts'
import type { Envelope } from './operations.ts'
export const awards =
  'first wolf hair unkill dance walker darwin glow liq tan made chem vet medic sci cure bar breath coin rich rich50 gen arch listen fash skin fix phoenix loyal legend hSmoke hCat hBroke hVodka hWard'.split(
    ' '
  )
export const factions = [1, 2, 4, 5, 6, 7]
export function clearLeadership(s: FieldState) {
  // An independently issued merchant grant survives a change of faction.
  if (s.trader === s.leader) s.trader = ''
  s.leader = ''
  s.deputy = ''
  syncTradeAccess(s)
}
export function syncTradeAccess(s: FieldState) {
  if (s.faction === 7 && s.deputy) {
    if (s.trader) s.suspendedTrader = s.trader
    s.trader = ''
    return
  }
  if (s.suspendedTrader) {
    s.trader ||= s.suspendedTrader
    s.suspendedTrader = ''
  }
  if (s.leader && s.faction === 7 && !s.trader) s.trader = s.leader
}
function updateRole(s: FieldState, b: Envelope, raw: string) {
  if (b.item === 'plain') {
    clearLeadership(s)
    s.trader = ''
  } else if (b.item === 'lead' && factions.includes(b.team!)) {
    clearLeadership(s)
    s.leader = raw
    s.faction = b.team!
  } else if (b.item === 'trader') s.trader = raw
  else return ''
  syncTradeAccess(s)
  s.rolesAt = b.stamp!
  if (s.suspendedTrader) return 'Торгівля недоступна заступнику лідера МСОП'
  return (
    'Роль оновлено · ' +
    (b.item === 'lead'
      ? 'Лідер · Модулі → Керування фракцією'
      : b.item === 'trader'
        ? 'Торговець · Модулі → Торгівля'
        : 'Повноваження знято')
  )
}
export function command(s: FieldState, b: Envelope, raw: string) {
  if (!b.to || !b.key || b.key !== s.publicKey) return ''
  if (b.kind === 'ROLE' && Number.isSafeInteger(b.stamp) && b.stamp! > s.rolesAt) {
    return updateRole(s, b, raw)
  }
  if ((b.kind === 'HEAL' && !s.dead) || (b.kind === 'REV' && s.dead)) {
    s.dead = ''
    s.hp = 100
    s.rad = 0
    s.revival = 0
    return 'Відновлено здоров’я'
  }
  if (b.kind === 'ACH' && awards.includes(b.item!) && !s.perks.includes(b.item!)) {
    s.perks = [...s.perks, b.item!]
    s.unseen = [...s.unseen, b.item!]
    s.granted = { ...s.granted, [b.item!]: Date.now() }
    return 'Досягнення отримано'
  }
  return ''
}
