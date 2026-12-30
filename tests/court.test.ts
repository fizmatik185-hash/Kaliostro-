import { test } from 'node:test'
import assert from 'node:assert/strict'
import { charter, confidants, personal } from '../src/content/confidants'
import { quote } from '../src/sim/actions'
import { plan, prices, recipes } from '../src/sim/economy'
import { people, type Person } from '../src/sim/model'
import { legacy, recordLegacy } from '../src/sim/legacy'
import { selectEvent } from '../src/content/events'
import { votes } from '../src/sim/politics'
import { matchup, strength } from '../src/sim/war'
import { decode, encode } from '../src/sim/save'
import { Run } from './harness'

function prepared(id: Person, option: number) {
  const r = new Run('normal', 841, true)
  r.s.finds = ['books', 'warehouse', 'ruins', 'cache']
  r.s.progress.steel = 30
  r.s.guards = 1
  r.s.army = 28
  r.s.relations[id] = 75
  r.s.nations.east.trade = true
  r.s.cells = ['books', 'warehouse', 'ruins']
  r.s.trial = 'justice'
  r.s.cult = 0
  r.s.laws = ['tariff', 'bread']
  Object.assign(r.s.stock, { gold: 330, coal: 40, wood: 45, steel: 20, food: 100, rifles: 30 })
  r.story(id, option)
  return r
}

test('All 10 second audiences remember both first decisions and enforce prerequisites', () => {
  for (const id of people) {
    const accept = { type: 'hear', person: id } as const
    const close = { type: 'resolve', person: id, option: 0 } as const
    const first = prepared(id, 0),
      last = prepared(id, 1)
    assert.notEqual(personal(first.s, id).introduction, personal(last.s, id).introduction)
    assert.equal(first.maybe(accept), false, 'wait one week')
    for (const [i, r] of [first, last].entries()) {
      r.next()
      r.s.relations[id] = 69
      assert.equal(r.maybe(accept), false, 'trust')
      r.s.relations[id] = 70
      r.goto('capital', [{ x: 17, y: 20 }])
      assert.equal(r.maybe(accept), false, 'must meet')
      r.approach(id)
      assert.equal(r.maybe(close), false, 'must hear')
      r.play(accept)
      assert.equal(r.maybe(accept), false, 'only once')
      assert.ok(personal(r.s, id).ready, id)
      r.play({ ...close, option: i })
      assert.equal(r.maybe(close), false)
      const saved = decode(encode(r.s)).state
      assert.equal(personal(saved, id).reply, confidants[id].choices[i])
      assert.equal(charter(saved, id), i === 0)
    }
  }
})

test('Permanent decisions change actual votes, factories, winter bills, prices and combat', () => {
  const r = new Run()
  r.industry()
  r.s.week = 12
  r.s.seals = 3
  const s = structuredClone(r.s)
  for (const id of people) s.choices['case:' + id] = '0'
  const a = plan(r.s),
    b = plan(s)
  assert.equal(b.net.coal, a.net.coal + 3)
  assert.equal(b.net.food, a.net.food + 4)
  assert.equal(b.net.wood, a.net.wood + 2)
  assert.equal(recipes(s).smelter.input.coal, 1)
  assert.ok(prices(s, 'food').buy < prices(r.s, 'food').buy)
  const tech = { type: 'tech', tech: 'crop' } as const
  assert.equal(quote(s, tech).cost.gold, quote(r.s, tech).cost.gold! - 12)
  assert.equal(strength(s).defence, strength(r.s).defence + 9)
  assert.equal(matchup(s, 'east', 'charge').cost.food, matchup(r.s, 'east', 'charge').cost.food! - 3)
  for (const [i, entry] of votes(s, 'bread').entries()) {
    assert.equal(entry.threshold, votes(r.s, 'bread')[i].threshold - (i < 2 ? 6 : 0))
  }
})

test('The decision in the second week returns in the second year and cannot repeat', () => {
  for (const [option, scene] of ['echo', 'names', 'stamp'].entries()) {
    const r = new Run()
    r.next()
    r.next()
    r.play({ type: 'decision', option })
    r.s.week = 18
    r.s.event = selectEvent(r.s)
    assert.equal(r.s.event!.id, scene)
    r.play({ type: 'decision', option: 1 })
    assert.equal(r.s.choices['seen:' + scene], '1')
    for (let w = 20; w < 160; w += 2) {
      r.s.week = w
      const e = selectEvent(r.s)!
      assert.ok(!['duty', 'echo', 'names', 'stamp'].includes(e.id))
    }
  }
})
test('Honours persist, retain their original dates and are independent of victory', () => {
  const r = new Run()
  r.s.week = 9
  for (const n of Object.values(r.s.nations)) n.status = 'ally'
  recordLegacy(r.s)
  const earned = legacy(r.s).filter((f) => f.date)
  assert.deepEqual(
    earned.map((f) => f.id),
    ['treaty'],
  )
  r.s.nations.north.status = 'peace'
  r.next()
  assert.equal(legacy(decode(encode(r.s)).state).find((f) => f.id === 'treaty')!.date, 9)
  assert.equal(r.s.mode, 'playing')
})
