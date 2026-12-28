import type { PlayerId, OperationId } from './identity.ts'
import { parse, object, numeric, array } from '../contracts/input.ts'
export const validPlayer = (id: string) => /^[a-zA-Z0-9-]{1,96}$/.test(id)
export function displayCall(value: unknown) {
  return typeof value === 'string' &&
    value.length <= 20 &&
    !/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(value)
    ? value.trim()
    : ''
}
export function party(id: string, call?: string) {
  const name = displayCall(call)
  return name ? name + ' · ' + id : id
}
export type Signer = { publicKey: string; secret: string }
export type Pin = {
  name: string
  x: number
  y: number
  type: string
  description?: string
  label?: string
  source?: string
  by?: string
  order?: string
}
export type Member = {
  id: string
  call: string
  key: string
  at?: number
  deputy?: boolean
  out?: boolean
  last?: string
  changed?: string
  removed?: boolean
  synced?: boolean
  rejoin?: boolean
}
export type Order = {
  id: string
  team: number
  text: string
  by: string
  at: number
  pos?: number[]
  code?: string
}
export type Operation = {
  release?: number
  pos?: number[]
  marks?: [string, number, number, string][]
  reusable?: boolean
  call?: string
  kind: string
  to?: string
  amount?: number
  item?: string
  shop?: string
  team?: number
  key?: string
  dur?: number
  discount?: number
  stamp?: number
  bill?: string
}
export type Envelope = Operation & { event: string; op: string; from: string; issuer: string; proof?: string }
export type Receipt = {
  amount: number
  time: number
  label: string
  code?: string
  op?: string
  status?: string
  date?: number
  peer?: string
}
export const accounts = () => ({
  contactNames: {} as Record<string, string>,
  contacts: [] as string[],
  priceLists: {} as Record<string, { name: string; amount: number }[]>,
  bills: [] as {
    op: string
    amount: number
    item: string
    code: string
    paidBy?: string
    payerCall?: string
  }[],
  mapVersion: 0,
  mapObjects: [] as import('./mapRevision.ts').Feature[],
  mapDraft: null as import('./mapRevision.ts').Feature[] | null,
  cardTimes: {} as Record<string, number>,
  sales: [] as { at: number; buyer: string; amount: number; item: string }[],
  till: { day: '', total: 0, count: 0 },
  pins: [] as Pin[],
  deputy: '',
  deputyAt: 0,
  roster: [] as Member[],
  rosterTeam: 0,
  orders: [] as Order[],
  sentOrders: [] as Order[],
  tracked: '',
  accepted: {} as Record<string, number>,
  steps: {} as Record<string, number>,
  copies: [] as string[],
  acquired: {} as Record<string, number>,
  read: [] as string[],
  heard: [] as string[],
  publicKey: '',
  given: 0,
  ledger: [] as Receipt[],
  pendingPayments: [] as Receipt[],
  lastCode: '',
  rejectQueue: [] as string[],
  revision: 0,
  configVersion: 0,
  localSchedule: false,
  refreshed: 0,
  rankCache: '',
  delivery: '',
  claims: [] as string[],
  rejected: [] as string[],
  dispatchId: '',
  outbox: [] as string[],
  leader: '',
  trader: '',
  suspendedTrader: '',
  faction: 0,
  repairs: 0,
  granted: {} as Record<string, number>,
  rolesAt: 0
})
export const validAmount = (n: unknown): n is number => Number.isSafeInteger(n) && Number(n) > 0
export const prefix = 'M5.'
export const encode = (bytes: ArrayBuffer) =>
  btoa(Array.from(new Uint8Array(bytes), (b) => String.fromCharCode(b)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
export const decode = (v: string) =>
  Uint8Array.from(atob(v.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
export async function keys() {
  const pair = (await crypto.subtle.generateKey({ name: 'Ed25519' }, true, [
    'sign',
    'verify'
  ])) as CryptoKeyPair
  return {
    publicKey: encode(await crypto.subtle.exportKey('raw', pair.publicKey)),
    secret: encode(await crypto.subtle.exportKey('pkcs8', pair.privateKey))
  }
}
export async function seal(body: Envelope, secret: string) {
  const key = await crypto.subtle.importKey('pkcs8', decode(secret), 'Ed25519', false, ['sign'])
  const bytes = new TextEncoder().encode(JSON.stringify(body))
  return prefix + encode(bytes.buffer) + '.' + encode(await crypto.subtle.sign('Ed25519', key, bytes))
}
export async function verify(
  raw: string,
  event: string,
  max = 4000
): Promise<(Envelope & { from: PlayerId; op: OperationId }) | null> {
  try {
    if (raw.length > max || !raw.startsWith(prefix)) return null
    const [, payload, signature, ...extra] = raw.split('.')
    if (!payload || !signature) return null
    const bytes = decode(payload),
      value = parse(new TextDecoder().decode(bytes))
    if (!validEnvelope(value)) return null
    const b = value
    if (
      extra.length ||
      b.event !== event ||
      typeof b.kind !== 'string' ||
      typeof b.issuer !== 'string' ||
      ![b.op, b.from, b.to ?? 'open'].every((v) => typeof v === 'string' && /^[a-zA-Z0-9-]{1,96}$/.test(v))
    )
      return null
    const key = await crypto.subtle.importKey('raw', decode(b.issuer), 'Ed25519', false, ['verify'])
    return (await crypto.subtle.verify('Ed25519', key, decode(signature), bytes))
      ? (b as Envelope & { from: PlayerId; op: OperationId })
      : null
  } catch {
    return null
  }
}

function validEnvelope(value: unknown): value is Envelope {
  if (!object(value)) return false
  const { event, op, from, kind, issuer, pos, marks, reusable } = value
  return (
    [event, op, from, kind, issuer].every((v) => typeof v === 'string') &&
    ['to', 'item', 'shop', 'key', 'bill', 'call', 'proof'].every(
      (k) => value[k] === undefined || typeof value[k] === 'string'
    ) &&
    ['amount', 'team', 'stamp', 'release', 'discount', 'dur'].every(
      (k) => value[k] === undefined || numeric(value[k])
    ) &&
    (reusable === undefined || typeof reusable === 'boolean') &&
    (pos === undefined || (array(pos) && pos.every(numeric))) &&
    (marks === undefined ||
      (array(marks) &&
        marks.every(
          (row) =>
            array(row) &&
            row.length === 4 &&
            typeof row[0] === 'string' &&
            numeric(row[1]) &&
            numeric(row[2]) &&
            typeof row[3] === 'string'
        )))
  )
}
