import { z } from 'zod'
import { building } from '../content/catalog'
import { eventById } from '../content/events'
import { cellsOfAsh, leads } from '../content/stories'
import { factions, goods, kinds, laws, nations, people, techs, type State } from './model'
import {
  accessibleCity,
  bounded,
  bridge,
  capitalSites,
  cells,
  deposits,
  grid,
  key,
  obstacles,
  overlap,
  road,
  same,
  trackClear,
  unkey,
} from './world'
import { safeName } from './core'

const int = z.int().nonnegative().max(9999999)
const percent = z.int().min(0).max(100)
const line = z
  .string()
  .max(1800)
  .regex(/^[^<>]*$/u)
const bool = z.boolean()
const scene = z.enum(['capital', 'hall', 'archive', ...nations])
const textId = z
  .string()
  .max(80)
  .regex(/^[a-zA-Z0-9_:-]+$/)
const xy = { x: z.int().min(0).max(43), y: z.int().min(0).max(43) }
const change = z.int().min(-999999).max(999999)
const delta = z.record(z.enum(goods), change)
const stateSpec = z.strictObject({
  version: z.literal(1),
  mode: z.enum(['playing', 'won', 'free', 'lost']),
  difficulty: z.enum(['story', 'normal', 'hard']),
  outcome: line,
  hero: z.strictObject({
    ...xy,
    name: z
      .string()
      .min(1)
      .refine((s) => safeName(s) === s),
    sex: z.enum(['king', 'queen']),
    scene,
    dir: z.int().min(0).max(7),
  }),
  week: int,
  seed: z.int().min(0).max(4294967295),
  stock: z.record(z.enum(goods), int),
  tax: z.union([z.literal(5), z.literal(10), z.literal(15), z.literal(20)]),
  authority: percent,
  cult: percent,
  clues: percent,
  seals: int.max(12),
  army: int.max(999),
  guards: int.max(4),
  revolts: int.max(3),
  cells: z.array(textId.refine((v) => cellsOfAsh.some((c) => c.id === v))).max(3),
  trial: z.enum(['', 'mercy', 'justice', 'fire']),
  promise: z.strictObject({ house: z.enum(factions), due: int, target: int }).nullable(),
  factions: z.record(z.enum(factions), percent),
  laws: z.array(z.enum(laws)).max(laws.length),
  techs: z.array(z.enum(techs)).max(techs.length),
  nations: z.record(
    z.enum(nations),
    z.strictObject({
      favor: percent,
      army: int,
      status: z.enum(['peace', 'war', 'ally', 'annexed']),
      trade: bool,
      agent: bool,
      lands: z.int().min(-7).max(2),
      truce: int,
      invasion: int,
    }),
  ),
  relations: z.record(z.enum(people), percent),
  quests: z.partialRecord(z.enum(people), z.enum(['active', 'done'])),
  choices: z.record(textId, textId),
  used: z.array(textId).max(512),
  visits: z.array(scene).max(6),
  finds: z.array(textId.refine((v) => Object.hasOwn(leads, v))).max(32),
  buildings: z
    .array(
      z.strictObject({
        ...xy,
        id: int.positive(),
        kind: z.enum(kinds),
        w: int,
        h: int,
        level: int.min(1).max(3),
        paused: bool,
        cannon: bool,
      }),
    )
    .max(400),
  rails: z.array(int.max(2800)).max(1936),
  nextId: int,
  event: z.strictObject({ id: textId.refine((id) => !!eventById(id)), week: int }).nullable(),
  history: z.array(textId.refine((id) => !!eventById(id))).max(128),
  delayed: z
    .array(
      z.strictObject({
        week: int,
        text: line,
        effect: z.strictObject({
          ...Object.fromEntries(
            [...goods, ...factions, 'authority', 'cult', 'clues', 'army', 'seals', 'relation', 'favor'].map(
              (k) => [k, change.optional()],
            ),
          ),
          person: z.enum(people).optional(),
          nation: z.enum(nations).optional(),
        }),
      }),
    )
    .max(64),
  report: z
    .strictObject({ week: int, net: delta, changes: z.array(line).max(32), message: z.array(line).max(64) })
    .nullable(),
  journal: z.array(z.strictObject({ week: int, text: line })).max(100),
  progress: z.strictObject({ steel: int, arms: int, victories: int, winters: int, peak: int }),
  guide: bool,
})
export const MAX_SAVE_BYTES = 1024 * 1024
export type Snapshot = { time: number; state: State }
const envelope = z.strictObject({ time: z.int().min(0).max(8640000000000000), state: stateSpec })
const unique = (a: readonly unknown[]) => new Set(a).size === a.length
export function decode(raw: string): Snapshot {
  if (raw.length > MAX_SAVE_BYTES) throw new Error('Сохранение больше 1 МБ.')
  let input: unknown
  try {
    input = JSON.parse(raw)
  } catch {
    throw new Error('Не удалось прочитать JSON.')
  }
  const parsed = envelope.safeParse(input)
  if (!parsed.success) throw new Error('Этот файл повреждён или создан в другой версии игры.')
  const d: Snapshot = parsed.data
  const s = d.state
  let ok = [s.laws, s.cells, s.techs, s.finds, s.visits, s.rails, s.buildings.map((b) => b.id)].every(unique)
  const occupied = new Set<number>()
  for (const b of s.buildings) {
    const size = building[b.kind].size
    if (b.w !== size || b.h !== size || b.id >= s.nextId || capitalSites.some((a) => overlap(a, b)))
      ok = false
    if (b.kind === 'ore' || b.kind === 'coal') {
      if (!deposits.some((a) => same(a, b) && a.kind === b.kind)) ok = false
    } else if (deposits.some((a) => overlap(a, b))) ok = false
    if (!ok) break
    for (const c of cells(b)) {
      if (
        !bounded('capital', c.x, c.y) ||
        road('capital', c.x, c.y) ||
        bridge('capital', c.x, c.y) ||
        occupied.has(key(c))
      )
        ok = false
      occupied.add(key(c))
    }
  }
  if (
    !ok ||
    !accessibleCity(s) ||
    s.rails.some((k) => !trackClear(s, unkey(k))) ||
    !bounded(s.hero.scene, s.hero.x, s.hero.y) ||
    obstacles(s, s.hero.scene).has(key(s.hero)) ||
    (s.event && s.event.week !== s.week)
  )
    throw new Error('Нарушена целостность карты. Загрузите другую копию.')
  return d
}
export function encode(s: State, now = Date.now()): string {
  const state = { ...s, hero: { ...s.hero, ...grid(s.hero) } }
  return JSON.stringify({ time: now, state })
}
export const slots = ['auto', '1', '2', '3', 'backup'] as const
export type Slot = (typeof slots)[number]
export const keyFor = (slot: Slot) => 'kaliostro.v1.save.' + slot
export function readSlot(slot: Slot, store?: Storage): Snapshot | null {
  try {
    const raw = (store || localStorage).getItem(keyFor(slot))
    return raw ? decode(raw) : null
  } catch {
    return null
  }
}
export function writeSlot(s: State, slot: Slot = 'auto', store?: Storage, preserveOld = false): boolean {
  try {
    const storage = store || localStorage
    const raw = encode(s)
    decode(raw)
    if (slot === 'auto') {
      const prev = readSlot('auto', storage)
      if (
        prev &&
        (preserveOld ||
          prev.state.week !== s.week ||
          (s.mode === 'lost' && prev.state.mode !== 'lost') ||
          prev.state.hero.name !== s.hero.name)
      )
        storage.setItem(keyFor('backup'), encode(prev.state, prev.time))
    }
    storage.setItem(keyFor(slot), raw)
    return true
  } catch {
    return false
  }
}

// A tab may be suspended with a game still open. Never let its pagehide or
// visibility handler replace another tab's campaign with a stale snapshot.
export class AutoSaveSession {
  private raw: string | null = null
  private last = ''
  private storage?: Storage
  constructor(store?: Storage) {
    try {
      this.storage = store || localStorage
      this.raw = this.storage.getItem(keyFor('auto'))
      const snapshot = readSlot('auto', this.storage)
      if (snapshot) this.last = encode(snapshot.state, 0)
    } catch {
      this.storage = undefined
    }
  }
  diverged() {
    try {
      return !!this.storage && this.storage.getItem(keyFor('auto')) !== this.raw
    } catch {
      return false
    }
  }
  save(s: State, replace = false): 'ok' | 'conflict' | 'unavailable' {
    if (!this.storage) return 'unavailable'
    if (this.diverged()) return 'conflict'
    const current = encode(s, 0)
    if (current === this.last) return 'ok'
    if (!writeSlot(s, 'auto', this.storage, replace)) return 'unavailable'
    try {
      this.raw = this.storage.getItem(keyFor('auto'))
      this.last = current
      return 'ok'
    } catch {
      return 'unavailable'
    }
  }
}
