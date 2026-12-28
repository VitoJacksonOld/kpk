declare const dimension: unique symbol
type Tagged<T, K extends string> = T & { readonly [dimension]: K }
export type PlayerId = Tagged<string, 'player'>
export type OperationId = Tagged<string, 'operation'>
type Minute = Tagged<number, 'minute'>
type Seconds = Tagged<number, 'seconds'>
export function scheduleMinute(value: number): Minute {
  if (!Number.isInteger(value) || value < 0 || value >= 1440) throw Error('Invalid schedule minute')
  return value as Minute
}
export function seconds(value: number): Seconds {
  if (!Number.isFinite(value)) throw Error('Invalid seconds')
  return value as Seconds
}
export function startOffset(minute: Minute, duration: Seconds, now: Seconds) {
  const start = minute * 60 - now
  return start + duration < 0 ? start + 86400 : start
}
export type Delivery = 'foreign' | 'used' | 'rejected' | 'available'
export function delivery(
  s: { id: string; used: string[]; rejected: string[] },
  from: PlayerId,
  op: OperationId,
  to?: string
): Delivery {
  if (from === s.id || (to && to !== s.id)) return 'foreign'
  if (s.used.includes(op)) return 'used'
  if (s.rejected.includes(op)) return 'rejected'
  return 'available'
}
export const canApply = { foreign: false, used: false, rejected: false, available: true } satisfies Record<
  Delivery,
  boolean
>
