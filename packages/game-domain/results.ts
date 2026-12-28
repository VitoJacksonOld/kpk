import {
  balance,
  harmThreshold,
  defenses,
  damageReduction,
  warningBonus,
  medicineBonus,
  wearReduction,
  repairDiscount,
  healingBonus,
  drinkRate,
  drinkDuration,
  rescueWindow
} from './balance.ts'
import { revivalDelay, log, type FieldState } from './fieldState.ts'
import { awards } from './roles.ts'

export function perkTotals(s: FieldState) {
  return {
    ...defenses(s),
    damage: damageReduction(s),
    threshold: harmThreshold(s.perks.includes('glow')),
    warning: warningBonus(s),
    medicine: medicineBonus(s),
    removal: drinkRate(s),
    duration: drinkDuration(s),
    healing: healingBonus(s),
    revival: revivalDelay(s),
    wear: wearReduction(s),
    repair: repairDiscount(s),
    rescue: rescueWindow(s)
  }
}

export function observe(s: FieldState) {
  const anomaly = (z: string) => ['weak', 'mid', 'contact'].includes(z)
  if (anomaly(s.zone) && !anomaly(s.previousZone)) s.entries++
  s.previousZone = s.zone
  if (s.dead) {
    s.streak = s.mid = 0
    s.low = s.high = false
    return
  }
  if (s.hp > 0 && s.hp < 5) s.low = true
  if (s.rad >= 95 && s.rad < 100) s.high = true
}
export const effects: Record<string, string> = {
  first: 'На базі +5% лікування',
  wolf: 'Шкода здоров’ю −' + balance.radiation.wolfReduction + '%',
  hair: 'Аптечки +5%',
  unkill: 'Шкода здоров’ю −' + balance.radiation.unkillReduction + '%',
  dance: 'Шкода аномалій −5%',
  walker: 'Шкода аномалій −5%',
  darwin:
    'Відродження −' +
    Math.round((balance.recovery.revivalSeconds * balance.recovery.darwinPercent) / 100) +
    ' с',
  glow: 'Поріг шкоди ' + harmThreshold(true) + '%',
  liq: 'Доза −5%',
  tan: 'Виведення дози +5%',
  made: 'Доза викиду −5%',
  chem: 'Доза викиду −5%',
  vet: 'Попередження на ' + balance.warning.extraSeconds + ' с раніше',
  medic: 'Аптечки +5%',
  sci: 'Після наукової аптечки доза −5% на 10 хв',
  cure: 'Виведення дози +10%',
  bar: 'Тривалість напою ' + drinkDuration({ perks: ['bar'] }) / 60 + ' хв',
  breath: 'Реанімація до ' + rescueWindow({ perks: ['breath'] }) + ' с',
  rich50: 'На базі +5% лікування',
  arch: 'Ремонт −5%',
  listen: 'Ремонт −5%',
  fash: 'Знос −8%',
  skin: 'Знос −5%',
  fix: 'Ремонт −5%',
  phoenix: 'Відродження −' + balance.recovery.phoenixSeconds + ' с',
  loyal: 'На базі +10% лікування',
  legend: 'Відродження −' + balance.recovery.legendSeconds + ' с'
}
export function progress(s: FieldState, bio = '') {
  const p = s.profile,
    n = s.worn.length
  const values: [number, number, string][] = [
    [s.streak, 7200, 'Без загибелі · с'],
    [s.streak, 18000, 'Тривале виживання · с'],
    [s.low && !s.dead ? (s.hp >= 50 ? 2 : 1) : 0, 2, 'Відновитися з менш ніж 5% до 50%'],
    [s.deaths ? 0 : s.meds, 8, 'Аптечки без загибелі'],
    [s.dead ? 0 : s.mid, 120, 'Сильна аномалія · с'],
    [s.entries, 20, 'Входи в аномалію'],
    [+s.contactDeath, 1, 'Загибель впритул'],
    [s.high && !s.dead ? (s.rad < 30 ? 2 : 1) : 0, 2, 'Знизити дозу з 95% до менш ніж 30%'],
    [s.exposure, 3600, 'У радіації · с'],
    [+s.doseDeath, 1, 'Смертельна доза'],
    [+(s.arrival < 15), 1, 'В укриття за менш ніж 15 с'],
    [s.drugSurvivals, 1, 'Анабіотик поза укриттям'],
    [s.survived, 3, 'Пережиті викиди'],
    [s.meds, 15, 'Аптечки'],
    [s.scientific, 3, 'Наукові аптечки'],
    [s.removed, 50, 'Знята доза'],
    [s.drinks, 20, 'Напої'],
    [s.rescues, 3, 'Реанімації'],
    [s.earned, 2000, 'Зароблено ₴'],
    [s.balance, 20000, 'На рахунку ₴'],
    [s.balance, 50000, 'Капітал ₴'],
    [s.given, 3000, 'Передано ₴'],
    [s.notes.length, 6, 'Знахідки'],
    [s.heard.length, 2, 'Прослухано'],
    [n, 3, 'Типи костюмів'],
    [s.absorbed, 150, 'Поглинута шкода'],
    [s.repairs, 3, 'Ремонти'],
    [s.revivals, 8, 'Відродження'],
    [s.home === s.revivals ? s.home : 0, 5, 'Лише рідна база'],
    [
      [p.photo, p.spec, p.origin, bio.length >= 100].filter(Boolean).length,
      4,
      'Фото, фах, походження й легенда від 100 символів'
    ],
    [+(s.arrival < 5), 1, 'Останні секунди'],
    [s.deaths, 25, 'Двадцять п’ять життів'],
    [+(s.earned >= 5000 && s.balance === 0), 1, 'Витратити все після 5000 ₴'],
    [s.drinks, 50, 'П’ятдесят напоїв'],
    [n, 5, 'Усі костюми']
  ]
  return values.map(([value, goal, label], i) => {
    const id = awards[i]
    if (!id) throw Error('Missing award definition')
    return { id, label, value, goal }
  })
}
export function unlock(s: FieldState, bio = '', now = Date.now()) {
  observe(s)
  for (const { id, value, goal, label } of progress(s, bio))
    if (value >= goal && !s.perks.includes(id)) {
      s.perks = [...s.perks, id]
      s.granted = { ...s.granted, [id]: now }
      s.unseen = [...s.unseen, id]
      log(s, 'Досягнення · ' + label)
    }
}
export type Stats = {
  alive: number
  deaths: number
  stormDeaths: number
  survived: number
  quests: number
  ach: number
  notes: number
  earned: number
  rescues: number
}
export const points = { hour: 50, quest: 100, survived: 75, award: 100, note: 20, death: 25, stormDeath: 50 }
export function score(d: Stats) {
  return (
    Math.floor(d.alive / 3600) * points.hour +
    d.quests * points.quest +
    d.survived * points.survived +
    d.ach * points.award +
    d.notes * points.note -
    (d.deaths - d.stormDeaths) * points.death -
    d.stormDeaths * points.stormDeath
  )
}
export function stats(s: FieldState): Stats {
  const { alive, deaths, stormDeaths, survived, earned, rescues } = s
  return {
    alive,
    deaths,
    stormDeaths,
    survived,
    earned,
    rescues,
    quests: s.completed?.length ?? 0,
    ach: s.perks.length,
    notes: s.notes.length
  }
}
export function resultText(s: FieldState) {
  const d = stats(s)
  return [
    score(d) + ' балів',
    Math.floor(d.alive / 60) + ' хв життя',
    'Завдання · ' + d.quests,
    'Викиди · ' + d.survived,
    'Досягнення · ' + d.ach,
    'Знахідки · ' + d.notes,
    'Загибелі · ' + d.deaths + ' (викид · ' + d.stormDeaths + ')',
    'Реанімації · ' + d.rescues,
    'Зароблено · ' + d.earned + ' ₴'
  ].join(' / ')
}
