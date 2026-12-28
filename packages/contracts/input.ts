export function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
export function record(value: unknown) {
  if (!object(value)) throw Error('Invalid record')
  return value
}
export function array(value: unknown): value is unknown[] {
  return Array.isArray(value)
}
export function strings(value: unknown): value is string[] {
  return array(value) && value.every((x) => typeof x === 'string')
}
export function numeric(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}
export function parse(text: string): unknown {
  return JSON.parse(text)
}
export function simulation(text: string) {
  const data = record(parse(text))
  const raw = data['p']
  const p = raw == null ? undefined : record(raw)
  const history = data['archive'] ?? []
  if (!array(history)) throw Error('Invalid archive')
  return { p, history }
}
