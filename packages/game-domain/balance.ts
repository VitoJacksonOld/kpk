type Player = { perks: string[] }

// KPK 1.73. Positive magnitudes per minute, percentages unless otherwise noted.
// Calibrated dBm cutoffs are event settings and remain in FieldState.
export const balance = {
  reusableCardSeconds: 10,
  radiation: {
    dosePerMinute: { rad1: 30, rad2: 50, rad3: 80 },
    ticksPerSecond: { rad1: 10, rad2: 24, rad3: 60 },
    damageBands: [
      { from: 20, loss: 2 },
      { from: 30, loss: 3 },
      { from: 40, loss: 5 },
      { from: 50, loss: 8 },
      { from: 60, loss: 12 },
      { from: 70, loss: 18 },
      { from: 80, loss: 27 },
      { from: 90, loss: 40 }
    ],
    glowDelay: 5,
    wolfReduction: 3,
    unkillReduction: 2,
    drinkRemoval: 5
  },
  anomaly: { weak: 30, mid: 70 },
  emission: { dosePerMinute: 100, ticksPerSecond: 18 },
  homeHealing: 10,
  medicine: { standard: 30, army: 60, rescue: 15 },
  suit: {
    repairPerPoint: { JACK: 26, STALK: 48, MIL: 96, SCI: 98, EXO: 130 },
    protectionCap: 60,
    deathWear: 15,
    emissionWearBase: 50
  },
  recovery: {
    rescueSeconds: 90,
    extraSeconds: 30,
    revivalSeconds: 900,
    minimumSeconds: 600,
    darwinPercent: 5,
    phoenixSeconds: 60,
    legendSeconds: 30
  },
  drink: { seconds: 600, extraSeconds: 60, maximumSeconds: 3600 },
  warning: { seconds: 300, extraSeconds: 30 }
} as const

const r = balance.radiation
export function zoneKey(z: string) {
  return z === 'core' ? 'rad3' : z
}
export function band(z: string) {
  const key = zoneKey(z)
  return key === 'rad1' || key === 'rad2' || key === 'rad3' ? key : null
}
export const harmThreshold = (glow: boolean) => r.damageBands[0].from + (glow ? r.glowDelay : 0)
export function doseHarm(s: Player & { rad: number }) {
  if (s.rad < harmThreshold(s.perks.includes('glow'))) return 0
  let loss = 0
  for (const row of r.damageBands) if (s.rad >= row.from) loss = row.loss
  return loss * (1 - damageReduction(s) / 100)
}
export const count = (s: Player, ...keys: string[]) => keys.filter((k) => s.perks.includes(k)).length
export const damageReduction = (s: Player) =>
  count(s, 'wolf') * r.wolfReduction + count(s, 'unkill') * r.unkillReduction
export const drinkRate = (s: Player) => r.drinkRemoval * (1 + 0.05 * count(s, 'tan') + 0.1 * count(s, 'cure'))
export const drinkDuration = (s: Player) =>
  balance.drink.seconds + balance.drink.extraSeconds * count(s, 'bar')
export const healingBonus = (s: Player) => 5 * count(s, 'first', 'rich50') + 10 * count(s, 'loyal')
export const medicineBonus = (s: Player) => 5 * count(s, 'hair', 'medic')
export const wearReduction = (s: Player) => 8 * count(s, 'fash') + 5 * count(s, 'skin')
export const repairDiscount = (s: Player) => 5 * count(s, 'arch', 'listen', 'fix')
export const warningBonus = (s: Player) => balance.warning.extraSeconds * count(s, 'vet')
export const rescueWindow = (s: Player) =>
  balance.recovery.rescueSeconds + balance.recovery.extraSeconds * count(s, 'breath')
export function defenses(s: Player & { sciUntil: number; time: number }) {
  return {
    anomaly: 5 * count(s, 'dance', 'walker'),
    radiation: 5 * count(s, 'liq') + (s.sciUntil > s.time ? 5 : 0),
    emission: 5 * count(s, 'made', 'chem')
  }
}
export function doseRate(zone: string) {
  const k = band(zone)
  return k ? r.dosePerMinute[k] : 0
}
