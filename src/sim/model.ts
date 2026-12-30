import type { Administration } from './provinces'
import type { Project } from '../content/works'

export const goods = ['gold', 'food', 'wood', 'ore', 'coal', 'steel', 'rifles', 'cannons'] as const
export type Good = (typeof goods)[number]
export type Stock = Record<Good, number>
export type Cargo = Partial<Stock>
export type Cost = Cargo & { seals?: number }
export type Point = { x: number; y: number }
export type Area = Point & { w: number; h: number }
export const factions = ['folk', 'guild', 'nobles'] as const
export type Faction = (typeof factions)[number]
export const nations = ['north', 'east', 'coast'] as const
export type Nation = (typeof nations)[number]
export const people = [
  'lida',
  'general',
  'countess',
  'smith',
  'baker',
  'scribe',
  'ranger',
  ...nations,
] as const
export type Person = (typeof people)[number]
export type Scene = 'capital' | 'hall' | 'archive' | Nation
export const kinds = ['coal', 'ore', 'smelter', 'arsenal', 'farm', 'mill', 'barn', 'fort'] as const
export type Kind = (typeof kinds)[number]
export type Building = Area & { id: number; kind: Kind; level: number; paused: boolean; cannon: boolean }
export type Site = Area & { id: string; art: string; name: string; door?: Point }
export type MapPoint = Point & { scene: Scene }
export const laws = ['bread', 'freeguild', 'service', 'assembly', 'freedom', 'tariff'] as const
export type Law = (typeof laws)[number]
export const techs = ['crop', 'pump', 'lathe', 'rifling', 'supply', 'press'] as const
export type Tech = (typeof techs)[number]
export type Season = 0 | 1 | 2 | 3
export type Difficulty = 'story' | 'normal' | 'hard'
export type Sex = 'queen' | 'king'
export type Campaign = 'playing' | 'won' | 'free' | 'lost'
export type Tactic = 'charge' | 'siege' | 'flank'
export type Foreign = {
  favor: number
  army: number
  status: 'peace' | 'war' | 'ally' | 'annexed'
  trade: boolean
  agent: boolean
  lands: number
  truce: number
  invasion: number
}
export type Hero = MapPoint & { name: string; sex: Sex; dir: number }
export type Memo = { week: number; text: string }
export type EventState = { id: string; week: number }
export type Delayed = { week: number; text: string; effect: Effect }
export type Effect = Cargo &
  Partial<Record<Faction, number>> & {
    authority?: number
    cult?: number
    clues?: number
    army?: number
    seals?: number
    person?: Person
    relation?: number
    nation?: Nation
    favor?: number
  }
export type Report = {
  week: number
  net: Stock
  changes: string[]
  message: string[]
}
export type State = {
  version: 1
  hero: Hero
  difficulty: Difficulty
  mode: Campaign
  outcome: string
  week: number
  seed: number
  stock: Stock
  tax: number
  authority: number
  cult: number
  clues: number
  cells: string[]
  trial: '' | 'mercy' | 'justice' | 'fire'
  seals: number
  army: number
  guards: number
  revolts: number
  factions: Record<Faction, number>
  promise: null | { house: Faction; due: number; target: number }
  laws: Law[]
  techs: Tech[]
  nations: Record<Nation, Foreign>
  relations: Record<Person, number>
  quests: Partial<Record<Person, 'active' | 'done'>>
  choices: Record<string, string>
  used: string[]
  visits: Scene[]
  finds: string[]
  buildings: Building[]
  rails: number[]
  nextId: number
  event: EventState | null
  history: string[]
  delayed: Delayed[]
  report: Report | null
  journal: Memo[]
  progress: { steel: number; arms: number; victories: number; winters: number; peak: number }
  guide: boolean
}
export type Move =
  | { type: 'build'; kind: Kind; x: number; y: number }
  | { type: 'restore'; project: Project }
  | { type: 'upgrade' | 'demolish' | 'toggle' | 'recipe' | 'priority'; id: number }
  | { type: 'rail'; from: number; to: number }
  | { type: 'track'; x: number; y: number }
  | { type: 'tax'; rate: number }
  | { type: 'trade'; good: Exclude<Good, 'gold'>; buy: boolean }
  | { type: 'council'; law: Law }
  | { type: 'lobby' | 'pledge'; faction: Faction }
  | { type: 'tech'; tech: Tech }
  | { type: 'quest' | 'finish' | 'gift' | 'visit' | 'hear' | 'resolve'; person: Person; option?: number }
  | { type: 'edict'; id: string }
  | { type: 'search'; id: string }
  | { type: 'cell'; id: string }
  | { type: 'trial'; method: 'mercy' | 'justice' | 'fire' }
  | {
      type: 'diplomacy'
      nation: Nation
      action: 'treaty' | 'gift' | 'alliance' | 'defect' | 'declare' | 'peace' | 'rupture'
    }
  | { type: 'govern'; nation: Nation; policy: Administration }
  | { type: 'battle'; nation: Nation; tactic: Tactic }
  | { type: 'decision'; option: number }
  | { type: 'next' | 'continue' | 'guide' }
export type Offer = { ok: boolean; reason: string; cost: Cost; description: string; title: string }
export type Result = Offer & { state: State; message: string }
export type Shipment = { from: number; to: number; good: Good; amount: number; path: number[] }
export type Line = { id: number; out: Cargo; input: Cargo; reason: string; loads: number; active: boolean }
export type Plan = {
  net: Stock
  stock: Stock
  shipments: Shipment[]
  lines: Line[]
  balances: { label: string; delta: Cargo }[]
  deficits: Cargo
  changes: Effect
  notes: string[]
}
