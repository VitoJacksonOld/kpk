import { authorized } from '../../packages/game-domain/exchange.ts'
import {
  audience,
  commandProof,
  currentCommand,
  recipient,
  rosterCommand,
  updateRoster
} from './factions.mjs'
import { DatabaseSync } from 'node:sqlite'
import { createServer } from 'node:http'
import { verify, validAmount } from '../../packages/game-domain/operations.ts'
import { score } from '../../packages/game-domain/results.ts'
import { validSchedule, validThresholds } from '../../packages/game-domain/emissions.ts'
import { mapFeatures } from '../../packages/game-domain/mapRevision.ts'
import { suits } from '../../packages/game-domain/fieldState.ts'
const organizerCommand = (kind) => ['HEAL', 'REV', 'ACH', 'ROLE'].includes(kind)
// Retain audit records and QR claims independently of the network delivery window.
function limitCommands(ops, now) {
  const counts = new Map()
  for (let i = ops.length - 1; i >= 0; i--) {
    const op = ops[i]
    if (!organizerCommand(op.kind) || !['queued', 'delivered'].includes(op.status)) continue
    const count = counts.get(op.to) ?? 0
    if (now - (op.issued ?? op.time) >= 12 * 3600000) op.status = 'expired'
    else if (count >= 10) op.status = 'superseded'
    else counts.set(op.to, count + 1)
  }
}
const check = (ok, reason = 'invalid') => {
  if (!ok) throw Error(reason)
}
const id = (v) => typeof v === 'string' && /^[A-Za-z0-9-]{1,96}$/.test(v)
const key = (v) => typeof v === 'string' && /^[\w-]{43}$/.test(v)
const natural = (v) => Number.isSafeInteger(v) && v >= 0 && v < 1e14
function snapshot(d) {
  const values = {}
  for (const k of [
    'alive',
    'deaths',
    'stormDeaths',
    'survived',
    'quests',
    'ach',
    'notes',
    'earned',
    'rescues',
    'balance',
    'team',
    'revision',
    'release',
    'stamp'
  ]) {
    check(natural(d[k]))
    values[k] = d[k]
  }
  check(
    d.stormDeaths <= d.deaths &&
      d.ach <= 35 &&
      d.team >= 1 &&
      d.team <= 7 &&
      typeof d.call === 'string' &&
      d.call.length <= 128
  )
  if (d.suit != null) {
    check(typeof d.suit === 'string' && Object.hasOwn(suits, d.suit))
    values.suit = d.suit
  }
  return { ...values, call: d.call, final: d.final === true, received: Date.now() }
}
export function standings(players, who) {
  const rows = players
    .filter((p) => p.data)
    .map(({ player, data }) => ({ player, call: data.call, points: score(data) }))
    .sort((a, b) => b.points - a.points || a.player.localeCompare(b.player))
  let rank = 0
  const list = rows.map((r, i) => {
    if (!i || rows[i - 1].points !== r.points) rank = i + 1
    return { ...r, rank }
  })
  return { top: list.slice(0, 20), total: list.length, own: list.find((r) => r.player === who) ?? null }
}
async function lookup({ load }, event, raw) {
  const b = await verify(raw, event)
  check(b?.kind === 'LOOKUP' && id(b.to) && natural(b.stamp) && Math.abs(Date.now() - b.stamp) <= 120000)
  const e = load(event)
  check(b.issuer === e.authority && (!e.expires || e.expires > Date.now()))
  check(b.release === (e.release ?? e.config?.release ?? 1))
  const p = e.players.find((row) => row.player === b.to)
  check(p && !p.disabled && !p.data?.final)
  return { op: b.op, id: p.player, key: p.issuer, call: p.data?.call ?? '' }
}
async function publish({ load, save, transaction, manage }, event, raw) {
  const b = await verify(raw, event, 65536)
  if (b?.kind === 'MAP') {
    return transaction(() => {
      const e = load(event)
      check(b.issuer === e.authority && (!e.expires || e.expires > Date.now()))
      check(b.release === (e.release ?? e.config?.release ?? 1))
      check(!b.to && b.from === 'organizer' && validAmount(b.stamp) && mapFeatures(b))
      if (raw !== e.map?.raw) {
        check(b.stamp > (e.map?.stamp ?? 0), 'stale')
        e.map = { raw, stamp: b.stamp, release: b.release }
        e.audit.push({ action: 'map', stamp: b.stamp, time: Date.now() })
        save(event, e)
      }
      return { stamp: b.stamp, op: b.op }
    })
  }
  check(b?.kind === 'CONFIG')
  const cfg = JSON.parse(b.item)
  return transaction(() => {
    const e = load(event)
    check(b.issuer === e.authority && (!e.expires || e.expires > Date.now()))
    check(cfg.release === (e.release ?? e.config?.release ?? 1))
    check(cfg.version === (e.config?.version ?? 0) + 1 || cfg.version === e.config?.version)
    manage(event, 'publish', cfg)
    return load(event).config
  })
}
async function sync({ load, save, transaction }, event, raw) {
  const b = await verify(raw, event, 524288)
  check(b?.kind === 'SYNC' && id(b.session), 'signature')
  const { from, session, issuer } = b
  const d = snapshot(b.data)
  const codes = [b.sent, b.claims, b.reject].flat()
  check(codes.length <= 100 && [b.sent, b.claims, b.reject].every(Array.isArray))
  const bodies = await Promise.all(codes.map((code) => verify(code, event)))
  const authority = load(event).authority
  const game = { id: event, field: { authority } }
  const factionProofs = await Promise.all(bodies.map((o) => commandProof(game, o)))
  const rosterProof =
    b.proof &&
    (await commandProof(
      game,
      {
        proof: b.proof,
        from,
        issuer,
        team: d.team
      },
      true
    ))
  const proofs = await Promise.all(
    bodies.map((o) =>
      o && ['SALE', 'RPR', 'JOIN', 'QRWD'].includes(o.kind)
        ? authorized({ id: event, field: { authority } }, o, o.kind === 'JOIN' ? 'lead' : 'trader')
        : false
    )
  )
  return transaction(() => {
    const e = load(event),
      p = e.players.find((p) => p.player === from)
    check(p && !p.disabled && p.issuer === issuer && p.session === session, 'identity')
    applySnapshot(p, d)

    const issues = [],
      retry = []
    const roster = updateRoster(e, b, rosterProof)
    if (b.proof && !roster) issues.push('identity')
    processBatch({ bodies, b, e, factionProofs, codes, from, d, p, proofs, issues, retry })

    limitCommands(e.ops, Date.now())
    const inbox = collectInbox(e, p, from)

    const status = e.ops
      .filter((o) => o.from === from || o.claims.some((c) => c.player === from))
      .filter(
        (o, i, all) =>
          i >= all.length - 20 || o.kind === 'PAY' || o.status === 'disputed' || o.status === 'review'
      )
      .map(({ id, status, kind, amount, to }) => ({ id, status, kind, amount, to }))
    save(event, e)
    return {
      roster,
      inbox,
      status,
      issues,
      retry,
      revision: p.data.revision,
      final: p.data.final,
      config: e.config,
      map: e.map?.release === d.release && e.map.stamp > (b.data.mapVersion ?? 0) ? e.map.raw : undefined,
      ranking: standings(e.players, from)
    }
  })
}
function collectInbox(e, p, from) {
  const inbox = []
  // A dead player defers faction commands until revival. Never strand the
  // organizer's revive behind a full page of those unacknowledged orders.
  const priority = (op) => (organizerCommand(op.kind) ? 0 : op.kind === 'PAY' ? 1 : 2)
  for (const op of [...e.ops].sort((a, b) => priority(a) - priority(b))) {
    if (op.kind === 'ORD') {
      deliverOrder(op, p, inbox, e, from)

      continue
    }
    if (
      !['PAY', 'ROLE', 'HEAL', 'REV', 'ACH', 'DEP', 'KICK'].includes(op.kind) ||
      op.to !== from ||
      !['queued', 'delivered'].includes(op.status) ||
      inbox.length >= 20
    )
      continue
    if (
      ['PAY', 'DEP', 'KICK'].includes(op.kind) &&
      !e.players.some((x) => x.player === op.from && !x.disabled && x.issuer === op.issuer)
    ) {
      op.status = 'review'
      continue
    }
    if (e.expires && e.expires < Date.now()) {
      op.status = 'expired'
      continue
    }
    if (p.data.final) {
      op.status = 'closed'
      continue
    }
    op.status = 'delivered'
    inbox.push(op.code)
  }
  return inbox
}
function deliverOrder(op, p, inbox, e, from) {
  if (
    op.published &&
    op.team === p.data.team &&
    !p.data.final &&
    inbox.length < 20 &&
    (!e.expires || e.expires > Date.now()) &&
    op.recipients.includes(from) &&
    !op.claims.some((c) => c.player === from) &&
    recipient(e, op, p) &&
    e.players.some((x) => x.player === op.from && !x.disabled && x.issuer === op.issuer)
  ) {
    inbox.push(op.code)
    op.status = 'delivered'
  }
  if (
    op.published &&
    op.recipients.length &&
    op.recipients.every((id) => op.claims.some((c) => c.player === id))
  )
    op.status = 'applied'
}
function processBatch({ bodies, b, e, factionProofs, codes, from, d, p, proofs, issues, retry }) {
  for (const [i, o] of bodies.entries()) {
    const sent = i < b.sent.length,
      rejected = i >= b.sent.length + b.claims.length
    const admin = organizerCommand(o?.kind)
    const payer = e.players.find((x) => x.player === o?.from)
    let op = e.ops.find((r) => r.id === o?.op)
    const faction = factionProofs[i]
    const { priorDelivery, factionAllowed } = checkFactionDelivery({
      sent,
      faction,
      op,
      codes,
      i,
      from,
      o,
      e,
      d,
      p
    })

    const valid = validOperation({ o, priorDelivery, admin, e, sent, proofs, i, payer, factionAllowed })

    if (!valid || (sent ? o.from !== from : o.to && o.to !== from) || o.from === o.to) {
      issues.push('identity')
      // A superseded role cannot regain authority by resending this operation.
      if (
        !faction ||
        !e.ops.some(
          (x) => x.to === from && x.stamp > faction.grant.stamp && ['ROLE', 'DEP', 'KICK'].includes(x.kind)
        )
      )
        retry.push(i)
      continue
    }
    if (op && op.code !== codes[i]) {
      issues.push('conflict')
      retry.push(i)
      continue
    }
    op = registerOperation({ e, op, o, codes, i, admin })

    recordClaim({ sent, o, op, e, from, rejected, issues })
  }
}
function recordClaim({ sent, o, op, e, from, rejected, issues }) {
  if (sent && o.kind === 'ORD' && !op.published) {
    op.recipients = audience(e, o)
    op.published = true
  }
  if (!sent) {
    const previous = op.claims.find((c) => c.player === from)
    if (!previous)
      op.claims.push({ player: from, time: Date.now(), status: rejected ? 'rejected' : 'applied' })
    if (op.kind !== 'ORD') op.status = op.claims.length > 1 ? 'disputed' : op.claims[0].status
    if (op.status === 'disputed') issues.push('disputed')
  }
}
function registerOperation({ e, op, o, codes, i, admin }) {
  if (!op) {
    op = {
      id: o.op,
      code: codes[i],
      kind: o.kind,
      to: o.to,
      from: o.from,
      issuer: o.issuer,
      team: o.team,
      stamp: o.stamp,
      item: o.kind === 'ROLE' || o.kind === 'DEP' ? o.item : undefined,
      recipients: o.kind === 'ORD' ? [] : undefined,
      amount: o.amount,
      currency: 'UAH',
      time: Date.now(),
      ...(admin && natural(o.stamp) ? { issued: Math.min(Date.now(), o.stamp) } : {}),
      status:
        e.expires && e.expires < Date.now()
          ? 'expired'
          : e.players.find((x) => x.player === o.to)?.data?.final
            ? 'closed'
            : 'queued',
      claims: []
    }
    e.ops.push(op)
    if (op.status === 'queued' && ['DEP', 'KICK'].includes(op.kind)) rosterCommand(e, op)
  }
  return op
}
function validOperation({ o, priorDelivery, admin, e, sent, proofs, i, payer, factionAllowed }) {
  const valid =
    o &&
    (priorDelivery ||
      (admin && o.issuer === e.authority && o.to) ||
      (!sent && o.issuer === e.authority && proofs[i] && ['SALE', 'RPR', 'QRWD'].includes(o.kind)) ||
      (payer &&
        !payer.disabled &&
        payer.issuer === o.issuer &&
        ((o.kind === 'PAY' && validAmount(o.amount)) || proofs[i] || factionAllowed)))
  return valid
}
function checkFactionDelivery({ sent, faction, op, codes, i, from, o, e, d, p }) {
  const priorDelivery =
    !sent && faction && op && op.code === codes[i] && (op.to === from || op.recipients?.includes(from))
  const target = faction && o.to && e.players.find((x) => x.player === o.to)
  const factionAllowed =
    faction &&
    currentCommand(e, faction) &&
    (!sent || (o.team === d.team && p.data.team === d.team)) &&
    (!target || (!target.disabled && target.issuer === o.key))
  return { priorDelivery, factionAllowed }
}
function applySnapshot(p, d) {
  if (!p.data || (!p.data.final && d.revision > p.data.revision)) {
    if (p.data)
      check(
        ['deaths', 'stormDeaths', 'earned', 'ach', 'quests', 'notes', 'alive', 'survived', 'rescues'].every(
          (k) => d[k] >= p.data[k]
        ),
        'restore conflict'
      )
    p.data = d
  }
  if (p.data.final && d.final && p.data.revision !== d.revision) throw Error('conflicting final')
}
function managePlayer(e, action, input) {
  const { player, session, issuer } = input
  const old = e.players.find((p) => p.player === player)
  if (action === 'disable') {
    check(old)
    old.disabled = true
  } else {
    check(id(player) && id(session) && key(issuer) && issuer !== e.authority)
    check(!e.players.some((p) => p.issuer === issuer || p.session === session))
    if (action === 'enroll') {
      check(!old)
      e.players.push({ player, session, issuer })
    } else {
      check(action === 'replace' && old?.disabled && !old.data?.final)
      Object.assign(old, { session, issuer, disabled: false })
    }
  }
}
export function events(path) {
  const db = new DatabaseSync(path)
  db.exec('CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, record TEXT NOT NULL)')
  function load(event) {
    check(id(event))
    const row = db.prepare('SELECT record FROM events WHERE id=?').get(event)
    check(row, 'event')
    return JSON.parse(row.record)
  }
  function save(event, data) {
    db.prepare('INSERT OR REPLACE INTO events VALUES(?,?)').run(event, JSON.stringify(data))
  }
  function transaction(work) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = work()
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  function manage(event, action, input) {
    check(id(event))
    if (action === 'create') {
      check(!input.expires || natural(input.expires))
      check(key(input.authority) && !db.prepare('SELECT 1 FROM events WHERE id=?').get(event))
      save(event, {
        release: input.release,
        expires: input.expires,
        authority: input.authority,
        players: [],
        ops: [],
        audit: [],
        config: null
      })
      return
    }
    const e = load(event)
    if (action === 'results') return e
    if (action === 'review') {
      const op = e.ops.find((o) => o.id === input.id)
      check(op && typeof input.note === 'string' && input.note.trim().length > 0 && input.note.length <= 500)
      op.review = { note: input.note, time: Date.now() }
    } else if (action === 'publish') {
      check(
        validSchedule(input.schedule) &&
          validThresholds(input.thresholds) &&
          input.clock === 'local' &&
          validAmount(input.version) &&
          validAmount(input.release)
      )
      if (JSON.stringify(input) === JSON.stringify(e.config)) return e.config
      check(input.version > (e.config?.version ?? 0), 'stale')
      e.config = input
    } else {
      managePlayer(e, action, input)
    }
    e.audit.push({ action, input, time: Date.now() })
    save(event, e)
    return e.config
  }

  return {
    close: () => db.close(),
    sync: sync.bind(null, { load, save, transaction }),
    publish: publish.bind(null, { load, save, transaction, manage }),
    lookup: lookup.bind(null, { load }),
    manage: (...args) => transaction(() => manage(...args))
  }
}
export function http(service, origin) {
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Access-Control-Allow-Methods', 'POST')
    if (req.method === 'OPTIONS') {
      res.writeHead(204)
      return res.end()
    }
    try {
      check(req.method === 'POST' && /^\/[a-zA-Z0-9-]+(?:\/(?:publish|lookup))?$/.test(req.url))
      let raw = ''
      for await (const chunk of req) {
        raw += chunk
        check(raw.length <= 524288)
      }
      const [, event, action] = req.url.split('/')
      const data = await service[action ?? 'sync'](event, raw)
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(data))
    } catch {
      res.writeHead(400)
      res.end('Rejected')
    }
  })
}
