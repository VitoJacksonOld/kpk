export type Mission = {
  id: string
  title: string
  shop: 'T1' | 'T2'
  issuer?: string
  narrative?: string
  reward: number
  steps: string[]
  prop?: string
  team?: number
  teams?: number[]
  points?: number[][]
}
export type Entry = {
  audio?: string
  image?: string
  id: string
  title: string
  text: string
  type: 'message' | 'document' | 'audio'
}
export type Marker = { zone?: string; name: string; x: number; y: number; type: string; description?: string }
export type Content = {
  splitShops?: boolean
  service?: string
  release?: number
  mapImage?: string
  audioImage?: string
  gridMetres?: 50
  missions?: Mission[]
  entries?: Entry[]
  markers?: Marker[]
  bounds?: number[]
}
export function validContent(c: Content) {
  const text = (v: unknown) => typeof v === 'string' && v.trim().length > 0
  const image = (v: unknown) =>
    v === undefined ||
    (typeof v === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(v))
  function audio(value: unknown) {
    if (value === undefined) return true
    if (typeof value !== 'string' || !/^data:audio\/mpeg;base64,[A-Za-z0-9+/]+=*$/.test(value)) return false
    try {
      atob(value.slice(value.indexOf(',') + 1))
      return true
    } catch {
      return false
    }
  }
  const id = (v: unknown) => text(v) && /^[A-Z0-9-]{1,48}$/.test(String(v))
  const xy = (v: number) => Number.isFinite(v) && v >= 0 && v <= 100
  const collection = <T extends { id: string }>(rows: T[] | undefined, ok: (row: T) => boolean) =>
    rows === undefined ||
    (Array.isArray(rows) &&
      rows.every((r) => r && id(r.id) && ok(r)) &&
      new Set(rows.map((r) => r.id)).size === rows.length)
  const validRecipients = (m: Mission) =>
    (m.team === undefined || [1, 2, 3, 4, 5, 6, 7].includes(m.team)) &&
    (m.teams === undefined ||
      (m.team === undefined &&
        Array.isArray(m.teams) &&
        m.teams.length > 0 &&
        new Set(m.teams).size === m.teams.length &&
        m.teams.every((t) => Number.isInteger(t) && t >= 1 && t <= 7)))
  const validRelease = () =>
    (c.release === undefined || (Number.isSafeInteger(c.release) && c.release > 0)) &&
    (c.splitShops === undefined || typeof c.splitShops === 'boolean') &&
    (c.service === undefined ||
      (typeof c.service === 'string' &&
        /^https:\/\/[a-zA-Z0-9.-]+(:\d+)?$|^http:\/\/127\.0\.0\.1:\d+$/.test(c.service) &&
        Number.isSafeInteger(c.release) &&
        c.release! > 0))
  return (
    validRelease() &&
    image(c.mapImage) &&
    image(c.audioImage) &&
    collection(
      c.missions,
      (m) =>
        text(m.title) &&
        (m.issuer === undefined || text(m.issuer)) &&
        (m.narrative === undefined || text(m.narrative)) &&
        ['T1', 'T2'].includes(m.shop) &&
        Number.isSafeInteger(m.reward) &&
        m.reward > 0 &&
        Array.isArray(m.steps) &&
        m.steps.length > 1 &&
        m.steps.every(text) &&
        (m.prop === undefined || m.prop === '' || text(m.prop)) &&
        validRecipients(m) &&
        (m.points === undefined ||
          (Array.isArray(m.points) &&
            m.points.every((p) => Array.isArray(p) && p.length === 2 && Array.from(p).every(xy))))
    ) &&
    collection(
      c.entries,
      (n) =>
        text(n.title) &&
        text(n.text) &&
        image(n.image) &&
        audio(n.audio) &&
        ['message', 'document', 'audio'].includes(n.type)
    ) &&
    (c.markers === undefined ||
      (Array.isArray(c.markers) &&
        c.markers.every(
          (m) =>
            m &&
            (m.zone === undefined ||
              (typeof m.zone === 'string' &&
                /^(base[3-7]|shelter|weak|mid|contact|rad[1-3]|core)$/.test(m.zone))) &&
            text(m.name) &&
            text(m.type) &&
            (m.description === undefined || typeof m.description === 'string') &&
            xy(m.x) &&
            xy(m.y)
        ))) &&
    (c.gridMetres === undefined || c.gridMetres === 50) &&
    (c.bounds === undefined ||
      (Array.isArray(c.bounds) &&
        c.bounds.length === 4 &&
        c.bounds.every(Number.isFinite) &&
        Number(c.bounds[0]) < Number(c.bounds[2]) &&
        Number(c.bounds[1]) < Number(c.bounds[3])))
  )
}
