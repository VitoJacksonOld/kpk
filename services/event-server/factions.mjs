import { commander, validPayload, deliveredCommands } from '../../packages/game-domain/command.ts'
import { verify, displayCall } from '../../packages/game-domain/operations.ts'

// A session signs its sync request, but its self-reported team alone grants no authority.
export async function commandProof(game, b, roster = false) {
  if (!b || (!roster && (!deliveredCommands.includes(b.kind) || !validPayload(b)))) return null
  if (!(await commander(game, b, !roster && b.kind !== 'ORD'))) return null
  const grant = await verify(b.proof, game.id)
  const lead = grant.kind === 'DEP' ? await verify(grant.proof, game.id) : grant
  return { lead, grant }
}

export function currentCommand(e, proof) {
  if (!proof) return false
  const { lead, grant } = proof
  for (const b of [lead, grant]) {
    const player = e.players.find((p) => p.player === b.to && p.issuer === b.key)
    if (!player || player.disabled || player.data?.final) return false
    if (
      e.ops.some(
        (o) =>
          o.to === b.to &&
          o.stamp > b.stamp &&
          ((o.kind === 'ROLE' && o.item !== 'trader') ||
            (b.kind === 'DEP' && (o.kind === 'KICK' || o.kind === 'DEP')))
      )
    )
      return false
  }
  return true
}

function applyRosterEdits(e, b, rows, writer) {
  const edits = []
  for (const m of b.changes) {
    if (
      !m ||
      typeof m.id !== 'string' ||
      !/^[A-Za-z0-9-]{1,96}$/.test(m.id) ||
      typeof m.key !== 'string' ||
      (m.key && !/^[\w-]{43}$/.test(m.key))
    )
      throw Error('roster')
    const edit = m.id + ':' + (m.changed || 'legacy')
    edits.push(edit)
    if (writer.rosterEdits?.includes(edit)) continue
    const existing = rows.find((row) => row.id === m.id)
    const enrolled = e.players.find((p) => p.player === m.id)
    if (m.removed) {
      if (existing) rows.splice(rows.indexOf(existing), 1)
      continue
    }
    const row = existing ?? { id: m.id }
    row.key = enrolled?.issuer ?? m.key
    row.call = displayCall(m.call)
    row.at = Number.isSafeInteger(m.at) ? m.at : Date.now()
    if (m.rejoin && row.out) row.out = false
    if (!existing) rows.push(row)
  }
  writer.rosterEdits = edits
  writer.rosterRevision = b.data.revision
}
export function updateRoster(e, b, proof) {
  if (!currentCommand(e, proof) || (e.expires && e.expires < Date.now())) return
  const team = proof.grant.team
  if (team !== b.data.team || !Array.isArray(b.changes) || b.changes.length > 100) return
  const rows = ((e.rosters ??= {})[team] ??= [])
  const writer = e.players.find((p) => p.player === b.from)
  if (writer.data.revision !== b.data.revision || writer.data.team !== team) return
  // Retried packets cannot overwrite changes another commander has since published.
  if ((writer.rosterRevision ?? -1) < b.data.revision) {
    applyRosterEdits(e, b, rows, writer)
  }
  writer.commandTeam = team
  writer.commandProof = proof
  return { team, rows }
}

export function rosterCommand(e, op) {
  const row = e.rosters?.[op.team]?.find((m) => m.id === op.to)
  if (!row || (row.stamp ?? -1) >= op.stamp) return
  row.stamp = op.stamp
  row.deputy = op.kind === 'DEP' && op.item === 'on'
  row.out = op.kind === 'KICK'
}

export function recipient(e, b, p) {
  const rows = e.rosters?.[b.team] ?? []
  return (
    !p.disabled &&
    !p.data?.final &&
    p.player !== b.from &&
    (rows.some((m) => m.id === p.player && m.key === p.issuer && !m.out) ||
      (p.commandTeam === b.team && currentCommand(e, p.commandProof)))
  )
}

export function audience(e, b) {
  return e.players.filter((p) => recipient(e, b, p)).map((p) => p.player)
}
