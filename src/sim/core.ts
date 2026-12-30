import { built } from '../content/works'
import { resource, seasonNames, person, faction } from '../content/catalog'
import {
  factions,
  goods,
  nations,
  people,
  type Cargo,
  type Cost,
  type Difficulty,
  type Effect,
  type Foreign,
  type Nation,
  type Season,
  type Sex,
  type State,
  type Stock,
} from './model'
import { country } from '../content/catalog'
import { arrivals, createBuilding, lots, point } from './world'

export const clamp = (n: number, min = 0, max = 100) => Math.max(min, Math.min(max, n))
export const sign = (n: number) => (n > 0 ? '+' + n : String(n).replace('-', '−'))
export const recordOf = <K extends string, V>(keys: readonly K[], create: (id: K) => V) =>
  Object.fromEntries(keys.map((id) => [id, create(id)])) as Record<K, V>
export const emptyStock = (): Stock => recordOf(goods, () => 0)
export const season = (s: Pick<State, 'week'>) => (Math.floor(s.week / 4) % 4) as Season
export const dateOf = (week: number) =>
  seasonNames[season({ week })] + ' · ' + ((week % 4) + 1) + ' нед. · ' + (1 + Math.floor(week / 16)) + ' г.'
export const maxSeals = (s: State) =>
  (s.difficulty === 'story' ? 4 : 3) + Number(s.laws.includes('assembly')) + Number(built(s, 'school'))
export const safeName = (n: string) =>
  Array.from(
    n
      .trim()
      .replace(/[<>&"'\x00-\x1F\x7F]/g, '')
      .replace(/\s+/g, ' '),
  )
    .slice(0, 22)
    .join('')
export const owns = (s: State, k: Nation) => ['ally', 'annexed'].includes(s.nations[k].status)
export const allies = (s: State) => nations.filter((n) => owns(s, n))
export const wars = (s: State) => nations.filter((n) => s.nations[n].status === 'war')
export const lands = (s: State) => 2 + nations.reduce((a, n) => a + s.nations[n].lands, 0)
export const loyal = (s: State, id: (typeof people)[number]) =>
  s.quests[id] === 'done' && s.relations[id] >= 50
export const spending = (s: State, cost: Cost): string => {
  if ((cost.seals || 0) > s.seals) return 'Не хватает печатей. Завершите неделю.'
  const missing = goods.filter((g) => s.stock[g] < (cost[g] || 0))
  if (!missing.length) return ''
  return 'Не хватает · ' + missing.map((g) => resource[g] + ' ' + ((cost[g] || 0) - s.stock[g])).join(', ')
}
export const deduct = (s: State, cost: Cost) => {
  s.seals -= cost.seals || 0
  for (const g of goods) s.stock[g] -= cost[g] || 0
}
export const combine = (target: Cargo, change: Cargo) => {
  for (const g of goods) if (change[g]) target[g] = (target[g] || 0) + change[g]!
}
export function adjust(s: State, e: Effect) {
  for (const k of goods) s.stock[k] = clamp(s.stock[k] + (e[k] || 0), 0, 999999)
  for (const k of factions) s.factions[k] = clamp(s.factions[k] + (e[k] || 0))
  s.authority = clamp(s.authority + (e.authority || 0))
  s.cult = s.trial ? 0 : clamp(s.cult + (e.cult || 0))
  s.clues = clamp(s.clues + (e.clues || 0))
  s.army = clamp(s.army + (e.army || 0), 0, 999)
  s.seals = clamp(s.seals + (e.seals || 0), 0, 12)
  if (e.person) s.relations[e.person] = clamp(s.relations[e.person] + (e.relation || 0))
  if (e.nation) s.nations[e.nation].favor = clamp(s.nations[e.nation].favor + (e.favor || 0))
}
export const note = (s: State, message: string) => {
  s.journal.unshift({ week: s.week, text: message })
  if (s.journal.length > 100) s.journal.length = 100
}
export const rng = (s: State) => {
  s.seed = (Math.imul(1664525, s.seed) + 1013904223) >>> 0
  return s.seed / 4294967296
}
export function newGame(
  sex: Sex = 'queen',
  name = '',
  difficulty: Difficulty = 'normal',
  seed = 7941,
  guide = true,
): State {
  const easy = difficulty === 'story',
    hard = difficulty === 'hard'
  const ai = (id: Nation): Foreign => ({
    status: 'peace',
    trade: false,
    agent: false,
    lands: 0,
    truce: 0,
    invasion: 0,
    favor: country[id].start + (easy ? 8 : hard ? -4 : 0),
    army: country[id].power + (easy ? -10 : hard ? 9 : 0),
  })
  return {
    version: 1,
    week: 0,
    seed: seed >>> 0,
    difficulty,
    mode: 'playing',
    outcome: '',
    hero: {
      ...arrivals.capital,
      sex,
      name: safeName(name) || (sex === 'king' ? 'Леон' : 'Элиана'),
      scene: 'capital',
      dir: 0,
    },
    stock: {
      ...emptyStock(),
      gold: easy ? 420 : hard ? 245 : 300,
      food: easy ? 96 : hard ? 50 : 70,
      wood: easy ? 52 : 38,
      coal: 4,
      steel: 8,
      rifles: 8,
    },
    tax: 10,
    authority: easy ? 54 : hard ? 39 : 46,
    cult: easy ? 34 : hard ? 55 : 46,
    clues: 0,
    cells: [],
    trial: '',
    seals: easy ? 4 : 3,
    army: 18,
    guards: 0,
    revolts: 0,
    promise: null,
    factions: { folk: 52, guild: 47, nobles: 43 },
    relations: recordOf(people, (k) => (k === 'lida' ? 25 : k === 'general' ? 20 : 10)),
    nations: recordOf(nations, ai),
    laws: [],
    techs: [],
    quests: {},
    choices: {},
    used: [],
    finds: [],
    visits: ['capital'],
    buildings: [
      createBuilding('farm', point(16, 31), 1),
      createBuilding('mill', point(8, 15), 2),
      createBuilding('smelter', lots.smelter, 3),
    ],
    rails: [],
    nextId: 4,
    event: null,
    history: [],
    delayed: [],
    report: null,
    journal: [{ week: 0, text: 'Двор принёс присягу. Печать и ключи от казны теперь у вас.' }],
    progress: { steel: 0, arms: 0, victories: 0, winters: 0, peak: 2 },
    guide,
  }
}
export function goodsText(e: Effect): string {
  const labels = {
    ...resource,
    ...faction,
    authority: 'Авторитет',
    cult: 'Братство',
    clues: 'Улики',
    army: 'Солдаты',
    seals: 'Печати',
    relation: e.person ? person[e.person].name : 'Отношения',
    favor: e.nation ? country[e.nation].name : 'Расположение',
  }
  return [...goods, ...factions, 'authority', 'cult', 'clues', 'army', 'seals', 'relation', 'favor']
    .map((id) => {
      const k = id as keyof typeof labels
      return e[k] ? labels[k] + ' ' + sign(e[k]!) : ''
    })
    .filter(Boolean)
    .join(' · ')
}
