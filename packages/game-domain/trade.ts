import { repairPrice, recordGear, equip, suits, traderSuits, type Suit } from './equipment.ts'
import { medicine, medicines } from './items.ts'
import type { FieldState } from './fieldState.ts'
import { displayCall, type Operation } from './operations.ts'
export function catalog(shop: string): { item: string; amount: number; name: string }[] {
  if (shop === 'T') {
    const all = [...catalog('T1'), ...catalog('T2')]
    return [
      'MED50',
      'MED75',
      'SCI',
      'ANTI',
      'VODKA',
      'ANABIO',
      'SUIT-JACK',
      'SUIT-STALK',
      'SUIT-MIL',
      'SUIT-SCI',
      'SUIT-EXO'
    ].map((item) => all.find((p) => p.item === item)!)
  }
  if (shop !== 'T1' && shop !== 'T2') return []
  const prices =
    shop === 'T1'
      ? { MED50: 300, MED75: 600, ANTI: 800, VODKA: 100, ANABIO: 1500 }
      : { MED50: 350, MED75: 650, SCI: 1500, ANTI: 350, VODKA: 120, ANABIO: 900 }
  return [
    ...Object.entries(prices).map(([item, amount]) => ({
      item,
      amount: amount as number,
      name: medicines[item as keyof typeof medicines]
    })),
    ...traderSuits[shop].map((k) => ({ item: 'SUIT-' + k, amount: suits[k].price, name: suits[k].name }))
  ]
}
export function quote(item: string, dur: number, discount: number) {
  if (
    !Object.hasOwn(suits, item) ||
    !Number.isInteger(dur) ||
    dur < 0 ||
    dur >= 100 ||
    ![0, 5, 10, 15].includes(discount)
  )
    return 0
  return repairPrice(item as Suit, dur, discount)
}
export function repairRequest(raw: string, event: string) {
  const [prefix, game, type, to, item, dur, discount, ...extra] = raw.trim().split(':')
  if (
    prefix !== 'MARS' ||
    game !== event ||
    type !== 'REPR' ||
    !to ||
    !item ||
    !dur ||
    !discount ||
    !/^[a-zA-Z0-9-]{1,96}$/.test(to) ||
    !/^\d{1,2}$/.test(dur) ||
    !/^\d{1,2}$/.test(discount) ||
    extra.length > 1 ||
    (extra.length === 1 && !extra[0]?.startsWith('name='))
  )
    return
  let call = ''
  if (extra[0] !== undefined) {
    try {
      call = displayCall(decodeURIComponent(extra[0].slice(5)))
    } catch {
      return
    }
    if (!call) return
  }
  const amount = quote(item, +dur, +discount)
  if (amount)
    return { kind: 'RPR', ...(call ? { call } : {}), to, item, amount, dur: +dur, discount: +discount }
  return undefined
}
export function validTrade(o: Operation) {
  if (o.kind === 'RPR')
    return (
      !!o.to &&
      !!o.item &&
      !!quote(o.item, o.dur!, o.discount!) &&
      (o.amount === 0 || o.amount === quote(o.item, o.dur!, o.discount!))
    )
  return o.kind === 'SALE' && catalog(o.shop!).some((g) => g.item === o.item && g.amount === o.amount)
}
export function purchase(s: FieldState, o: Operation) {
  if (s.dead || !validTrade(o) || s.balance < o.amount!) return ''
  if (o.kind === 'RPR') {
    if (!s.suit || s.suit.kind !== o.item || s.suit.dur === 100) return ''
    recordGear(s, 'Ремонт · міцність +' + +(100 - s.suit.dur).toFixed(1) + '%')
    s.suit = { ...s.suit, dur: 100 }
    s.repairs++
    return 'Ремонт'
  }
  const g = catalog(o.shop!).find((g) => g.item === o.item)!
  const ok = g.item.startsWith('SUIT-')
    ? equip(s, g.item.slice(5) as Suit)
    : medicine(s, g.item as keyof typeof medicines, true)
  return ok ? g.name : ''
}
