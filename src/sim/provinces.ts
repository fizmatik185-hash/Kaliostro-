import type { Cargo, Cost, Effect, Nation, State } from './model'

export const administrations = ['charter', 'garrison'] as const
export type Administration = (typeof administrations)[number]

const districts: Record<Nation, { asset: string; income: Cargo; label: string }> = {
  north: { asset: 'Рудничная артель', income: { ore: 3, coal: 2 }, label: '3 руды и 2 угля' },
  east: { asset: 'Садовая община', income: { food: 5 }, label: '5 зерна' },
  coast: { asset: 'Портовый совет', income: { gold: 10 }, label: '10 монет' },
}
export function mandate(s: State, id: Nation) {
  if (s.nations[id].lands <= 0) return undefined
  return administrations.find((kind) => s.choices['province:' + id] === kind)
}

type Policy = { title: string; desc: string; income: Cargo; effect: Effect; cost: Cost; defence: number }
export function policies(id: Nation): Record<Administration, Policy> {
  const p = districts[id]
  return {
    charter: {
      title: p.asset,
      desc: 'Самоуправление. Область присылает ' + p.label + ' в неделю.',
      income: p.income,
      defence: 0,
      effect: { folk: 5, guild: 6, nobles: -5 },
      cost: { seals: 1, gold: 35, wood: 8 },
    },
    garrison: {
      title: 'Военное наместничество',
      desc: 'Оборона +10. Гарнизон забирает каждую неделю 2 зерна и собирает 6 монет.',
      income: { food: -2, gold: 6 },
      defence: 10,
      effect: { nobles: 7, folk: -6 },
      cost: { seals: 1, gold: 25, rifles: 5 },
    },
  }
}
// Replacing a governor uses one seal and is limited to once every four weeks.
export function provinceDelay(s: State, id: Nation) {
  const term = Number(s.choices['governor:' + id] || 0)
  return Math.max(0, term - s.week)
}
export function loseProvince(s: State, id: Nation) {
  delete s.choices['province:' + id]
  delete s.choices['governor:' + id]
}
