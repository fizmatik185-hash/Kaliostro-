import { building, person } from '../content/catalog'
import { derelict, isDistrict, projectAt, restoration } from '../content/works'
import { personal } from '../content/confidants'
import { leads } from '../content/stories'
import { season } from '../sim/core'
import { people, type Area, type Plan, type Point, type State } from '../sim/model'
import {
  cells,
  center,
  deposits,
  distance,
  isForest,
  key,
  mapSize,
  obstacles,
  outdoor,
  pave,
  point,
  riverX,
  road,
  same,
  sites,
  tileNoise,
  trees,
  unkey,
  walk,
  water,
  whereabouts,
} from '../sim/world'
import { between, direction, iso, translate } from './geometry'
import { sprites } from './sprites'

export type Figure = {
  at: Point
  depth: number
  size: number
  height: number
  shadow: number
  kind: 'sprite' | 'hero' | 'court' | 'crowd' | 'cart' | 'spot'
  art: string
  target: string
  title: string
  tag: string
  row: number
  col: number
  turned: boolean
  smoke: boolean
}
export type Walker = { path: Point[]; duration: number; shift: number; look: number }
type LineCart = { path: Point[]; time: number; shift: number; good: string }
const figurine = (
  at: Point,
  kind: Figure['kind'],
  art: string,
  size: number,
  h: number,
  shadow: number,
  target = '',
  title = '',
  tag = '',
): Figure => ({
  at,
  depth: at.y,
  kind,
  art,
  size,
  height: h,
  shadow,
  target,
  title,
  tag,
  row: 0,
  col: 0,
  turned: false,
  smoke: false,
})
export function sprite(
  art: string,
  pos: Point,
  size: number,
  base = 0,
  shadow = 0.55,
  target = '',
  title = '',
  tag = '',
) {
  const frame = sprites[art]
  const h = frame ? (size * frame[3]) / frame[2] : size
  const o = figurine(
    translate(iso(pos), 0, base * size),
    'sprite',
    art,
    size,
    h,
    size * shadow,
    target,
    title,
    tag,
  )
  o.depth -= size * base * 0.52
  return o
}
export function facility(kind: keyof typeof building, a: Area, target: string, name: string, mark = '') {
  if (kind === 'farm')
    return sprite('farm', translate(center(a), -0.55, -0.25), 168, 0.195, 0.57, target, name, mark)
  return sprite(building[kind].art, center(a), a.w * 109, 0.223, 0.58, target, name, mark)
}

export function inhabitants(s: State, t: number, hero: Point, walking: boolean, odom: number) {
  const all: Figure[] = []
  for (const [i, id] of people.entries()) {
    const p = whereabouts(s, id)
    if (s.hero.scene !== p.scene) continue
    const d = distance(p, hero),
      h = outdoor(p.scene) ? 101 : 129
    const more = s.quests[id] === 'done' ? personal(s, id) : undefined
    const tag = more
      ? more.unlocked && !more.resolved
        ? more.accepted
          ? '?'
          : '!'
        : ''
      : s.quests[id] === 'active'
        ? '?'
        : '!'
    const actor = figurine(iso(p), 'court', '', (h * 5) / 6, h, 26, 'talk:' + id, person[id].name, tag)
    actor.row = i
    actor.col = d < 3.9 ? direction(p, hero) : [1, 0, 7, 1, 7, 1, 7, 7, 1, 0][i]
    all.push(actor)
  }
  const h = outdoor(s.hero.scene) ? 114 : 142
  const actor = figurine(iso(hero), 'hero', '', (h * 5) / 6, h, 27, 'hero', s.hero.name)
  actor.row = s.hero.dir
  actor.col = walking ? 4 + (Math.floor(odom * 11) % 12) : Math.floor(t * 3.7) % 4
  all.push(actor)
  return all
}

function parade(s: State) {
  const scene = s.hero.scene
  if (!outdoor(scene)) return []
  const busy = obstacles(s, scene, true)
  const paths =
    scene === 'capital'
      ? [
          [10, 20, 24, 20, 0],
          [22, 21, 13, 21, 2],
          [20, 25, 20, 15, 1],
          [16, 19, 23, 19, 1],
          [20, 29, 20, 33, 2],
          [24, 21, 35, 21, 0],
          [14, 29, 14, 22, 2],
          [11, 10, 11, 18, 0],
          [20, 10, 20, 13, 1],
          [23, 9, 23, 14, 1],
          [30, 20, 36, 20, 1],
          [29, 16, 29, 25, 0],
          [15, 23, 21, 23, 2],
          [23, 22, 26, 22, 1],
        ]
      : [
          [12, 7, 12, 15, 1],
          [8, 13, 17, 13, 0],
          [10, 16, 18, 16, 2],
          [13, 14, 13, 17, 1],
          [10, 14, 18, 14, 2],
        ]
  const pedestrians: Walker[] = []
  for (const [i, [x, y, u, v, look]] of paths.entries()) {
    const path = walk(s, scene, point(x, y), [point(u, v)], busy)
    if (path.length < 2 || busy.has(key(path[0]))) continue
    pedestrians.push({
      path,
      duration: (path.length - 1) * (0.75 + 0.26 * tileNoise(x, y, 46)),
      shift: i * 4.751,
      look,
    })
  }
  return pedestrians
}
export function citizen(a: Walker, t: number) {
  const d = (t + a.shift) % (2 * a.duration + 5)
  const back = d >= a.duration + 2.5
  const r = ((back ? 2 * a.duration + 2.5 - d : d) * (a.path.length - 1)) / a.duration
  const moving = r >= 0 && r < a.path.length - 1
  const i = Math.max(0, Math.min(a.path.length - 2, Math.floor(r)))
  const l = a.path[i],
    u = a.path[i + 1]
  const here = between(l, u, Math.max(0, Math.min(1, r - i)))
  const h = a.look === 1 ? 88 : 76
  const o = figurine(iso(here), 'crowd', '', (h * 5) / 6, h, 20)
  const dir = back ? direction(u, l) : direction(l, u)
  const b = a.look * 56 + dir * 7 + (moving ? 1 + (Math.floor(d * 8) % 6) : 0)
  o.row = Math.floor(b / 14)
  o.col = b % 14
  return o
}

export function cart(a: LineCart, t: number) {
  const r = (((t + a.shift) % a.time) * (a.path.length - 1)) / a.time
  const i = Math.floor(r)
  const l = a.path[i],
    u = a.path[i + 1]
  const p = between(l, u, r - i)
  const o = sprite('cart', p, 46, 0.14, 0.61)
  o.kind = 'cart'
  o.tag = a.good
  o.turned = (u.x - l.x) * (u.x - l.x) > 0.35
  return o
}
export function shipments(s: State, plan: Plan) {
  const carts: LineCart[] = []
  if (s.hero.scene !== 'capital') return carts
  for (const [i, flow] of plan.shipments.entries()) {
    const a = s.buildings.find((b) => b.id === flow.from)!,
      b = s.buildings.find((b) => b.id === flow.to)!
    const path = [center(a), ...flow.path.map(unkey), center(b)]
    carts.push({ path, time: path.length * 0.65, shift: i * 1.75, good: flow.good })
  }
  return carts
}

export function scenery(s: State, plan: Plan) {
  const scene = s.hero.scene
  const q = season(s)
  const frozen = scene === 'north' || q === 3
  const city = scene === 'capital'
  const n = mapSize(scene)
  const figures: Figure[] = []
  const occupied = obstacles(s, scene, true)
  const add = (f: Figure) => {
    figures.push(f)
    return f
  }
  for (const a of sites(scene)) {
    let { art } = a
    const pos = center(a)
    const hidden = a.id === 'cache' && s.relations.lida < 50 && !s.finds.includes('cache')
    let mark = leads[a.id] && !s.finds.includes(a.id) && !hidden ? 'lead' : ''
    if (!art) {
      if (!hidden) add(figurine(iso(pos), 'spot', '', 60, 52, 0, 'site:' + a.id, a.name, mark || 'door'))
      continue
    }
    let name = a.name
    if (city && isDistrict(a.id)) {
      const project = projectAt(s, a.id)
      art = project || derelict[a.id].art
      name = project ? restoration[project].name : derelict[a.id].name
      if (!project && !mark && (s.week > 0 || s.quests.lida === 'done')) mark = 'works'
    }
    if (frozen && ['house', 'blue'].includes(art)) art = 'snowhome'
    if (scene === 'east' && a.id.includes('Home')) art = 'eastern'
    const w =
      (
        {
          palace: 665,
          chapel: 212,
          statue: 82,
          council: 305,
          barracks: 292,
          market: 272,
          gate: 292,
          ruins: 246,
          fountain: a.w === 1 ? 123 : 208,
          boat: 95,
          tent: 165,
          wagon: 121,
          fort: 535,
          eastPalace: 538,
          coastPalace: 532,
        } as Record<string, number>
      )[art] || a.w * 104
    const o = add(
      sprite(
        art,
        pos,
        w,
        art === 'statue' ? 0.13 : art === 'palace' ? 0.246 : 0.217,
        0.58,
        'site:' + a.id,
        name,
        mark,
      ),
    )
    if (art === 'bakery' || art === 'foundry') o.smoke = true
    if (['house', 'snowhome', 'cottage', 'blue'].includes(art))
      o.smoke = tileNoise(a.x, a.y, 107) < (frozen ? 0.77 : 0.13)
  }
  if (!outdoor(scene)) return { figures, walkers: [] }
  if (city) {
    for (const b of s.buildings) {
      const l = plan.lines.find((a) => a.id === b.id)
      const o = add(
        facility(
          b.kind,
          b,
          'facility:' + b.id,
          building[b.kind].name + ' №' + b.id,
          b.paused ? 'pause' : l?.reason && b.kind !== 'farm' ? 'issue' : b.level > 1 ? String(b.level) : '',
        ),
      )
      o.smoke = !b.paused && !!l?.loads && ['coal', 'smelter', 'arsenal'].includes(b.kind)
    }
    for (const [i, d] of deposits.entries()) {
      if (!s.buildings.some((b) => same(b, d)))
        add(
          sprite(
            d.kind + 'rock',
            center(d),
            151,
            0.16,
            0.56,
            'deposit:' + i,
            d.kind === 'coal' ? 'Угольный пласт' : 'Железная жила',
            d.kind,
          ),
        )
      for (const p of cells(d)) occupied.add(key(p))
    }
    for (const rail of s.rails) occupied.add(rail)
    for (const [x, y] of [
      [14, 19],
      [19, 19],
      [12, 21],
      [24, 21],
      [14, 24],
      [22, 23],
      [20, 11],
      [23, 12],
      [29, 20],
      [20, 32],
      [20, 28],
      [11, 21],
      [13, 26],
      [23, 8],
    ]) {
      if (occupied.has(key({ x, y }))) continue
      add(sprite('lamp', point(x - 0.33, y - 0.34), 38, 0.015, 0.44))
      occupied.add(key({ x, y }))
    }
    for (const [x, y] of [
      [12, 14],
      [13, 14],
      [20, 13],
      [20, 17],
      [20, 18],
      [12, 19],
      [13, 19],
      [24, 17],
      [15, 22],
      [22, 20],
      [21, 24],
      [24, 26],
      [22, 10],
    ]) {
      if (occupied.has(key({ x, y }))) continue
      const p = point(x - 0.12, y - 0.12)
      const good = [12, 13, 20].includes(x) && y !== 19
      add(
        sprite(
          good ? 'cypress' : q === 0 ? 'flower' : frozen ? 'snowfir' : q === 2 ? 'autumn' : 'oak',
          p,
          good ? 52 : 114,
          0.055,
          0.49,
        ),
      )
      add(sprite('bush', translate(p, 0.24, 0.23), 51, 0, 0.48))
      occupied.add(key({ x, y }))
    }
    for (const y of [9, 25, 33]) add(sprite('boat', point(riverX(y), y), 72, 0, 0.5))
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (occupied.has(x + 64 * y) || water(scene, x, y) || road(scene, x, y)) continue
      const v = tileNoise(x, y, 14),
        u = tileNoise(x, y, 44),
        k = tileNoise(x, y, 69)
      const p = point(x + u * 0.47 - 0.24, y + k * 0.47 - 0.24)
      const urban = pave(scene, x, y)
      if (trees(scene, x, y)) {
        const forest = isForest(scene, x, y),
          size = (forest ? 131 : urban ? 89 : 99) + v * (forest ? 64 : 48)
        const evergreen = u < (scene === 'east' ? 0.08 : forest ? 0.42 : 0.21)
        const art = evergreen
          ? frozen
            ? 'snowfir'
            : 'fir'
          : scene === 'east' && k > 0.6
            ? 'cypress'
            : frozen
              ? k > 0.6
                ? 'bare'
                : 'snowfir'
              : q === 2 && k > 0.16
                ? 'autumn'
                : q === 0 && (k > 0.6 || urban)
                  ? 'flower'
                  : 'oak'
        const w = size * (art === 'cypress' ? 0.42 : art === 'fir' || art === 'snowfir' ? 0.86 : 1)
        add(sprite(art, p, w, 0.035, 0.51))
        if (!frozen && k > 0.77) add(sprite('bush', translate(p, 0.32, 0.35), 56, 0, 0.44))
      } else if (!urban && k < 0.13) {
        const art = u < 0.23 || frozen ? 'rock' : 'bush'
        add(sprite(art, p, 34 + v * 46, 0.065, 0.5))
      }
    }
  return { figures, walkers: parade(s) }
}
