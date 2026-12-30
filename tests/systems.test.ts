import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newGame, lands, season } from '../src/sim/core'
import { execute, quote } from '../src/sim/actions'
import { plan, prices } from '../src/sim/economy'
import {
  cells,
  sites,
  bounded,
  walk,
  arrivals,
  perimeter,
  whereabouts,
  placement,
  overlap,
  suggest,
  key,
  deposits,
  outdoor,
  unkey,
} from '../src/sim/world'
import { nations, people, goods, kinds, type State, type Scene, type Move } from '../src/sim/model'
import { events } from '../src/content/events'
import { canPass } from '../src/sim/politics'
import { strength, matchup } from '../src/sim/war'
import { objectives } from '../src/sim/campaign'
import { AutoSaveSession, decode, encode, writeSlot, readSlot } from '../src/sim/save'
import { peaceful, Run } from './harness'

test('All sites, mines, arrivals and foreign envoys have a reachable interaction cell', () => {
  const s = newGame()
  for (const scene of ['capital', 'hall', 'archive', ...nations] as Scene[]) {
    const places = sites(scene),
      a = arrivals[scene]
    const all = [...places, ...(scene === 'capital' ? [...s.buildings, ...deposits] : [])]
    for (const z of all) {
      if (outdoor(scene))
        for (const p of cells(z)) assert.ok(bounded(scene, p.x, p.y), scene + ' ' + JSON.stringify(z))
      assert.ok(!all.some((other) => z !== other && overlap(z, other)))
    }
    for (const o of places)
      assert.ok(walk(s, scene, a, o.door ? [o.door] : perimeter(o)).length, scene + ' ' + o.id)
    for (const id of people) {
      const p = whereabouts(s, id)
      if (p.scene === scene) assert.ok(walk(s, scene, a, [p]).length, id)
    }
  }
  for (const kind of kinds) {
    assert.ok(suggest(s, kind))
    assert.equal(placement(s, kind, suggest(s, kind)!, true), '')
  }
})
test('Placement order charges materials, honors occupancy and fails without mutation', () => {
  const s = newGame(),
    copy = structuredClone(s)
  const bad: Move[] = [
    { type: 'build', kind: 'coal', x: 3, y: 3 },
    { type: 'build', kind: 'ore', x: 31, y: 12 },
    { type: 'build', kind: 'mill', x: 15, y: 14 },
    { type: 'rail', from: 1, to: 1 },
    { type: 'tax', rate: 300 },
  ]
  for (const m of bad) assert.equal(execute(s, m).ok, false)
  assert.deepEqual(s, copy)
  const r = execute(s, { type: 'build', kind: 'coal', x: 31, y: 12 })
  assert.ok(r.ok)
  assert.equal(r.state.stock.wood, s.stock.wood - 7)
  assert.equal(r.state.stock.gold, s.stock.gold - 42)
  assert.equal(r.state.seals, s.seals - 1)
  assert.equal(execute(r.state, { type: 'build', kind: 'coal', x: 31, y: 12 }).ok, false)
  assert.deepEqual(s, copy)
})
test('Routing respects actual tracks, factory shutdowns and bottlenecks', () => {
  const r = new Run()
  r.industry()
  const p = plan(r.s)
  assert.equal(p.shipments.length, 3)
  for (const cargo of p.shipments) {
    assert.ok(cargo.path.every((v) => r.s.rails.includes(v)))
    for (let i = 1; i < cargo.path.length; i++)
      assert.ok([1, 64].includes(Math.abs(cargo.path[i] - cargo.path[i - 1])))
  }
  assert.equal(p.net.steel, 1)
  assert.equal(p.net.rifles, 4)
  const origin = r.s.buildings.find((b) => b.kind === 'coal')!
  r.play({ type: 'toggle', id: origin.id })
  assert.equal(plan(r.s).net.steel, 0)
  assert.equal(plan(r.s).net.rifles, 0)
  r.play({ type: 'toggle', id: origin.id })
  const tile = unkey(p.shipments[0].path[0])
  r.play({ type: 'track', ...tile })
  assert.ok(!r.s.rails.includes(key(tile)))
  assert.equal(plan(r.s).shipments.length, 0)
  r.play({ type: 'track', ...tile })
  assert.equal(plan(r.s).shipments.length, 3)
  const actual = execute(r.s, { type: 'next' }).state
  assert.deepEqual(actual.stock, plan(r.s).stock)
  assert.equal(actual.stock.gold, p.stock.gold - 1)
  assert.equal(actual.stock.wood, p.stock.wood - 1)
  assert.equal(actual.progress.steel, 3)
  assert.equal(actual.progress.arms, 4)
  actual.stock.gold = 500
  actual.stock.steel = 12
  const upgraded = execute(actual, { type: 'upgrade', id: 3 }).state
  assert.equal(plan(upgraded).lines.find((x) => x.id === 3)?.loads, 1)
})
test('Four seasons, harvest, no winter farming, heating and safe trading spreads', () => {
  const s = newGame()
  for (let i = 0; i < 4; i++) {
    s.week = i * 4
    const p = plan(s)
    assert.equal(season(s), i)
    assert.equal(p.lines.find((x) => x.id === 1)!.out.food ?? 0, [10, 16, 24, 0][i])
    for (const g of goods) if (g !== 'gold') assert.ok(prices(s, g).buy > prices(s, g).sell)
  }
  assert.ok(plan(s).deficits.coal)
  assert.ok(plan(s).net.food < 0)
  s.stock.gold = 0
  s.army = 150
  s.stock.food = 0
  assert.ok(plan(s).deficits.gold)
  assert.ok(plan(s).deficits.food)
  for (const g of goods) assert.ok(plan(s).stock[g] >= 0)
})
test('The council counts votes, resolves pledges and enforces political costs', () => {
  const r = new Run()
  assert.equal(canPass(r.s, 'bread'), false)
  r.play({ type: 'pledge', faction: 'guild' })
  assert.equal(canPass(r.s, 'bread'), true)
  r.play({ type: 'council', law: 'bread' })
  assert.equal(r.maybe({ type: 'council', law: 'bread' }), false)
  for (let i = 0; i < 4; i++) r.next()
  assert.equal(r.s.promise, null)
  assert.ok(r.s.journal.some((m) => m.text.includes('Слово нарушено')))
  r.play({ type: 'pledge', faction: 'folk' })
  for (let i = 0; i < 4; i++) r.next()
  assert.ok(r.s.journal.some((m) => m.text.includes('Обещание выполнено')))
})
test('Investigations and personal conversations require walking to the location', () => {
  const r = new Run()
  assert.equal(quote(r.s, { type: 'search', id: 'books' }).ok, false)
  r.approach('lida')
  r.play({ type: 'quest', person: 'lida' })
  assert.equal(r.maybe({ type: 'finish', person: 'lida' }), false)
  r.search('books')
  assert.equal(r.maybe({ type: 'search', id: 'books' }), false)
  r.approach('lida')
  r.play({ type: 'finish', person: 'lida' })
  assert.equal(r.s.quests.lida, 'done')
  assert.ok(r.s.relations.lida >= 50)
  r.search('cache')
  assert.ok(r.s.clues >= 4)
  assert.equal(r.maybe({ type: 'trial', method: 'mercy' }), false)
})
test('Defection moves the envoy to the palace and applies the promised bonus', () => {
  const r = new Run()
  r.s.stock.coal = 12
  r.story('north')
  const before = strength(r.s).power
  r.play({ type: 'diplomacy', nation: 'north', action: 'defect' })
  assert.equal(strength(r.s).power, before + 10)
  assert.equal(whereabouts(r.s, 'north').scene, 'hall')
  assert.equal(r.s.nations.north.agent, true)
})
test('Battle forecast and actual resource costs match. Annexation takes two victories', () => {
  const r = new Run()
  r.s.stock.cannons = 5
  r.s.army = 60
  r.s.stock.rifles = 60
  r.play({ type: 'diplomacy', nation: 'east', action: 'declare' })
  const m = matchup(r.s, 'east', 'siege')
  assert.equal(m.chance, 100)
  const food = r.s.stock.food
  r.play({ type: 'battle', nation: 'east', tactic: 'siege' })
  assert.equal(r.s.stock.food, food - m.cost.food!)
  assert.equal(lands(r.s), 3)
  r.next()
  r.play({ type: 'battle', nation: 'east', tactic: 'siege' })
  assert.equal(r.s.nations.east.status, 'annexed')
  assert.equal(r.s.progress.victories, 2)
  assert.equal(lands(r.s), 4)
})
test('Weak forces can lose territory, a defensive invasion and finally the crown', () => {
  const r = new Run()
  r.s.stock.food = 150
  for (const n of nations) {
    r.s.army = 7
    r.s.stock.rifles = 0
    r.s.nations[n].army = 120
    r.play({ type: 'diplomacy', nation: n, action: 'declare' })
    assert.equal(matchup(r.s, n, 'charge').chance, 0)
    r.play({ type: 'battle', nation: n, tactic: 'charge' })
    assert.equal(r.s.nations[n].lands, -1)
    if (r.s.mode !== 'lost') r.next()
  }
  assert.equal(r.s.mode, 'lost')
  assert.match(r.s.outcome, /рубеж/)
  const d = new Run()
  d.s.week = 6
  d.s.nations.north.favor = 5
  d.next()
  assert.equal(d.s.nations.north.status, 'war')
  d.s.army = 1
  for (let i = 0; i < 3; i++) d.next()
  assert.equal(d.s.nations.north.lands, -1)
})
test('No event demands an unaffordable mandatory choice', () => {
  const s = newGame()
  for (const k of goods) s.stock[k] = 0
  s.seals = 0
  for (const e of events) {
    s.event = { id: e.id, week: 0 }
    assert.ok(
      e.choices.some((_, option) => quote(s, { type: 'decision', option }).ok),
      e.id,
    )
    assert.equal(quote(s, { type: 'next' }).ok, false)
  }
})
test('Save format, broken files and automatic fallback', () => {
  const s = newGame()
  const map = new Map<string, string>()
  const mem = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v)
    },
  } as Storage
  assert.ok(writeSlot(s, 'auto', mem))
  const next = execute(s, { type: 'next' }).state
  assert.ok(writeSlot(next, 'auto', mem))
  assert.equal(readSlot('backup', mem)?.state.week, 0)
  assert.equal(readSlot('auto', mem)?.state.week, 1)
  assert.deepEqual(decode(encode(s, 3)), { time: 3, state: s })
  for (const fn of [
    (x: State) => (x.hero.name = '<script>'),
    (x: State) => (x.stock.food = -4),
    (x: State) => (x.buildings[0].x = 43),
    (x: State) => x.rails.push(63),
  ]) {
    const corrupted = structuredClone(s)
    fn(corrupted)
    assert.throws(() => decode(encode(corrupted)))
  }
  assert.throws(() => decode('{}'))
  assert.throws(() => decode('invalid'))
})
test('All campaigns can be completed without aggressive war. Reloading every move preserves the campaign.', () => {
  for (const d of ['story', 'normal', 'hard'] as const) {
    const r = peaceful(d, 42, true)
    assert.equal(r.s.mode, 'won', d)
    assert.ok(objectives(r.s).every((o) => o.done))
    assert.equal(r.s.progress.victories, 0)
    r.play({ type: 'continue' })
    r.next()
    assert.equal(r.s.mode, 'free')
  }
})
test('The cult, a revolt and an authority crisis can end a reign independently', () => {
  for (const crisis of ['revolt', 'cult', 'coup']) {
    const r = new Run()
    if (crisis === 'revolt') {
      r.s.revolts = 2
      r.s.factions.guild = 0
    }
    if (crisis === 'cult') r.s.cult = 99
    if (crisis === 'coup') {
      r.s.authority = 1
      r.s.tax = 20
    }
    r.next()
    assert.equal(r.s.mode, 'lost', crisis)
  }
})

test('Suspended tab cannot replace newer progress and a new reign leaves a backup', () => {
  const map = new Map<string, string>()
  const storage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v)
    },
  } as Storage
  const s = newGame()
  const a = new AutoSaveSession(storage)
  assert.equal(a.save(s), 'ok')
  const b = new AutoSaveSession(storage)
  assert.equal(b.save(readSlot('auto', storage)!.state, true), 'ok')
  assert.equal(a.diverged(), false)
  const newer = execute(s, { type: 'next' }).state
  assert.equal(b.save(newer), 'ok')
  assert.equal(a.save(s), 'conflict')
  assert.equal(readSlot('auto', storage)!.state.week, 1)
  assert.ok(writeSlot(s, '2', storage))
  assert.equal(readSlot('2', storage)!.state.week, 0)
  const c = new AutoSaveSession(storage)
  const other = newGame('queen', 'Элиана', 'hard', 891)
  assert.equal(c.save(other, true), 'ok')
  assert.equal(readSlot('backup', storage)!.state.week, 1)
  const over = newGame('queen', 'Элиана', 'normal', 900)
  assert.equal(c.save(over, true), 'ok')
  assert.equal(readSlot('backup', storage)!.state.difficulty, 'hard')
  assert.equal(readSlot('auto', storage)!.state.difficulty, 'normal')
})

test('The public 1.0.0 edition migrates without changing stock, steel shipments, positions or active quests', () => {
  const raw = readFileSync(new URL('./fixtures/1.0.0.json', import.meta.url), 'utf8')
  const snapshot = decode(raw)
  assert.deepEqual(snapshot, JSON.parse(raw))
  assert.equal(snapshot.state.quests.lida, 'active')
  assert.equal(plan(snapshot.state).shipments.length, 3)
  const next = execute(snapshot.state, { type: 'next' }).state
  assert.equal(next.progress.steel, 6)
  assert.equal(next.event?.id, 'duty')
})
