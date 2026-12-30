import { charter } from '../content/confidants'
import { built } from '../content/works'
import { country } from '../content/catalog'
import { adjust, allies, clamp, lands, loyal, note, rng, season } from './core'
import { loseProvince, mandate, policies } from './provinces'
import { arrivals } from './world'
import { levels } from './economy'
import { nations, type Cost, type Nation, type State, type Tactic } from './model'

export function strength(s: State) {
  const armed = Math.min(s.army, s.stock.rifles)
  const alliesPower = allies(s).length * 5
  const power =
    Math.floor(s.army * 0.72 + armed * 1.42) +
    Math.min(s.stock.cannons, Math.floor(s.army / 4)) * 8 +
    (loyal(s, 'general') ? 8 : 0) +
    (s.techs.includes('rifling') ? 3 * Math.floor(armed / 4) : 0) +
    alliesPower +
    (s.nations.north.agent ? 10 : 0) +
    (built(s, 'citadel') ? 8 : 0)
  const frontier = nations.reduce((sum, id) => {
    const rule = mandate(s, id)
    return sum + (rule ? policies(id)[rule].defence : 0)
  }, 0)
  const defence =
    power +
    frontier +
    (charter(s, 'general') ? 9 : 0) +
    (built(s, 'citadel') ? 18 : 0) +
    levels(s, 'fort') * 14 +
    s.guards * 8 +
    (s.laws.includes('service') ? 12 : 0) +
    (allies(s).includes('north') ? 10 : 0)
  return { power, defence, armed, alliesPower, frontier }
}
export const enemy = (s: State, id: Nation) => {
  const n = s.nations[id]
  return Math.max(
    12,
    n.army + (n.lands === 1 ? 10 : 0) - (n.agent ? 6 : 0) - (s.nations.coast.agent ? 10 : 0),
  )
}
export function matchup(s: State, id: Nation, how: Tactic | 'defend') {
  const { power, defence } = strength(s)
  const guide = loyal(s, 'ranger') || s.nations[id].agent
  const bonus =
    how === 'flank'
      ? guide
        ? 17
        : -8
      : how === 'siege'
        ? Math.min(4, s.stock.cannons) * 6
        : how === 'charge'
          ? Math.floor(s.army * 0.32)
          : 0
  const ours = how === 'defend' ? defence : power + bonus
  const theirs = enemy(s, id)
  const cost: Cost =
    how === 'defend'
      ? {}
      : {
          seals: 1,
          food:
            (how === 'siege' ? 14 : 9) * (season(s) === 3 ? 2 : 1) -
            (s.techs.includes('supply') ? 4 : 0) -
            (charter(s, 'coast') ? 3 : 0),
          gold: how === 'flank' ? 18 : 12,
        }
  const chance = s.army > 0 ? clamp(50 + (ours - theirs) * 2, 0, 100) : 0
  const casualty = (win: boolean) => {
    const troops = Math.min(
      s.army,
      Math.ceil((theirs / (win ? 17 : 10)) * (how === 'charge' ? 1.38 : how === 'siege' ? 0.65 : 1)),
    )
    const weapons = Math.min(s.stock.rifles, Math.ceil(troops * (win ? 0.35 : 0.75)))
    return { troops, weapons }
  }
  return { ours, theirs, chance, cost, bonus, victory: casualty(true), defeat: casualty(false) }
}
export function fight(s: State, id: Nation, how: Tactic | 'defend') {
  const n = s.nations[id]
  const { chance, victory, defeat } = matchup(s, id, how)
  const win = s.army > 0 && rng(s) * 100 < chance
  const defending = how === 'defend'
  const name = country[id].name
  const { troops: losses, weapons } = win ? victory : defeat
  adjust(s, { army: -losses, rifles: -weapons })
  let message = ''
  if (win) {
    s.progress.victories++
    n.army = Math.max(18, n.army - 8)
    adjust(s, { authority: 4, nobles: 3 })
    if (defending) {
      message = name + ' отступает. Граница удержана. Взяты трофеи · 14 монет.'
      s.stock.gold += 14
      n.invasion = s.week + 4
    } else {
      n.lands++
      adjust(s, { gold: 30, steel: 2 })
      if (n.lands >= 2) {
        n.status = 'annexed'
        n.invasion = 0
        n.trade = false
        n.favor = 50
        message = name + ' присоединяется к короне. Теперь вы управляете обеими провинциями.'
      } else {
        message =
          (n.lands <= 0
            ? 'Возвращена утраченная земля.'
            : 'Под вашим контролем теперь ' + country[id].land + '.') + ' Трофеи · 30 монет, 2 стали.'
        n.invasion = s.week + 3
      }
    }
  } else {
    n.army = Math.max(16, n.army - 3)
    n.lands--
    if (n.lands <= 0) loseProvince(s, id)
    const gold = Math.min(s.stock.gold, 30 + Math.round(s.stock.gold * 0.12))
    const food = Math.min(s.stock.food, 12)
    adjust(s, { gold: -gold, food: -food, authority: -9, folk: -4, nobles: -5 })
    n.status = 'peace'
    n.truce = s.week + 4
    n.invasion = 0
    n.favor = 12
    message =
      name +
      ' захватывает ' +
      (lands(s) < 0 ? 'столицу' : 'одну область') +
      '. Утрачено ' +
      gold +
      ' монет и ' +
      food +
      ' зерна. Перемирие на 4 недели.'
  }
  s.progress.peak = Math.max(s.progress.peak, lands(s))
  const outcome =
    (win ? 'Победа. ' : 'Поражение. ') + message + ' Потери · ' + losses + ' солд., ' + weapons + ' руж.'
  note(s, outcome)
  return outcome
}
export function recall(s: State, id: Nation) {
  if (s.hero.scene !== id) return ''
  Object.assign(s.hero, arrivals.capital, { scene: 'capital', dir: 0 })
  return ' Посольство вернулось в Калиостро.'
}
export function foreignWeek(s: State, news: string[]) {
  for (const id of nations) {
    const n = s.nations[id]
    if (n.status === 'annexed') continue
    if (n.status === 'war') {
      if (n.invasion <= s.week) {
        news.push(fight(s, id, 'defend'))
        if (lands(s) < 0) return
      } else if (n.invasion === s.week + 1)
        news.push(country[id].name + ' атакует через неделю. Подготовьте оборону или заключите мир.')
      continue
    }
    if (n.trade && s.week % 2 === 0) n.favor = clamp(n.favor + 1)
    if (n.status === 'ally') continue
    if (s.week % 4 === 0) n.army = Math.min(country[id].power + 16, n.army + 1)
    if (s.week < n.truce) continue
    const period = s.difficulty === 'hard' ? 1 : s.difficulty === 'story' ? 4 : 2
    if (s.week % period === 0 && !n.trade) {
      const border = id === 'north' ? 2 : 1
      n.favor = clamp(n.favor - border)
      if (n.favor > 12 && n.favor <= 16)
        news.push(country[id].name + ' стягивает войска. При расположении 12 начнётся война.')
    }
    if (n.favor <= 12 && s.week >= 5) {
      n.status = 'war'
      n.trade = false
      n.invasion = s.week + 3
      news.push(country[id].name + ' объявляет войну. До вторжения 3 недели.' + recall(s, id))
    }
  }
}
