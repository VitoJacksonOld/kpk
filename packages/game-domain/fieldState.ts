import { balance, rescueWindow, count as bonus } from './balance.ts'
import { accounts } from './operations.ts'
export type EventTime = { minute: number; seconds: number }
export const defaultThresholds = [-72, -55, -42, -72, -60, -48, -65]
export function timing() {
  return {
    speed: 1,
    wasSafe: false,
    schedule: null as EventTime[] | null,
    thresholds: [...defaultThresholds],
    offset: -17,
    done: [] as number[],
    day: 0,
    duration: 600,
    chargeLast: false,
    survived: 0,
    stormDeaths: 0,
    drugSurvivals: 0,
    outside: false
  }
}

export const suits = {
  JACK: { name: 'Куртка новачка', a: 10, r: 10, e: 0, price: 3000 },
  STALK: { name: 'Сталкерський комбінезон', a: 20, r: 20, e: 0, price: 5000 },
  MIL: { name: 'Військовий бронекостюм', a: 30, r: 10, e: 0, price: 10000 },
  SCI: { name: 'Науковий костюм', a: 15, r: 50, e: 30, price: 10000 },
  EXO: { name: 'Екзоскелет', a: 40, r: 30, e: 0, price: 15000 }
}
export type Suit = keyof typeof suits
export const equipment = () => ({
  suit: null as null | { kind: Suit; dur: number },
  gearHistory: [] as string[],
  absorbed: 0
})
export { bonus }

export function supplies() {
  return {
    reserve: 0,
    immune: false,
    vodkaUntil: 0,
    sciUntil: 0,
    meds: 0,
    scientific: 0,
    drinks: 0,
    removed: 0,
    notes: [] as string[],
    perks: [] as string[]
  }
}

// Numeric indices 1–4 are the existing pilot identities.
export const teams = ['', 'Привид', 'Х.І.М.І.К.', 'Вільні', 'Бандити', 'Долг', 'Воля', 'МСОП']
export const zones = [
  'clear',
  'weak',
  'mid',
  'contact',
  'rad1',
  'rad2',
  'rad3',
  'core',
  'shelter',
  'base3',
  'base4',
  'base5',
  'base6',
  'base7'
] as const
export type Zone = (typeof zones)[number]
export type Profile = {
  // Retained only for profiles saved before the weapon selector was retired.
  weapon?: string
  avatar: string
  photo: string
  spec: string
  origin: string
  names: string[]
}
export function counters() {
  return {
    pendingEffects: [] as { source: string; cause: string; delta: number; minute: number; day: number }[],
    activity: [] as {
      id: string
      source: string
      line: string
      time: number
      day?: number
      cause?: string
      delta?: number
      vitals?: string[]
    }[],
    eventSequence: 0,
    completed: [] as string[],
    streak: 0,
    mid: 0,
    entries: 0,
    exposure: 0,
    home: 0,
    arrival: 15,
    previousZone: 'clear',
    own: false,
    low: false,
    high: false,
    contactDeath: false,
    doseDeath: false,
    worn: [] as string[],
    unseen: [] as string[]
  }
}
export function initialField(id: string, profile: Profile, now: number) {
  return {
    version: 1,
    ...supplies(),
    ...equipment(),
    ...timing(),
    ...counters(),
    ...accounts(),
    id,
    profile,
    at: now,
    time: 0,
    zone: 'clear' as Zone,
    hp: 100,
    rad: 0,
    dead: '',
    died: 0,
    revival: 0,
    revivalStart: null as number | null,
    deaths: 0,
    rescues: 0,
    revivals: 0,
    earned: 0,
    balance: 0,
    alive: 0,
    used: [] as string[],
    history: [] as string[],
    storm: 0,
    safe: false
  }
}
export type FieldState = ReturnType<typeof initialField>

export const revivalDelay = (s: FieldState) =>
  Math.max(
    balance.recovery.minimumSeconds,
    Math.round(
      balance.recovery.revivalSeconds * (1 - (balance.recovery.darwinPercent * bonus(s, 'darwin')) / 100)
    ) -
      balance.recovery.phoenixSeconds * bonus(s, 'phoenix') -
      balance.recovery.legendSeconds * bonus(s, 'legend')
  )
export function reconcileRevival(s: FieldState) {
  if (!s.revival) {
    s.revivalStart = null
    return
  }
  const delay = revivalDelay(s)
  s.revivalStart ??= s.revival - delay
  s.revival = s.revivalStart + delay
}
export function remaining(s: FieldState) {
  if (!s.dead || s.revival || s.dead === 'Викид' || s.dead === 'Смертельна доза радіації') return 0
  return Math.max(0, rescueWindow(s) - (s.time - s.died))
}
export const historyLimit = 200
type Entry = FieldState['activity'][number]
export function log(
  s: FieldState,
  message: string,
  source = 'field',
  op?: string,
  details: Pick<Entry, 'cause' | 'delta' | 'vitals'> = {}
) {
  if (source === 'death') s.pendingEffects = []
  const line = s.time + ' с · ' + message
  s.eventSequence = (s.eventSequence ?? 0) + 1
  const id = op ?? 'local-' + s.eventSequence
  s.activity = [
    { id, source, line, time: s.time, day: s.day, ...details },
    ...(s.activity ?? []).slice(0, historyLimit - 1)
  ]
  s.history = [line, ...s.history].slice(0, historyLimit)
  return line
}

// Coalesce the same effect within a game minute, even when two hazards alternate.
export function vitalChange(s: FieldState, source: 'hp' | 'dose' | 'gear', cause: string, change: number) {
  if (!change) return
  const minute = Math.ceil(s.time / 60)
  const boundary = s.activity.findIndex(
    (e) => e.source === 'death' || e.time > s.time || (source === 'gear' && e.source === 'gear' && !e.cause)
  )
  const previous = s.activity.find(
    (e, i) =>
      (boundary < 0 || i < boundary) &&
      e.source === source &&
      e.day === s.day &&
      e.cause === cause &&
      Math.ceil(e.time / 60) === minute
  )
  const pending = (s.pendingEffects ?? []).filter((e) => e.day === s.day && e.minute === minute)
  const same = (e: (typeof pending)[number]) => e.source === source && e.cause === cause
  const delta = (previous?.delta ?? pending.find(same)?.delta ?? 0) + change
  s.pendingEffects = pending.filter((e) => !same(e))
  if (Math.abs(delta) < 0.5) {
    s.pendingEffects.push({ source, cause, delta, minute, day: s.day })
    return
  }
  if (previous) {
    s.activity = s.activity.filter((e) => e !== previous)
    const index = s.history.indexOf(previous.line)
    if (index >= 0) s.history = s.history.filter((_, i) => i !== index)
    if (source === 'gear') {
      const index = s.gearHistory.indexOf(previous.line)
      if (index >= 0) s.gearHistory = s.gearHistory.filter((_, i) => i !== index)
    }
  }
  const label = source === 'hp' ? 'Здоров’я' : source === 'gear' ? 'Міцність' : 'Доза'
  const line = log(
    s,
    label + ' ' + (delta < 0 ? '−' : '+') + Math.round(Math.abs(delta) * 10) / 10 + '% · ' + cause,
    source,
    previous?.id,
    { delta, cause }
  )
  if (source === 'gear') s.gearHistory = [line, ...s.gearHistory].slice(0, historyLimit)
}
export type Update = (
  change: (s: FieldState) => void | Promise<void>,
  after?: () => void,
  reading?: Zone
) => void
