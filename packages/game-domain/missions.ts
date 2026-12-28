import type { Entry } from '../contracts/content.ts'
import { log } from './fieldState.ts'
import type { Info } from '../contracts/package.ts'
import type { FieldState } from './fieldState.ts'
export function records(g: Info): (Entry & { code: string })[] {
  return [
    { id: '@map', code: g.mapCode, title: g.mapTitle, text: g.mapText, type: 'document' },
    {
      id: '@radio',
      code: g.audioCode,
      title: g.audioTitle,
      text: g.audioText,
      type: 'audio',
      ...(g.field?.audioImage !== undefined ? { image: g.field.audioImage } : {})
    },
    ...(g.field?.entries ?? []).map((n) => ({ ...n, code: 'MARS:' + g.id + ':NOTE:' + n.id }))
  ]
}
export const orderRecordId = (id: string) => '@order:' + id
export function markRead(s: FieldState, id: string) {
  if (!s.read.includes(id)) s.read = [...s.read, id]
}
export function journalFeed(s: FieldState, game: Info, read = s.read) {
  const opened = new Set(read)
  const notes = records(game)
    .filter((n) => s.copies.includes(n.id) || s.notes.includes(n.code))
    .map((n) => {
      const stamp = s.acquired[n.id] ?? 0
      // Older saves recorded seconds on the event clock.
      return { ...n, at: stamp < 1e10 ? s.day + stamp * 1000 : stamp, pos: undefined }
    })
  const orders = s.orders
    .filter((o) => o.team === s.faction)
    .map((o) => ({
      id: orderRecordId(o.id),
      type: 'order' as const,
      title: 'Наказ · ' + o.by,
      text: o.text,
      at: o.at,
      pos: o.pos,
      audio: undefined
    }))
  return [...orders, ...notes].sort(
    (a, b) => Number(opened.has(a.id)) - Number(opened.has(b.id)) || b.at - a.at
  )
}
// The package record identifies a discovery even when multiple recordings
// fall back to the same media file. Copies never grant original credit.
export function markHeard(s: FieldState, g: Info, id: string) {
  const record = records(g).find((n) => n.id === id)
  if (record?.type !== 'audio' || !s.notes.includes(record.code) || s.heard.includes(id)) return
  s.heard = [...s.heard, id]
}
export function stories(g: Info, team: number) {
  return (g.field?.missions ?? []).filter((m) =>
    m.teams ? m.teams.includes(team) : !m.team || m.team === team
  )
}
export function tracked(s: FieldState, g: Info) {
  const visible = stories(g, s.faction)
  for (const id of [s.tracked, ...Object.keys(s.steps)]) {
    const m = visible.find((m) => m.id === id)
    const step = s.steps[id]
    if (m && step !== undefined && step < m.steps.length) return m
  }
  return undefined
}
function recordNote(s: FieldState, g: Info, raw: string, id: string) {
  const n = g.field?.entries?.find((n) => n.id === id)
  if (!n) return ''
  if (!s.notes.includes(raw)) {
    s.notes = [...s.notes, raw]
    s.copies = s.copies.filter((id) => id !== n.id)
    s.acquired = { ...s.acquired, [n.id]: Date.now() }
    log(s, 'Знахідка · ' + n.title)
  }
  return 'У журналі · ' + n.title
}
export function checkpoint(s: FieldState, g: Info, raw: string) {
  if (s.dead) return ''
  const [tag, event, kind, id, index, ...extra] = raw.split(':')
  if (tag !== 'MARS' || event !== g.id || !id || extra.length) return ''
  if (kind === 'NOTE' && index === undefined) {
    return recordNote(s, g, raw, id)
  }
  const m = g.field?.missions?.find((m) => m.id === id)
  if (!m) return ''
  const visible = stories(g, s.faction).includes(m)
  const step = s.steps[id]
  if (kind === 'QST' && index === undefined) {
    if (step !== undefined) return 'Завдання вже отримано'
    s.steps = { ...s.steps, [id]: 0 }
    s.accepted = { ...s.accepted, [id]: s.time }
    if (!visible) return 'Отримано завдання іншої фракції'
    s.tracked = id
    log(s, `Нове завдання · ${m.title}`)
    return 'Нове завдання · ' + m.title
  }
  if (kind === 'QSTEP') {
    const advanceMission = () => {
      if (step === undefined) return 'Спочатку отримайте завдання'
      if (index !== undefined && /^(0|[1-9]\d*)$/.test(index) && Number(index) < step)
        return 'Етап уже виконано'
      if (index !== String(step)) return 'Перевірте черговість етапів'
      if (step >= m.steps.length - 1) return 'Здайте завдання торговцю'
      s.steps = { ...s.steps, [id]: step + 1 }
      if (!visible) return 'Зараховано етап іншої фракції'
      s.tracked = id
      log(s, m.title + ' · ' + m.steps[step])
      return 'Виконано · ' + m.steps[step]
    }
    return advanceMission()
  }
  return ''
}
