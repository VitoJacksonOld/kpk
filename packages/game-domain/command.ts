import { verify, party, displayCall, validPlayer, type Envelope, type Member } from './operations.ts'
import type { FieldState } from './fieldState.ts'
import type { Info } from '../contracts/package.ts'
import { factions, syncTradeAccess } from './roles.ts'
export const controls = (s: FieldState) => !!(s.leader || s.deputy)
export const deliveredCommands = ['DEP', 'KICK', 'ORD']
function dirty(s: FieldState, row: Member) {
  const changed = crypto.randomUUID()
  s.dispatchId = changed
  return { ...row, changed }
}
export function removeMember(s: FieldState, id: string, online: boolean) {
  if (!controls(s) || s.rosterTeam !== s.faction) return
  s.roster = online
    ? s.roster.map((m) => (m.id === id ? dirty(s, { ...m, removed: true }) : m))
    : s.roster.filter((m) => m.id !== id)
}
export const position = (a: unknown): a is [number, number] =>
  Array.isArray(a) && a.length === 2 && Array.from(a).every((n) => Number.isFinite(n) && n >= 0 && n <= 100)
export const kinds = ['DEP', 'KICK', 'ORD', 'MRK', 'FMP']
export const categories = ['Лут', 'Аномалія', 'Радіація', 'Мутант', 'Сховок', 'Небезпека', 'Ворог', 'Точка']
export function enroll(s: FieldState, m: Member, join = false) {
  const list = s.rosterTeam === s.faction ? s.roster : []
  const old = list.find((x) => x.id === m.id)
  if (old?.out && !join) return
  s.rosterTeam = s.faction
  s.roster = [
    dirty(s, {
      ...old,
      ...m,
      key: m.key || old?.key || '',
      call: m.call || old?.call || '',
      out: false,
      removed: false,
      ...(join || old?.rejoin !== undefined ? { rejoin: join || old?.rejoin === true } : {}),
      at: old?.at ?? Date.now()
    }),
    ...list.filter((x) => x !== old)
  ]
}
export async function commander(g: Info, b: Envelope, onlyLeader = false): Promise<boolean> {
  const grant = b.proof && (await verify(b.proof, g.id))
  if (
    !grant ||
    !factions.includes(b.team!) ||
    grant.team !== b.team ||
    grant.to !== b.from ||
    grant.key !== b.issuer
  )
    return false
  if (grant.kind === 'ROLE')
    return grant.item === 'lead' && (!!g.field?.training || grant.issuer === g.field?.authority)
  return !onlyLeader && grant.kind === 'DEP' && grant.item === 'on' && (await commander(g, grant, true))
}
export function validPayload(b: Envelope) {
  if (!factions.includes(b.team!)) return false
  if (b.kind === 'DEP' || b.kind === 'KICK')
    return (
      !!b.to &&
      validPlayer(b.to) &&
      typeof b.key === 'string' &&
      /^[A-Za-z0-9_-]{43}$/.test(b.key) &&
      Number.isSafeInteger(b.stamp) &&
      (b.kind === 'KICK' || ['on', 'off'].includes(b.item!))
    )
  if (b.kind === 'ORD')
    return (
      !b.to &&
      typeof b.item === 'string' &&
      b.item.trim().length > 0 &&
      b.item.length <= 160 &&
      (b.pos === undefined || position(b.pos))
    )
  return (
    !b.to &&
    Array.isArray(b.marks) &&
    b.marks.length > 0 &&
    b.marks.length <= 32 &&
    b.marks.every(
      (m) =>
        Array.isArray(m) &&
        m.length === 4 &&
        categories.includes(m[0]) &&
        position(m.slice(1, 3)) &&
        typeof m[3] === 'string' &&
        m[3].length <= 24
    )
  )
}
export function outgoing(s: FieldState, b: Envelope, code: string, call: string) {
  if (b.kind === 'JOIN') enroll(s, { id: b.to!, key: b.key || '', call, last: code }, true)
  if (b.kind === 'DEP' || b.kind === 'KICK')
    s.roster = s.roster.map((m) =>
      m.id === b.to
        ? dirty(s, { ...m, last: code, deputy: b.kind === 'DEP' && b.item === 'on', out: b.kind === 'KICK' })
        : m
    )
  if (b.kind === 'ORD' && b.pos) s.pins = [...s.pins, orderPin(b, s.id)]
  if (b.kind === 'ORD')
    s.sentOrders = [
      {
        id: b.op,
        team: b.team!,
        text: b.item!,
        ...(b.pos ? { pos: b.pos } : {}),
        by: s.id,
        at: Date.now(),
        code
      },
      ...s.sentOrders
    ].slice(0, 5)
}
function orderPin(b: Envelope, by: string) {
  if (!position(b.pos)) throw Error('Invalid order coordinates')
  return {
    name: 'Точка',
    type: 'Особисті',
    x: b.pos[0],
    y: b.pos[1],
    label: 'Наказ · ' + b.item!.slice(0, 15),
    order: b.op,
    by,
    ...(b.item !== undefined ? { description: b.item } : {})
  }
}
function updateMembership(s: FieldState, b: Envelope, raw: string) {
  if (s.leader || b.key !== s.publicKey || b.to !== s.id || b.stamp! <= s.deputyAt) return ''
  s.deputyAt = b.stamp!
  if (b.kind === 'KICK') {
    s.faction = 3
    s.deputy = ''
    syncTradeAccess(s)
    return 'Вас виключено з фракції · Вільні'
  }
  s.deputy = b.item === 'on' ? raw : ''
  syncTradeAccess(s)
  return s.deputy ? 'Ви заступник лідера' : 'Повноваження заступника знято'
}
export async function acceptCommand(s: FieldState, g: Info, b: Envelope, raw: string) {
  if (!validPayload(b) || b.team !== s.faction) return ''
  if (b.kind === 'MRK') {
    if (!controls(s)) return ''
    enroll(s, { id: b.from, call: displayCall(b.call), key: b.issuer })
  } else if (!(await commander(g, b, ['DEP', 'KICK'].includes(b.kind)))) return ''
  if (b.kind === 'DEP' || b.kind === 'KICK') {
    return updateMembership(s, b, raw)
  }
  const by = party(b.from, b.call)
  if (b.kind === 'ORD') {
    s.orders = [
      { id: b.op, team: s.faction, text: b.item!, by, at: Date.now(), ...(b.pos ? { pos: b.pos } : {}) },
      ...s.orders
    ]
    if (b.pos) s.pins = [...s.pins, orderPin(b, by)]
    return 'Наказ · ' + b.item
  }
  let count = 0
  for (const [name, x, y, label] of b.marks!) {
    const prev = s.pins.find((p) => p.source === b.from && p.x === x && p.y === y && p.name === name)
    if (prev) {
      s.pins = s.pins.map((p) => (p === prev ? { ...p, label } : p))
      continue
    }
    if (b.kind === 'FMP' && s.pins.some((p) => p.x === x && p.y === y && p.name === name)) continue
    s.pins = [...s.pins, { name, x, y, label, type: 'Особисті', by, source: b.from }]
    count++
  }
  return by + ' · Додано міток: ' + count
}
