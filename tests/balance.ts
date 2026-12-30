import { peaceful, Run } from './harness'
import { goods, type State } from '../src/sim/model'
import { objectives } from '../src/sim/campaign'
import assert from 'node:assert/strict'

const total = Number(process.argv[2]) || 100
function check(s: State) {
  for (const g of goods) assert.ok(s.stock[g] >= 0 && Number.isSafeInteger(s.stock[g]))
  assert.ok(s.seals >= 0)
  assert.ok(s.cult <= 100 && s.authority <= 100)
}
for (const d of ['story', 'normal', 'hard'] as const) {
  const turns: number[] = [],
    cash: number[] = [],
    neglect: number[] = [],
    failures: string[] = []
  for (let seed = 0; seed < total; seed++) {
    const r = peaceful(d, seed)
    check(r.s)
    if (r.s.mode === 'won') {
      turns.push(r.s.week)
      cash.push(r.s.stock.gold)
    } else
      failures.push(
        r.s.outcome ||
          objectives(r.s)
            .filter((o) => !o.done)
            .map((o) => o.name)
            .join(', '),
      )
    const passive = new Run(d, seed)
    for (let j = 0; j < 80 && passive.s.mode === 'playing'; j++) {
      passive.next()
      check(passive.s)
    }
    if (passive.s.mode === 'lost') neglect.push(passive.s.week)
  }
  const mean = (ns: number[]) =>
    ns.length ? Math.round((ns.reduce((a, n) => a + n) / ns.length) * 10) / 10 : 0
  console.log({
    difficulty: d,
    attempts: total,
    wins: turns.length,
    meanWeek: mean(turns),
    goldAtWin: mean(cash),
    passiveLosses: neglect.length,
    meanLossWeek: mean(neglect),
    commonObstacles: [...new Set(failures)].slice(0, 4),
  })
}
