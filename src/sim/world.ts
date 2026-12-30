import { building } from '../content/catalog'
import {
  people,
  type Area,
  type Building,
  type Kind,
  type MapPoint,
  type Person,
  type Point,
  type Scene,
  type Site,
  type State,
} from './model'

export const key = (p: Point) => Math.round(p.x) + Math.round(p.y) * 64
export const unkey = (k: number) => ({ x: k % 64, y: Math.floor(k / 64) })
export const grid = (p: Point): Point => ({ x: Math.round(p.x), y: Math.round(p.y) })
export const point = (x: number, y: number) => ({ x, y })
export const center = (a: Area) => point(a.x + (a.w - 1) / 2, a.y + (a.h - 1) / 2)
export const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y
export const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
export const inside = (a: Area, p: Point) => p.x >= a.x && p.y >= a.y && p.x < a.x + a.w && p.y < a.y + a.h
export const overlap = (a: Area, b: Area) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
export const outdoor = (scene: Scene) => scene !== 'hall' && scene !== 'archive'
export const mapSize = (scene: Scene) => (scene === 'capital' ? 44 : outdoor(scene) ? 25 : 14)
export const tileNoise = (x: number, y: number, seed = 0) => {
  let h = Math.imul(x, 2127912217) ^ Math.imul(y, 2654435761) ^ Math.imul(seed, 15125177)
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export const cells = (area: Area) => {
  const result: Point[] = []
  for (let i = 0; i < area.h; i++) for (let j = 0; j < area.w; j++) result.push(point(area.x + j, area.y + i))
  return result
}
export const perimeter = (a: Area): Point[] => {
  const out: Point[] = []
  for (let i = 0; i < a.w; i++) out.push(point(a.x + i, a.y + a.h), point(a.x + i, a.y - 1))
  for (let i = 0; i < a.h; i++) out.push(point(a.x + a.w, a.y + i), point(a.x - 1, a.y + i))
  return out
}
const p = (scene: Scene, x: number, y: number): MapPoint => ({ scene, x, y })
export const arrivals: Record<Scene, Point> = {
  capital: point(17, 20),
  hall: point(11, 6),
  archive: point(9, 5),
  north: point(14, 15),
  east: point(14, 15),
  coast: point(14, 15),
}
export const locations: Record<Person, MapPoint> = {
  lida: p('capital', 19, 21),
  general: p('capital', 25, 22),
  countess: p('hall', 5, 8),
  smith: p('capital', 33, 17),
  baker: p('capital', 17, 22),
  scribe: p('archive', 5, 5),
  ranger: p('capital', 10, 19),
  north: p('north', 11, 13),
  east: p('east', 11, 13),
  coast: p('coast', 11, 13),
}
export function whereabouts(s: State, id: Person): MapPoint {
  if (id === 'north' || id === 'east' || id === 'coast') {
    if (s.nations[id].agent || s.nations[id].status === 'annexed')
      return p('hall', id === 'coast' ? 8 : 4, id === 'north' ? 4 : id === 'coast' ? 8 : 6)
  }
  return locations[id]
}
function site(
  id: string,
  art: string,
  name: string,
  x: number,
  y: number,
  w: number,
  h = w,
  door?: Point,
): Site {
  return { id, art, name, x, y, w, h, door }
}
const homes = [
  [9, 13, 2, 'house'],
  [10, 16, 2, 'blue'],
  [13, 9, 3, 'mansion'],
  [17, 10, 2, 'house'],
  [21, 9, 2, 'blue'],
  [21, 13, 2, 'mansion'],
  [12, 22, 2, 'blue'],
  [12, 25, 2, 'house'],
  [15, 27, 2, 'house'],
  [18, 26, 2, 'mansion'],
  [21, 26, 2, 'blue'],
  [23, 27, 2, 'house'],
  [9, 23, 2, 'cottage'],
  [8, 27, 2, 'cottage'],
  [12, 32, 2, 'cottage'],
  [19, 34, 2, 'cottage'],
  [22, 32, 2, 'cottage'],
  [30, 26, 2, 'blue'],
  [33, 26, 2, 'house'],
  [31, 30, 2, 'cottage'],
  [13, 4, 2, 'cottage'],
  [34, 8, 2, 'cottage'],
] as const
export const capitalSites: Site[] = [
  site('palace', 'palace', 'Королевский дворец', 14, 13, 6, 6, point(16, 19)),
  site('fountain', 'fountain', 'Фонтан Солнца', 21, 21, 2),
  site('market', 'market', 'Рынок', 15, 24, 3, 2),
  site('council', 'council', 'Ратуша', 21, 16, 3),
  site('barracks', 'barracks', 'Казармы', 23, 24, 3, 2),
  site('chapel', 'chapel', 'Часовня', 12, 16, 2, 3),
  site('ruins', 'ruins', 'Сгоревший монастырь', 6, 11, 3),
  site('gate', 'gate', 'Дорога за рубеж', 22, 6, 3, 2),
  site('camp', 'tent', 'Лесная застава', 7, 18, 2),
  site('obelisk', 'statue', 'Памятник первопроходцам', 18, 8, 1),
  site('warehouse', 'barn', 'Старый склад', 31, 22, 2),
  site('farmer', 'wagon', 'Обоз беженцев', 19, 33, 1),
  ...homes.map(([x, y, w, art], i) =>
    site(
      'home' + i,
      art,
      art === 'cottage' ? 'Усадьба' : art === 'mansion' ? 'Усадьба знати' : 'Дом горожан',
      x,
      y,
      w,
    ),
  ),
]
const special: Record<Exclude<Scene, 'capital'>, Site[]> = {
  hall: [
    site('throne', '', 'Трон и совет', 2, 6, 2, 2, point(4, 7)),
    site('upstairs', '', 'В архив · II этаж', 8, 1, 3, 2, point(9, 3)),
    site('exit', '', 'К дворцовым воротам', 12, 5, 2, 3, point(11, 6)),
  ],
  archive: [
    site('books', '', 'Книги долга', 2, 7, 2, 3, point(4, 8)),
    site('downstairs', '', 'В зал · I этаж', 10, 3, 2, 2, point(9, 4)),
    site('cache', '', 'Тайник за портретом', 6, 2, 2, 1, point(6, 3)),
  ],
  north: [],
  east: [],
  coast: [],
}
for (const nation of ['north', 'east', 'coast'] as const) {
  const look = nation === 'north' ? 'fort' : nation === 'east' ? 'eastPalace' : 'coastPalace'
  special[nation] = [
    site('embassy', look, 'Резиденция', 7, 6, 6),
    site('return', 'gate', 'Вернуться в Калиостро', 16, 17, 3),
    site('abroadMarket', 'market', 'Торговый двор', 6, 15, 3, 2),
    site('foreignCourt', 'fountain', 'Городская площадь', 13, 13, 1),
    site('post', 'statue', 'Знак державы', 13, 5, 1),
    site('foreignHome1', nation === 'north' ? 'blue' : 'mansion', 'Квартал послов', 15, 8, 3),
    site('foreignHome2', nation === 'east' ? 'mansion' : 'house', 'Дом мастера', 5, 12, 2),
    site('foreignHome3', nation === 'coast' ? 'blue' : 'cottage', 'Дом торговца', 9, 17, 2),
    site('foreignHome4', 'house', 'Дом горожан', 14, 18, 2),
  ]
}
export const sites = (scene: Scene) => (scene === 'capital' ? capitalSites : special[scene])
export const deposits: { kind: 'coal' | 'ore'; x: number; y: number; w: number; h: number }[] = [
  { kind: 'coal', x: 31, y: 12, w: 2, h: 2 },
  { kind: 'ore', x: 37, y: 13, w: 2, h: 2 },
  { kind: 'coal', x: 37, y: 23, w: 2, h: 2 },
  { kind: 'ore', x: 30, y: 18, w: 2, h: 2 },
]
export const lots: Record<Kind, Point> = {
  farm: point(15, 31),
  mill: point(7, 22),
  coal: point(31, 12),
  ore: point(37, 13),
  arsenal: point(34, 22),
  smelter: point(34, 15),
  barn: point(22, 31),
  fort: point(30, 8),
}
export const quarters = [
  { id: 'royal', name: 'Дворцовая площадь', x: 18, y: 19, icon: 'crown' },
  { id: 'mines', name: 'Заводская слобода', x: 34, y: 15, icon: 'factory' },
  { id: 'field', name: 'Золотые поля', x: 17, y: 31, icon: 'wheat' },
  { id: 'forest', name: 'Дубовая роща', x: 9, y: 16, icon: 'tree' },
  { id: 'town', name: 'Рыночный посад', x: 18, y: 24, icon: 'market' },
  { id: 'gate', name: 'Северные ворота', x: 22, y: 9, icon: 'map' },
]
export const riverX = (y: number) => 27.25 + 1.14 * Math.sin((y - 10) * 0.25) + 0.56 * Math.sin(y * 0.56)
export function water(scene: Scene, x: number, y: number): boolean {
  const n = mapSize(scene)
  if (x < 0 || y < 0 || x >= n || y >= n) return true
  if (!outdoor(scene)) return false
  const m = (n - 1) / 2
  const d = ((x - m) / m) ** 4 + ((y - m) / m) ** 4
  const edge = 0.79 + 0.085 * Math.cos(y * 1.22 + x * 0.47) + 0.08 * Math.sin(x * 0.67 - y * 0.11)
  if (d > edge) return true
  if (scene === 'capital') return Math.abs(x - riverX(y)) < 1.34 + 0.22 * Math.sin(y * 1.13)
  return scene === 'coast' && y > 21 + 1 * Math.sin(x / 4)
}
export function bridge(scene: Scene, x: number, y: number) {
  return scene === 'capital' && [14, 20, 21, 30, 36].includes(y) && Math.abs(x - riverX(y)) < 2.65
}
export function road(scene: Scene, x: number, y: number) {
  if (!outdoor(scene)) return false
  if (scene !== 'capital')
    return (
      ((x === 12 || x === 13) && y > 4 && y < 20) ||
      (y === 13 && x > 3 && x < 21) ||
      (y === 16 && x > 5 && x < 19)
    )
  if (bridge(scene, x, y)) return true
  return (
    ((y === 20 || y === 21) && x > 5 && x < 39) ||
    (y === 14 && x >= 23 && x <= 29) ||
    (x === 20 && y >= 6 && y <= 35) ||
    (y === 30 && x > 9 && x < 34) ||
    (x === 14 && y >= 21 && y <= 32) ||
    (y === 19 && x >= 9 && x <= 19) ||
    (x === 11 && y >= 8 && y <= 20) ||
    (x === 29 && y >= 8 && y <= 31) ||
    (y === 26 && x >= 19 && x <= 29) ||
    (x === 23 && y >= 7 && y <= 14) ||
    (y === 12 && x >= 12 && x <= 23) ||
    (y === 36 && x >= 17 && x <= 32)
  )
}
export function pave(scene: Scene, x: number, y: number) {
  return scene === 'capital'
    ? x >= 12 && x <= 24 && y >= 13 && y <= 26
    : outdoor(scene) && x >= 7 && x <= 17 && y >= 7 && y <= 17
}
export function isForest(scene: Scene, x: number, y: number) {
  if (!outdoor(scene)) return false
  if (scene !== 'capital') return x <= 4 || y <= 4 || x >= 19 || y >= 19
  return x <= 9 || y <= 6 || y >= 36 || x >= 39 || (x >= 30 && y >= 31)
}
export const trees = (scene: Scene, x: number, y: number) => {
  if (water(scene, x, y) || road(scene, x, y) || !outdoor(scene)) return false
  if (scene === 'capital' && deposits.some((a) => inside(a, { x, y }))) return false
  const t = tileNoise(x, y, 19)
  if (isForest(scene, x, y)) return t < 0.44
  if (scene === 'capital' && x >= 29 && x <= 39 && y >= 9 && y <= 24) return false
  if (pave(scene, x, y)) return t < 0.047
  return t < 0.126
}
export const bounded = (scene: Scene, x: number, y: number) => {
  if (!outdoor(scene)) return x >= 2 && y >= 2 && x <= 11 && y <= 11
  return (
    x >= 0 &&
    y >= 0 &&
    x < mapSize(scene) &&
    y < mapSize(scene) &&
    (!water(scene, x, y) || bridge(scene, x, y))
  )
}
export const areaFor = (kind: Kind, p: Point): Area => ({
  x: p.x,
  y: p.y,
  w: building[kind].size,
  h: building[kind].size,
})
export const siteAt = (scene: Scene, p: Point) => sites(scene).find((a) => inside(a, p))
export const buildingAt = (s: State, p: Point) => s.buildings.find((a) => inside(a, p))
export function createBuilding(kind: Kind, p: Point, id: number): Building {
  return { ...areaFor(kind, p), kind, id, level: 1, paused: false, cannon: false }
}
export function obstacles(s: State, scene: Scene, includePeople = false) {
  const block = new Set<number>()
  for (const a of sites(scene)) for (const c of cells(a)) block.add(key(c))
  if (scene === 'capital') for (const b of s.buildings) for (const c of cells(b)) block.add(key(c))
  if (includePeople)
    for (const id of people) {
      const target = whereabouts(s, id)
      if (target.scene === scene) block.add(key(target))
    }
  return block
}
const offsets = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
]
// Breadth-first traversal uses bounded integer tile keys. Orthogonal paths for rails, eight directions for walking.
export function route(
  origins: Point[],
  targets: Point[],
  allow: (x: number, y: number) => boolean,
  diagonals = false,
): Point[] {
  const goal = new Set(targets.map(key))
  if (!goal.size) return []
  const trace = new Int16Array(4096)
  const queue = new Int16Array(4096)
  let count = 0
  for (const start of origins) {
    const k = key(start)
    if (k < 0 || k >= 4096 || trace[k]) continue
    queue[count++] = k
    trace[k] = -1
  }
  for (let pos = 0; pos < count; pos++) {
    const here = queue[pos]
    if (goal.has(here)) {
      const result: Point[] = []
      for (let k = here; k >= 0; k = trace[k] - 1) result.push(unkey(k))
      return result.reverse()
    }
    const a = here % 64,
      b = here >> 6
    for (let i = 0; i < (diagonals ? 8 : 4); i++) {
      const [dx, dy] = offsets[i],
        x = a + dx,
        y = b + dy
      const k = x + y * 64
      if (x < 0 || y < 0 || x > 63 || y > 63 || trace[k] || !allow(x, y)) continue
      if (i > 3 && (!allow(x, b) || !allow(a, y))) continue
      trace[k] = here + 1
      queue[count++] = k
    }
  }
  return []
}
export function walk(
  s: State,
  scene: Scene,
  from: Point,
  targets: Point[],
  block = obstacles(s, scene),
): Point[] {
  const ok = (x: number, y: number) => bounded(scene, x, y) && !block.has(x + 64 * y)
  const origin = grid(from)
  return route(
    [origin],
    targets.filter(({ x, y }) => ok(x, y)),
    ok,
    true,
  )
}
export function railPath(s: State, a: Area, b: Area, lay = false): Point[] {
  const rails = new Set(s.rails)
  const block = lay ? obstacles(s, 'capital', true) : null
  if (block) for (const d of deposits) for (const c of cells(d)) block.add(key(c))
  const ok = (x: number, y: number) =>
    rails.has(x + 64 * y) || (!!block && bounded('capital', x, y) && !block.has(x + 64 * y))
  const usable = (p: Point) => ok(p.x, p.y)
  return route(perimeter(a).filter(usable), perimeter(b).filter(usable), ok)
}
export function trackClear(s: State, p: Point) {
  return (
    bounded('capital', p.x, p.y) &&
    !siteAt('capital', p) &&
    !buildingAt(s, p) &&
    !deposits.some((d) => inside(d, p)) &&
    !people.some((id) => {
      const l = whereabouts(s, id)
      return l.scene === 'capital' && same(l, p)
    })
  )
}
// With corner cutting forbidden, a diagonal step adds no new reachable tiles.
// One flood from the palace checks all doors, witnesses and the hero at once.
const openGround = new Uint8Array(64 * 64)
for (let y = 0; y < 44; y++)
  for (let x = 0; x < 44; x++) openGround[x + 64 * y] = Number(bounded('capital', x, y))
const cityPeople = people.map((id) => locations[id]).filter((p) => p.scene === 'capital')
const entrances = [
  ...cityPeople.map((p) => perimeter({ ...p, w: 1, h: 1 })),
  ...capitalSites
    .filter((site) => !site.id.startsWith('home') || site.id === 'home7' || site.id === 'home17')
    .map((site) => (site.door ? [site.door] : perimeter(site))),
].map((points) => points.map(key))

export function accessibleCity(s: State, extra?: Area) {
  const tiles = openGround.slice()
  for (const k of obstacles(s, 'capital', true)) tiles[k] = 0
  if (extra) for (const p of cells(extra)) tiles[key(p)] = 0
  const start = key(arrivals.capital)
  if (!tiles[start]) return false
  const queue = new Uint16Array(44 * 44)
  let n = 1
  queue[0] = start
  tiles[start] = 2
  for (let i = 0; i < n; i++) {
    const k = queue[i]
    for (const delta of [-64, -1, 1, 64]) {
      const j = k + delta
      if (tiles[j] !== 1) continue
      tiles[j] = 2
      queue[n++] = j
    }
  }
  if (s.hero.scene === 'capital' && tiles[key(s.hero)] !== 2) return false
  return entrances.every((group) => group.some((k) => tiles[k] === 2))
}
export function placement(s: State, kind: Kind, p: Point, thorough = false): string {
  const a = areaFor(kind, p)
  if (
    !Number.isInteger(p.x) ||
    !Number.isInteger(p.y) ||
    cells(a).some((t) => !bounded('capital', t.x, t.y) || bridge('capital', t.x, t.y))
  )
    return 'Здесь нет свободной суши.'
  if (kind === 'coal' || kind === 'ore') {
    if (!deposits.some((d) => d.kind === kind && same(d, a)))
      return kind === 'coal' ? 'Нужен угольный пласт.' : 'Нужна железная жила.'
  } else if (deposits.some((d) => overlap(d, a))) return 'Площадка занята месторождением.'
  if (s.buildings.some((b) => overlap(b, a)) || capitalSites.some((b) => overlap(b, a)))
    return 'Здесь уже есть здание.'
  if (cells(a).some((t) => s.rails.includes(key(t)))) return 'Через площадку проходят рельсы.'
  if (
    people.some((id) => {
      const l = whereabouts(s, id)
      return l.scene === 'capital' && inside(a, l)
    }) ||
    (s.hero.scene === 'capital' && inside(a, grid(s.hero)))
  )
    return 'На площадке кто-то стоит.'
  if (cells(a).some((t) => road('capital', t.x, t.y))) return 'Нужно оставить дорогу свободной.'
  if (inside(a, arrivals.capital) || inside(a, point(16, 19))) return 'Оставьте проход для двора.'
  if (kind === 'farm' && (p.y < 27 || p.x > 24)) return 'Ферме нужна плодородная земля Золотых полей.'
  if (kind === 'mill' && p.x > 12 && p.y < 34) return 'Лесопилке нужна западная или южная опушка.'
  if (thorough && !accessibleCity(s, a)) return 'Оставьте проход к людям и зданиям.'
  return ''
}
export function suggest(s: State, kind: Kind): Point | null {
  const target = lots[kind]
  if (kind === 'coal' || kind === 'ore')
    return deposits.find((d) => d.kind === kind && !placement(s, kind, d, true)) || null
  for (let d = 0; d < 43; d++)
    for (let y = target.y - d; y <= target.y + d; y++)
      for (let x = target.x - d; x <= target.x + d; x++) {
        if (Math.max(Math.abs(x - target.x), Math.abs(y - target.y)) !== d) continue
        if (!placement(s, kind, { x, y }, true)) return { x, y }
      }
  return null
}
