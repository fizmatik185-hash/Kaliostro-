import { charter } from '../content/confidants'
import { built } from '../content/works'
import { building } from '../content/catalog'
import {
  goods,
  nations,
  type Building,
  type Cargo,
  type Good,
  type Kind,
  type Plan,
  type State,
  type Stock,
  type Cost,
  type Line,
} from './model'
import { clamp, combine, lands, loyal, owns, recordOf, season } from './core'
import { mandate, policies } from './provinces'
import { railNetwork } from './rail'

export function upgradeCost(b: Building): Cost {
  const base = building[b.kind].cost
  return {
    gold: Math.round((base.gold || 0) * 0.88 * b.level),
    wood: 6 * b.level,
    steel: 3 * b.level,
    seals: 1,
  }
}
export function salvage(b: Building): Cargo {
  const base = building[b.kind].cost
  return {
    gold: Math.floor((base.gold || 0) * 0.25),
    wood: Math.floor((base.wood || 0) / 2),
    steel: Math.floor((base.steel || 0) / 2),
  }
}
export function railCost(tiles: number): Cost {
  return { gold: tiles * 2, wood: Math.ceil(tiles / 2) }
}
export const levels = (s: State, kind: Kind) =>
  s.buildings.reduce((a, b) => a + (b.kind === kind && !b.paused ? b.level : 0), 0)
export const foodCapacity = (s: State) => 140 + 100 * levels(s, 'barn')
export function prices(s: State, good: Exclude<Good, 'gold'>) {
  const lot = { food: 12, wood: 8, ore: 6, coal: 6, steel: 3, rifles: 4, cannons: 1 }[good]
  const base = {
    food: [23, 18, 14, 32][season(s)],
    wood: 20,
    ore: 15,
    coal: season(s) === 3 ? 25 : 16,
    steel: 35,
    rifles: 42,
    cannons: 62,
  }[good]
  const factor =
    1 - (charter(s, 'east') ? 0.08 : 0) - 0.035 * nations.filter((n) => s.nations[n].trade).length
  return { lot, buy: Math.ceil(base * factor), sell: Math.floor(base * 0.55) }
}
export const recipes = (s: State) => ({
  smelter: {
    input: { ore: loyal(s, 'smith') ? 2 : 3, coal: charter(s, 'smith') ? 1 : 2 },
    output: { steel: s.laws.includes('freeguild') ? 4 : 3 },
  },
  rifles: {
    input: { steel: 2 },
    output: { rifles: (s.techs.includes('lathe') ? 6 : 4) + Number(built(s, 'foundry')) },
  },
  cannon: { input: { steel: 4 - Number(built(s, 'foundry')) }, output: { cannons: 1 } },
})
export const cropYield = (s: State, q: number) =>
  Math.floor([10, 16, 24, 0][q] * (s.techs.includes('crop') ? 1.25 : 1))
export const extraction = (s: State, k: 'coal' | 'ore') =>
  (k === 'ore' ? 4 : 5) + (s.techs.includes('pump') ? 2 : 0)

export function plan(s: State): Plan {
  const balances: Plan['balances'] = [],
    lines: Line[] = [],
    shipments: Plan['shipments'] = [],
    notes: string[] = []
  const st = { ...s.stock }
  const deficits: Cargo = {}
  const changes: Plan['changes'] = {}
  const post = (label: string, delta: Cargo) => {
    if (goods.some((g) => delta[g])) balances.push({ label, delta })
    combine(st, delta)
  }
  const q = season(s),
    winter = q === 3
  const on = (kind: Kind) => s.buildings.filter((b) => b.kind === kind && !b.paused)
  const suppliers: Partial<Record<Kind, Building[]>> = {
    ore: on('ore'),
    coal: on('coal'),
    smelter: on('smelter'),
  }
  const port = owns(s, 'coast'),
    south = owns(s, 'east'),
    supply = s.techs.includes('supply')
  const provinces = lands(s)
  const hard = s.difficulty === 'hard'
  const income =
    (hard ? 10 : 18) + Math.floor(((hard ? 2.25 : 2.55) + s.factions.folk / 105) * s.tax) + 4 * provinces
  const trade = nations.filter((n) => s.nations[n].trade && s.nations[n].status !== 'war').length
  const salary =
    14 +
    Math.ceil(s.army * (hard ? 0.68 : s.difficulty === 'story' ? 0.34 : 0.45)) +
    s.guards * 2 -
    (s.laws.includes('service') ? 4 : 0)
  post('Налоги и владения', { gold: income })
  if (charter(s, 'ranger')) post('Лесная застава', { wood: 2 })
  if (winter && charter(s, 'baker')) post('Сухарный запас', { food: 4 })
  if (built(s, 'mint')) post('Монетный двор', { gold: 10 })
  if (built(s, 'pier')) post('Торговая пристань', { gold: trade * 5, food: trade })
  if (built(s, 'citadel')) post('Западная цитадель', { gold: -4 })
  post('Торговые договоры', { gold: trade * 7 })
  post('Союзы и подданные', { gold: (port ? 12 : 0) + (s.nations.east.agent ? 9 : 0), food: south ? 5 : 0 })
  for (const id of nations) {
    const rule = mandate(s, id)
    if (rule) {
      const p = policies(id)[rule]
      post(p.title, p.income)
    }
  }
  post('Двор и гарнизон', { gold: -salary })
  if (!built(s, 'school')) post('Королевские школы', { gold: -s.techs.length * (hard ? 2 : 1) })
  post('Законы', { gold: (s.laws.includes('tariff') ? 12 : 0) - (s.laws.includes('assembly') ? 8 : 0) })
  post('Содержание зданий', {
    gold: -s.buildings.reduce((a, b) => a + (b.paused ? 0 : b.level * building[b.kind].upkeep), 0),
  })
  const capacity = new Map<number, number>()
  const line = (b: Building): Line => {
    const entry = {
      id: b.id,
      out: {},
      input: {},
      active: !b.paused,
      reason: b.paused ? 'Остановлено' : '',
      loads: 0,
    }
    lines.push(entry)
    return entry
  }
  const recipe = recipes(s)
  const basic: Partial<Record<Kind, Cargo>> = {
    farm: { food: cropYield(s, q) },
    mill: { wood: q === 1 ? 8 : 6 },
    barn: { food: winter ? 3 : 0 },
    fort: {},
    coal: { coal: extraction(s, 'coal') },
    ore: { ore: extraction(s, 'ore') },
  }
  for (const b of s.buildings) {
    if (!basic[b.kind]) continue
    const l = line(b)
    if (b.paused) continue
    capacity.set(b.id, b.level)
    l.loads = b.level
    if (b.kind === 'farm' && winter) l.reason = 'Земля под снегом'
    for (const k of goods) {
      const amount = (basic[b.kind]![k] || 0) * b.level
      if (amount) l.out[k] = amount
    }
    post(building[b.kind].name + ' №' + b.id, l.out)
  }
  const network = railNetwork(s)
  // Each tier grants one transport load. Only successful recipes reserve capacity.
  for (const kind of ['smelter', 'arsenal'] as const)
    for (const b of s.buildings.filter((b) => b.kind === kind)) {
      const l = line(b)
      if (b.paused) continue
      const req: Kind[] = kind === 'smelter' ? ['ore', 'coal'] : ['smelter']
      const { input: inputs, output: outputs }: { input: Cargo; output: Cargo } =
        kind === 'smelter' ? recipe.smelter : b.cannon ? recipe.cannon : recipe.rifles
      for (let i = 0; i < b.level; i++) {
        const producers: { a: Building; end: number }[] = []
        for (const k of req) {
          const available = suppliers[k]!
          const { source, end, connected } = network.nearest(available, b, capacity)
          if (!source) {
            const label = building[k].name
            l.reason = !available.length
              ? 'Нужно здание «' + label + '»'
              : !connected
                ? 'Нет пути · ' + label
                : 'Не хватает поставок · ' + label
            break
          }
          producers.push({ a: source, end })
        }
        if (l.reason) break
        const missing = goods.find((g) => st[g] < (inputs[g] || 0) && !!inputs[g])
        if (missing) {
          l.reason =
            'Мало ' +
            ({ coal: 'угля', ore: 'руды', steel: 'стали' } as Partial<Record<Good, string>>)[missing]
          break
        }
        for (const g of goods) if (inputs[g]) st[g] -= inputs[g]!
        for (const { a, end } of producers) {
          const good = a.kind === 'coal' ? 'coal' : a.kind === 'ore' ? 'ore' : 'steel'
          shipments.push({ from: a.id, to: b.id, good, amount: inputs[good]!, path: network.path(a, end) })
          capacity.set(a.id, capacity.get(a.id)! - 1)
        }
        l.loads++
        combine(l.input, inputs)
        combine(l.out, outputs)
        combine(st, outputs)
      }
      capacity.set(b.id, l.loads)
      if (l.loads) {
        const delta: Cargo = { ...l.out }
        for (const g of goods) if (l.input[g]) delta[g] = -l.input[g]!
        balances.push({ label: building[kind].name + ' №' + b.id, delta })
      }
    }
  const foodNeed =
    (hard ? 10 : 8) + provinces + Math.ceil(s.army / (supply ? 9 : 6)) - (loyal(s, 'baker') ? 2 : 0)
  post('Рационы', { food: -foodNeed })
  if (built(s, 'bakery')) post('Городская пекарня', { food: 3 })
  if (s.laws.includes('bread')) post('Хлебные дворы', { food: -3 })
  if (winter)
    post('Отопление', { coal: -Math.max(0, (hard ? 6 : 3) + provinces - (charter(s, 'north') ? 2 : 0)) })
  if (st.food > foodCapacity(s)) {
    const excess = st.food - foodCapacity(s)
    post('Излишки проданы', { food: -excess, gold: Math.floor(excess / 3) })
    notes.push('Зерно сверх запаса продано за ' + Math.floor(excess / 3) + ' мон.')
  }
  for (const k of goods)
    if (st[k] < 0) {
      deficits[k] = -st[k]
      st[k] = 0
    }
  const hunger = !!deficits.food,
    cold = !!deficits.coal,
    debt = !!deficits.gold
  const bread = s.laws.includes('bread') && !hunger
  if (hunger) notes.push('Не хватает зерна. Люди идут за хлебом к Братству.')
  if (debt) notes.push('Долги по жалованью. Из гарнизона уходят люди.')
  if (cold) notes.push('Котельные встали. Жители замерзают.')
  const anger = Number(hunger) + Number(cold) + Number(debt)
  const taxHit = s.tax === 5 ? 2 : s.tax === 10 ? 0 : s.tax === 15 ? -2 : -5
  changes.folk = taxHit + Number(bread) - Number(hunger) * 7 - Number(cold) * 5
  changes.guild =
    (s.tax === 20 ? -3 : s.tax === 5 ? 1 : 0) +
    (lines.some((l) => l.out.steel) && s.factions.guild < 55 ? 1 : 0) -
    Number(debt) * 5
  changes.nobles =
    (s.tax === 20 ? -2 : 0) - Number(debt) * 3 + (s.authority >= 65 && s.factions.nobles < 55 ? 1 : 0)
  changes.army = debt ? -2 : 0
  const unhappy = Object.values(s.factions).filter((v) => v < 25).length
  changes.authority =
    (anger ? -5 * anger : s.tax <= 10 && s.factions.folk >= 50 && s.authority < 60 ? 1 : 0) -
    unhappy * 3 -
    Number(s.tax === 20) * 2
  changes.cult = s.trial
    ? 0
    : (s.difficulty === 'hard' ? 2 : s.difficulty === 'story' ? 0 : 1) +
      anger * 4 +
      unhappy -
      Number(bread) * 2 -
      Number(s.factions.folk > 70)
  if (unhappy) notes.push('Сословие с поддержкой ниже 25 подрывает авторитет.')
  for (const k of goods) st[k] = clamp(st[k], 0, 999999)
  const net: Stock = recordOf(goods, (g) => st[g] - s.stock[g])
  return { stock: st, balances, net, lines, shipments, deficits, changes, notes }
}
