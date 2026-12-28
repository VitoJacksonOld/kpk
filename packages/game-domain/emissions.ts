import { object, array, numeric } from '../contracts/input.ts'
import { balance, warningBonus } from './balance.ts'
import type { EventTime, FieldState } from './fieldState.ts'
export { timing, defaultThresholds, type EventTime } from './fieldState.ts'
export function validSchedule(data: unknown): data is EventTime[] {
  return (
    array(data) &&
    data.every(
      (m) =>
        object(m) &&
        numeric(m['minute']) &&
        numeric(m['seconds']) &&
        Number.isInteger(m['minute']) &&
        m['minute'] >= 0 &&
        m['minute'] < 1440 &&
        Number.isSafeInteger(m['seconds']) &&
        m['seconds'] >= 60 &&
        m['seconds'] % 60 === 0
    )
  )
}
export function validThresholds(
  values: unknown
): values is [number, number, number, number, number, number, number] {
  return Array.isArray(values) && values.length === 7 && Array.from(values).every(Number.isSafeInteger)
}
export function midnight(now: number) {
  const d = new Date(now)
  return d.setHours(0, 0, 0, 0)
}
export const announced = (s: FieldState) =>
  s.storm > 0 && s.storm <= (s.duration ?? 600) + balance.warning.seconds + warningBonus(s)

export function trigger(
  s: FieldState,
  seconds = 600,
  lead = balance.warning.seconds + balance.warning.extraSeconds
) {
  s.duration = seconds
  s.storm = seconds + lead
  // Immediate triggers have not charged a first second at the instant of activation.
  s.chargeLast = lead === 0
  s.safe = false
  s.immune = false
  s.outside = false
}
export function configure(s: FieldState, schedule: EventTime[], thresholds: number[]) {
  if (!validSchedule(schedule) || !validThresholds(thresholds)) return false
  s.schedule = [...schedule]
  s.thresholds = [...thresholds]
  s.speed = 1
  s.done = []
  return true
}
// The version tracks server acknowledgements even while this PDA uses a local override.
export function applySchedule(s: FieldState, schedule: EventTime[], thresholds: number[], version?: number) {
  if (version !== undefined && (!Number.isSafeInteger(version) || version <= s.configVersion)) return false
  const done = new Set(s.done.map((i) => s.schedule?.[i]?.minute))
  if (!configure(s, schedule, thresholds)) return false
  s.done = schedule.flatMap((row, i) => (done.has(row.minute) ? [i] : []))
  if (version !== undefined) s.configVersion = version
  s.localSchedule = version === undefined
  return true
}
export function completeEmission(s: FieldState) {
  if (!s.dead) {
    s.survived++
    if (s.outside) s.drugSurvivals++
  }
  s.storm = 0
  s.chargeLast = false
  s.safe = false
  s.immune = false
  s.outside = false
}
export function nextEmission(s: Pick<FieldState, 'schedule' | 'done' | 'time'>) {
  return s.schedule
    ?.filter((row, i) => !s.done.includes(i) && row.minute * 60 + row.seconds > s.time)
    .sort((a, b) => a.minute - b.minute)[0]
}
export function cycle(s: FieldState, wakeShelter = false) {
  // A later warning can overlap this event. Consume its row only when it starts.
  if (s.storm > 0 && !(s.storm === 1 && s.chargeLast) && !--s.storm) completeEmission(s)
  if (!s.storm) scheduleAt(s)
  const sheltered = s.zone.startsWith('base') || s.zone === 'shelter'
  const safe = sheltered || s.safe
  if (announced(s) && !s.dead) {
    if (wakeShelter) s.safe = true
    if (sheltered) {
      const lead = s.storm - s.duration
      if (!s.wasSafe && lead > 0) s.arrival = Math.min(s.arrival, lead)
      s.safe = true
    }
    if (s.storm <= s.duration && !s.safe && s.immune) s.outside = true
  }
  s.wasSafe = safe
}
function scheduleAt(s: FieldState) {
  const row = nextEmission(s)
  if (!row) return
  const lead = row.minute * 60 - s.time
  if (lead > balance.warning.seconds + balance.warning.extraSeconds) return
  s.done = [...s.done, s.schedule!.indexOf(row)]
  trigger(s, row.seconds, lead)
  // At the scheduled instant the current step already charges the first dose.
  s.chargeLast = lead < 0
}
