import { delivery, canApply } from './identity.ts'
import { acceptMap } from './mapRevision.ts'
import { commander, kinds, outgoing, validPayload, acceptCommand, deliveredCommands } from './command.ts'
import { redeemCard } from './cards.ts'
import { checkpoint, records } from './missions.ts'
import { log, teams } from './fieldState.ts'
import { command, factions, syncTradeAccess } from './roles.ts'
import { purchase, validTrade } from './trade.ts'
import type { FieldState } from './fieldState.ts'
import {
  displayCall,
  party,
  validPlayer,
  validAmount,
  verify,
  seal,
  type Operation,
  type Envelope
} from './operations.ts'
import type { Info } from '../contracts/package.ts'
export type { Signer } from './operations.ts'
import type { Signer } from './operations.ts'
function contact(s: FieldState, id: string, call?: string) {
  s.contacts = [id, ...s.contacts.filter((other) => other !== id)].slice(0, 6)
  s.contactNames = Object.fromEntries(
    s.contacts.map((key) => [key, (id === key && displayCall(call)) || s.contactNames?.[key] || ''])
  )
}
export async function readBill(s: FieldState, event: string, raw: string) {
  const b = await verify(raw, event)
  if (
    b?.kind !== 'BILL' ||
    b.from === s.id ||
    !validAmount(b.amount) ||
    typeof b.item !== 'string' ||
    !b.item.trim() ||
    raw.length > 2850 ||
    s.used.includes('BILL:' + b.from + ':' + b.op)
  )
    return null
  return b
}
export function post(s: FieldState, amount: number, label: string) {
  if (!Number.isSafeInteger(amount) || s.balance + amount < 0 || !Number.isSafeInteger(s.balance + amount))
    throw Error('Недостатньо коштів або некоректна сума')
  s.balance += amount
  if (amount > 0) s.earned += amount
  const evicted = s.ledger[19]
  if (evicted?.code && evicted.status !== 'Застосовано') s.pendingPayments = [evicted, ...s.pendingPayments]
  const entry: FieldState['ledger'][number] = { time: s.time, date: Date.now(), amount, label }
  s.ledger = [entry, ...s.ledger].slice(0, 20)
  return entry
}
export async function authorized(g: Info, b: Envelope, role: string) {
  if (role === 'lead') return commander(g, b)
  if (
    role === 'trader' &&
    g.field?.authority &&
    b.issuer === g.field.authority &&
    ['QRWD', 'RPR', 'SALE'].includes(b.kind)
  )
    return true
  if (!b.proof) return false
  const grant = await verify(b.proof, g.id)
  return (
    !!grant &&
    grant.kind === 'ROLE' &&
    (grant.item === role || (role === 'trader' && grant.item === 'lead' && grant.team === 7)) &&
    grant.to === b.from &&
    grant.key === b.issuer &&
    (grant.issuer === g.field?.authority || !!g.field?.training)
  )
}
function recordIssue(s: FieldState, g: Info, o: Operation, b: Envelope, code: string, recipientCall: string) {
  // Leave room for the signed payment's recipient and bill reference.
  if (o.kind === 'BILL' && code.length > 2200)
    throw Error('Чек завеликий для QR. Розділіть товари на два чеки.')
  if ((kinds.includes(o.kind) || o.kind === 'PAY') && code.length > 2850) throw Error('Забагато даних для QR')
  outgoing(s, b, code, recipientCall)
  if (o.kind === 'BILL') {
    s.bills = [{ op: b.op, amount: o.amount!, item: o.item!, code }, ...s.bills]
  }
  if (o.kind === 'PAY') {
    const entry = post(s, -o.amount!, 'Переказ · ' + (o.to ? party(o.to, recipientCall) : 'QR'))
    entry.code = code
    entry.op = b.op
    entry.status = o.to && g.field?.service ? 'У черзі' : 'QR · отримання невідоме'
    if (o.to !== undefined) entry.peer = o.to
    if (o.to) contact(s, o.to, recipientCall)
    if (b.bill) {
      s.used = [...s.used, 'BILL:' + b.to + ':' + b.bill]
      entry.label = 'Рахунок · ' + b.item + ' · ' + party(b.to!, recipientCall)
    } else s.given += o.amount!
    log(s, entry.label + ' · −' + o.amount + ' ₴', 'PAY', b.op)
  }
  s.lastCode = code
  if (
    g.field?.service &&
    !g.field.training &&
    ['PAY', 'ROLE', 'HEAL', 'ACH', 'REV', ...deliveredCommands].includes(o.kind)
  ) {
    s.dispatchId = b.op
    s.outbox = [...s.outbox, code]
  }
  return code
}
export async function issue(s: FieldState, g: Info, o: Operation, key: Signer, recipientCall = '') {
  if (s.dead) throw Error('Спочатку відродіться')
  const b: Envelope = { ...o, event: g.id, op: crypto.randomUUID(), from: s.id, issuer: key.publicKey }
  if (['ROLE', 'REV', 'HEAL', 'ACH'].includes(o.kind)) {
    function checkOrganizer() {
      if (!o.to || !o.key || (!g.field?.training && key.publicKey !== g.field?.authority))
        throw Error('Потрібні ключ організатора та ID')
      b.stamp = Date.now()
    }
    checkOrganizer()
  } else if (o.kind === 'JOIN') {
    function checkInvite() {
      if (!o.to || o.to === s.id || !validPlayer(o.to)) throw Error('Потрібен коректний ID іншого гравця')
      b.proof = s.leader || s.deputy
    }
    checkInvite()
    const canInvite = () => !!o.to && factions.includes(o.team!)
    if (!canInvite() || !(await authorized(g, b, 'lead'))) throw Error('Лише для лідера')
  } else if (kinds.includes(o.kind)) {
    function prepareFaction() {
      const admin = ['DEP', 'KICK'].includes(o.kind)
      if (admin) {
        b.stamp = Date.now()
        if (
          s.rosterTeam !== s.faction ||
          !s.roster.some((m) => !m.removed && !m.out && m.id === o.to && m.key === o.key)
        )
          throw Error('Перевірте учасника')
      }
      if (o.kind !== 'MRK') b.proof = s.leader || s.deputy
      return admin
    }
    const admin = prepareFaction()
    const matchesFaction = () => s.faction === b.team && validPayload(b)
    if (!matchesFaction() || (o.kind !== 'MRK' && !(await commander(g, b, admin))))
      throw Error('Перевірте фракцію, повноваження та дані')
  } else if (o.kind === 'BILL') {
    function checkBill() {
      if (
        !validAmount(o.amount) ||
        !o.item?.trim() ||
        (o.shop &&
          ((!s.trader && key.publicKey !== g.field?.authority) || !['T', 'T1', 'T2'].includes(o.shop)))
      )
        throw Error('Перевірте рахунок')
    }
    checkBill()
  } else if (o.kind === 'PAY') {
    if (o.bill !== undefined) {
      const request = await readBill(s, g.id, o.bill)
      function linkBill() {
        if (!request || request.from !== o.to || request.amount !== o.amount)
          throw Error('Рахунок недійсний або вже сплачений')
        b.bill = request.op
        if (request.item !== undefined) b.item = request.item
        else delete b.item
      }
      linkBill()
    }
    function checkTransfer() {
      if (
        !validAmount(o.amount) ||
        o.to === s.id ||
        o.amount > s.balance ||
        (o.to !== undefined && !/^[a-zA-Z0-9-]{1,96}$/.test(o.to))
      )
        throw Error('Перевірте суму та отримувача')
    }
    checkTransfer()
  } else if (o.kind === 'COPY') {
    function checkCopy() {
      const record = records(g).find((r) => r.id === o.item)
      if (!record || !(s.notes.includes(record.code) || s.copies.includes(record.id)))
        throw Error('Спочатку відкрийте матеріал')
    }
    checkCopy()
  } else if (o.kind === 'HAND') {
    function checkMission() {
      const m = g.field?.missions?.find((m) => m.id === o.item)
      if (!m || s.steps[m.id] !== m.steps.length - 1) throw Error('Етап не завершено')
    }
    checkMission()
  } else if (o.kind === 'QRWD' || validTrade(o)) {
    const requiresProof = () => key.publicKey !== g.field?.authority
    if (requiresProof()) b.proof = s.trader
    if (!(await authorized(g, b, 'trader'))) throw Error('Лише для торговця')
  } else throw Error('Доступ заборонено')
  const code = await seal(b, key.secret)
  return recordIssue(s, g, o, b, code, recipientCall)
}
export async function receiveScan(s: FieldState, g: Info, raw: string) {
  if (s.dead) {
    const envelope = await verify(raw, g.id)
    if (!envelope || !['CARD', 'HEAL', 'REV', 'ACH', 'ROLE'].includes(envelope.kind))
      return 'Потрібна аптечка для реанімації або команда організатора'
  }
  return receive(s, g, raw)
}
function receiveReward(s: FieldState, g: Info, b: Envelope, raw: string) {
  const m = g.field?.missions?.find(
    (m) => m.id === b.item && (m.shop === b.shop || (b.shop === 'T' && !g.field?.splitShops))
  )
  if (!m) {
    const expected = g.field?.missions?.find((m) => m.id === b.item)
    return expected ? 'Здайте завдання у ' + expected.shop : 'Невідоме завдання'
  }
  if (s.steps[m.id] === undefined) return 'Спочатку отримайте завдання'
  if (s.steps[m.id] === m.steps.length) return 'Нагороду вже отримано'
  if (s.steps[m.id] !== m.steps.length - 1) return 'Спочатку завершіть усі етапи'
  post(s, m.reward, m.title)
  s.completed = [...s.completed, m.id]
  s.steps = { ...s.steps, [m.id]: m.steps.length }
  const message = m.title + ' · +' + m.reward + ' ₴' + (m.prop ? ' · Заберіть у торговця: ' + m.prop : '')
  return recordDelivery(s, g, b, raw, message)
}
async function receivePayment(s: FieldState, g: Info, b: Envelope, raw: string, amount: number) {
  const invoice = s.bills.find((row) => row.op === b.bill)
  if (b.bill !== undefined && (!invoice || b.to !== s.id || amount !== invoice.amount))
    return 'Рахунок не знайдено або сума не збігається'
  const entry = post(s, amount, 'Від ' + party(b.from, b.call) + (invoice ? ' · ' + invoice.item : ''))
  entry.peer = b.from
  entry.op = b.op
  // Receiving a payment must not displace a recent payee.
  s.contactNames = Object.fromEntries(
    [b.from, ...s.contacts.filter((id) => id !== b.from)].map((id) => [
      id,
      (id === b.from && displayCall(b.call)) || s.contactNames?.[id] || ''
    ])
  )
  if (invoice) {
    // A distinct offline payer may already have debited another phone.
    // Keep the original fulfillment and reconcile each signed transfer once.
    if (!invoice.paidBy)
      s.bills = s.bills.map((row) =>
        row === invoice ? { ...row, paidBy: b.from, payerCall: displayCall(b.call) } : row
      )
    else entry.label += ' · Додаткова оплата'
    // A shop bill can settle after the organizer signs out.
    if ((await verify(invoice.code, g.id))?.shop) {
      s.sales = [
        { at: Date.now(), buyer: party(b.from, b.call), item: invoice.item, amount: amount },
        ...s.sales
      ].slice(0, 30)
      const day = new Date().toDateString()
      const till = s.till.day === day ? s.till : { count: 0, total: 0 }
      s.till = { day, total: till.total + amount, count: till.count + 1 }
    }
  }
  const message =
    'Зараховано ' +
    amount +
    ' ₴ · Від ' +
    party(b.from, b.call) +
    (invoice?.paidBy ? ' · Додаткова оплата вже закритого рахунку' : '')
  return recordDelivery(s, g, b, raw, message)
}
function joinFaction(s: FieldState, g: Info, b: Envelope, raw: string) {
  if (b.key && b.key !== s.publicKey) return 'Запрошення для іншого КПК'
  if (s.faction === b.team) return 'Ви вже у цій фракції'
  const old = teams[s.faction]
  s.faction = b.team!
  s.deputy = ''
  syncTradeAccess(s)
  const story = g.field?.missions?.find((m) => m.teams?.includes(s.faction) || m.team === s.faction)
  const grant =
    story && s.steps[story.id] === undefined ? checkpoint(s, g, 'MARS:' + g.id + ':QST:' + story.id) : ''
  const message =
    'Вступ підтверджено · ' +
    (old ? old + ' → ' : '') +
    teams[b.team!] +
    ' · Відродження · ' +
    teams[[0, 5, 6][b.team!] ?? b.team!] +
    (grant ? ' · ' + grant : '')
  return recordDelivery(s, g, b, raw, message)
}
function recordDelivery(s: FieldState, g: Info, b: Envelope, raw: string, message: string) {
  log(
    s,
    message,
    b.kind,
    b.op,
    b.kind === 'REV' || b.kind === 'HEAL' ? { vitals: ['hp', 'dose'] } : undefined
  )
  if (
    (!kinds.includes(b.kind) || deliveredCommands.includes(b.kind)) &&
    g.field?.service &&
    !g.field.training
  )
    s.claims = [...s.claims, raw]
  s.used = [...s.used, b.op]
  return message
}
function receiveCopy(s: FieldState, g: Info, b: Envelope) {
  const n = records(g).find((n) => n.id === b.item)
  if (!n) return 'Невідомий матеріал'
  if (s.notes.includes(n.code) || s.copies.includes(n.id)) return 'Уже в журналі'
  s.copies = [...s.copies, n.id]
  s.acquired = { ...s.acquired, [n.id]: Date.now() }
  s.used = [...s.used, b.op]
  log(s, 'Від гравця · ' + n.title)
  return 'Від гравця · ' + n.title
}
export async function receive(s: FieldState, g: Info, raw: string) {
  const b = await verify(raw, g.id)
  if (b?.kind === 'MAP') return acceptMap(s, g, b)
  if (b?.kind === 'CARD') return redeemCard(s, g, b)
  if (!b || !canApply[delivery(s, b.from, b.op, b.to)]) return 'Код недійсний, чужий або вже використаний'
  if (b.kind === 'COPY') {
    return receiveCopy(s, g, b)
  }
  if (b.kind === 'HAND') return 'Відкрийте Торгівлю · Здача завдання'
  let message = ''
  if (
    ['ROLE', 'HEAL', 'ACH', 'REV'].includes(b.kind) &&
    (g.field?.training || b.issuer === g.field?.authority)
  ) {
    message = command(s, b, raw)
    if (!message) return 'Перевірте роль, стан та отримувача'
  } else if (s.dead && b.kind !== 'PAY') return 'Спочатку відродіться'
  else if (kinds.includes(b.kind)) {
    message = await acceptCommand(s, g, b, raw)
    if (!message) return 'Перевірте фракцію, отримувача та повноваження'
  } else return acceptExchange(s, g, b, raw)
  return recordDelivery(s, g, b, raw, message)
}
async function acceptExchange(s: FieldState, g: Info, b: Envelope, raw: string) {
  let message = ''
  if (
    b.kind === 'JOIN' &&
    b.to &&
    !s.leader &&
    factions.includes(b.team!) &&
    (await authorized(g, b, 'lead'))
  ) {
    return joinFaction(s, g, b, raw)
  } else if (b.kind === 'PAY' && validAmount(b.amount)) {
    return receivePayment(s, g, b, raw, b.amount)
  } else if (b.kind === 'QRWD' && b.to && (await authorized(g, b, 'trader'))) {
    return receiveReward(s, g, b, raw)
  } else if (validTrade(b) && (await authorized(g, b, 'trader'))) {
    const name = purchase(s, b)
    if (!name) return 'Перевірте кошти та спорядження'
    if (b.amount) post(s, -b.amount, name)
    message = name + ' · сплачено ' + b.amount + ' ₴'
  } else return 'Код не прийнято'
  return recordDelivery(s, g, b, raw, message)
}
