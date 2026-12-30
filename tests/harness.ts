import assert from 'node:assert/strict'
import { newGame } from '../src/sim/core'
import { execute, quote } from '../src/sim/actions'
import { arrivals, perimeter, sites, suggest, walk, whereabouts } from '../src/sim/world'
import { leads } from '../src/content/stories'
import { decode, encode } from '../src/sim/save'
import type { Difficulty, Move, Person, Point, Scene, State, Sex } from '../src/sim/model'

export class Run {
  s: State
  constructor(
    difficulty: Difficulty = 'normal',
    seed = 42,
    public reload = false,
    private observe?: (m: Move, s: State) => void,
    sex: Sex = 'queen',
  ) {
    this.s = newGame(sex, sex === 'queen' ? 'Ника' : 'Мирон', difficulty, seed)
  }
  play(m: Move) {
    const result = execute(this.s, m)
    assert.ok(result.ok, JSON.stringify(m) + ' / Week ' + this.s.week + ' / ' + result.message)
    this.s = result.state
    this.observe?.(m, this.s)
    if (this.reload) assert.deepEqual(decode(encode(this.s)).state, this.s)
    return result
  }
  maybe(m: Move) {
    if (!quote(this.s, m).ok) return false
    this.play(m)
    return true
  }
  goto(scene: Scene, points: Point[]) {
    const h = this.s.hero
    const path = walk(this.s, scene, h.scene === scene ? h : arrivals[scene], points)
    assert.ok(path.length, 'Unreachable in ' + scene + ' ' + JSON.stringify(points))
    Object.assign(h, path.at(-1), { scene })
    if (!this.s.visits.includes(scene)) this.s.visits.push(scene)
  }
  approach(id: Person) {
    const p = whereabouts(this.s, id)
    this.goto(p.scene, perimeter({ ...p, w: 1, h: 1 }))
  }
  search(id: string) {
    const scene = leads[id].scene
    const spot = sites(scene).find((x) => x.id === id)!
    this.goto(scene, perimeter(spot))
    this.play({ type: 'search', id })
  }
  story(person: Person, option = 0) {
    this.approach(person)
    this.maybe({ type: 'visit', person })
    this.play({ type: 'quest', person })
    this.play({ type: 'finish', person, option })
  }
  industry() {
    for (const kind of ['coal', 'ore', 'arsenal'] as const) {
      const { x, y } = suggest(this.s, kind)!
      this.play({ type: 'build', kind, x, y })
      const other = this.s.nextId - 1
      this.play(
        kind === 'arsenal' ? { type: 'rail', from: 3, to: other } : { type: 'rail', from: other, to: 3 },
      )
    }
  }
  decide() {
    if (!this.s.event) return
    const fav: Record<string, number> = {
      coal: 1,
      summer: 1,
      autumn: 1,
      winter: 1,
      spy: 0,
      slander: 0,
      vests: 1,
      hunger: 1,
      letter: 0,
      crown: 2,
      heirs: 1,
      spring: 2,
    }
    for (const option of [...new Set([fav[this.s.event.id] ?? 0, 0, 1, 2])]) {
      if (this.maybe({ type: 'decision', option })) return
    }
    throw Error('No affordable resolution')
  }
  next() {
    this.decide()
    this.play({ type: 'next' })
  }
}

function conquer(r: Run) {
  if (r.s.week < 6 || r.s.stock.cannons < 2) return
  for (const nation of ['east', 'coast'] as const) {
    if (r.s.nations[nation].lands > 0 && !r.s.choices['province:' + nation])
      r.maybe({ type: 'govern', nation, policy: 'charter' })
    if (r.s.nations[nation].status === 'annexed') continue
    if (r.s.army >= 23 && r.s.stock.rifles >= 20 && r.s.stock.food >= 25) {
      if (r.s.nations[nation].status === 'peace') r.maybe({ type: 'diplomacy', nation, action: 'declare' })
      r.maybe({ type: 'battle', nation, tactic: 'siege' })
    }
    break
  }
}

export function conquest(seed: number, observe?: (m: Move, s: State) => void) {
  return playCampaign(new Run('normal', seed, false, observe, 'king'), true)
}

export function peaceful(
  difficulty: Difficulty = 'normal',
  seed = 42,
  reload = false,
  observe?: (m: Move, s: State) => void,
) {
  return playCampaign(new Run(difficulty, seed, reload, observe), false)
}

function playCampaign(r: Run, expand: boolean) {
  r.industry()
  r.search('books')
  r.search('ruins')
  r.search('warehouse')
  r.story('lida')
  r.story('ranger')
  r.story('scribe')
  r.next()
  r.story('smith')
  r.play({ type: 'recipe', id: 6 })
  r.play({ type: 'edict', id: 'levy' })
  r.play({ type: 'cell', id: 'books' })
  r.play({ type: 'cell', id: 'warehouse' })
  r.next()
  r.decide()
  r.play({ type: 'recipe', id: 6 })
  r.play({ type: 'cell', id: 'ruins' })
  r.search('cache')
  r.maybe({ type: 'trial', method: 'justice' })
  r.maybe({ type: 'council', law: 'bread' })
  r.next()
  // Both strategies must pay for everything. Save wood and provisions for sieges and governors.
  for (let i = 0; i < 40 && r.s.mode === 'playing'; i++) {
    r.decide()
    const hard = r.s.difficulty === 'hard'
    const target = hard ? 3 : 2
    const front = r.s.buildings.find((b) => b.kind === 'arsenal')!
    if (front.cannon !== (r.s.stock.cannons < target && r.s.stock.steel >= 3))
      r.play({ type: 'recipe', id: front.id })
    if (!r.s.promise) r.maybe({ type: 'pledge', faction: 'guild' })
    if (!r.s.trial) {
      if (r.s.cult > 25 && r.s.clues > 3) r.maybe({ type: 'edict', id: 'public' })
      if (r.s.clues < 3) r.maybe({ type: 'edict', id: 'watch' })
      r.maybe({ type: 'trial', method: 'justice' })
    }
    if (!r.s.quests.east && r.s.stock.steel >= 6) r.story('east')
    if (!r.s.quests.coast && r.s.stock.wood >= 12) r.story('coast')
    if (!r.s.quests.general && r.s.stock.rifles >= 16 && r.s.army >= 22) r.story('general')
    if (!r.s.quests.north && r.s.stock.coal >= 10) r.story('north')
    if (r.s.stock.ore > 12) r.maybe({ type: 'trade', good: 'ore', buy: false })
    if (r.s.stock.rifles > (hard ? 31 : 23)) r.maybe({ type: 'trade', good: 'rifles', buy: false })
    if (r.s.stock.wood > (expand ? 48 : 27)) r.maybe({ type: 'trade', good: 'wood', buy: false })
    if (r.s.stock.food < (expand ? 78 : 34)) r.maybe({ type: 'trade', good: 'food', buy: true })
    if (r.s.stock.coal < 6 && r.s.week % 16 >= 10) r.maybe({ type: 'trade', good: 'coal', buy: true })
    if (r.s.authority < (hard ? 80 : 70) && r.s.stock.food >= 54) r.maybe({ type: 'edict', id: 'relief' })
    if (r.s.army < (hard ? 36 : 30) && r.s.stock.food >= 38) r.maybe({ type: 'edict', id: 'levy' })
    if (r.s.nations.north.favor < 21) r.maybe({ type: 'diplomacy', nation: 'north', action: 'gift' })
    if (expand) conquer(r)
    else
      for (const n of ['coast', 'east'] as const) {
        const state = r.s.nations[n]
        if (state.status === 'ally') continue
        if (state.favor < 70) r.maybe({ type: 'diplomacy', nation: n, action: 'gift' })
        else r.maybe({ type: 'diplomacy', nation: n, action: 'alliance' })
      }
    for (const law of ['bread', 'service', 'freeguild'] as const)
      if (r.s.laws.length < target) r.maybe({ type: 'council', law })
    for (const tech of ['crop', 'pump', 'supply'] as const)
      if (r.s.techs.length < target) r.maybe({ type: 'tech', tech })
    if (r.s.factions.nobles < 38) r.maybe({ type: 'lobby', faction: 'nobles' })
    if (r.s.factions.guild < 50) r.maybe({ type: 'lobby', faction: 'guild' })
    r.next()
  }
  return r
}
