import { type Area, type Building, type Point, type Season, type State } from '../sim/model'
import { center, distance, point, riverX, tileNoise, unkey } from '../sim/world'
import { between, canvas2d, iso, mapPoint, oval, poly, stroke, translate, type Pen } from './geometry'

function bridge(c: Pen, y: number, w: number) {
  const x = riverX(y)
  const pt = (l: number, d: number, z = 0) => translate(iso(point(x + l, y + d)), 0, -z)
  const a = -2.47,
    b = 2.47,
    r = 0.48 * w
  const panel = (ya: number, yb: number, z: number, color: string) =>
    poly(c, [pt(a, ya, z), pt(a, yb, z), pt(b, yb, z), pt(b, ya, z)], color)
  // Stone abutments, plank deck and brass-capped posts above the waterline.
  panel(-r, r, 0, '#463729')
  poly(c, [pt(a, r), pt(b, r), pt(b, r, -17), pt(a, r, -17)], '#554b44')
  for (let i = 0; i < 30; i++) {
    const l = a + ((b - a) * (i + 0.5)) / 30
    stroke(c, pt(l, -r, 2), pt(l, r, 2), ['#b48c61', '#aa825b', '#b59067', '#c09a72'][i % 4], 7.25)
    stroke(c, pt(l, -r, 3), pt(l, r, 3), '#ffe7b342', 1.5)
  }
  for (const side of [-r, r]) {
    stroke(c, pt(a, side, 3), pt(b, side, 3), '#55412a', 6)
    stroke(c, pt(a, side, 14), pt(b, side, 14), '#422f21', 6)
    stroke(c, pt(a, side, 16), pt(b, side, 16), '#b98753', 3)
    for (let k = 0; k <= 8; k++) {
      const l = a + ((b - a) * k) / 8
      stroke(c, pt(l, side), pt(l, side, 22), '#724625', 8)
      stroke(c, pt(l + 0.025, side), pt(l + 0.025, side, 21), '#996c47', 4)
      oval(c, pt(l, side, 22), 5, 2.6, '#f0ca82')
    }
  }
}
function rail(c: Pen, from: Point, to: Point, part: number) {
  const a = iso(from),
    b = iso(to)
  const dx = to.x - from.x,
    dy = to.y - from.y
  const width = 0.17 / Math.hypot(dx, dy)
  const off = iso(point(-dy * width, dx * width))
  const n = (t: number, s: number) => translate(between(a, b, t), off.x * s, off.y * s)
  if (part === 0) {
    stroke(c, a, b, '#291d19a6', 28)
    stroke(c, a, b, '#68605b', 25)
  } else if (part === 1) {
    for (let i = 0; i < 5; i++) {
      const u = i / 5
      stroke(c, n(u, -1.43), n(u, 1.43), '#302321', 8)
      stroke(c, n(u, -1.38), n(u, 1.38), '#976542', 4.3)
    }
  } else {
    for (const side of [-1, 1]) {
      stroke(c, n(-0.125, side), n(1.125, side), '#291b1c', 5.5)
      stroke(c, translate(n(-0.13, side), 0, -1.5), translate(n(1.13, side), 0, -1.5), '#d5c7ac', 2.3)
    }
  }
}
function railLinks(s: State) {
  const joints: [Point, Point][] = []
  const track = new Set(s.rails)
  const accepts = (b: Building) =>
    b.kind === 'coal' || b.kind === 'ore' || b.kind === 'smelter' || b.kind === 'arsenal'
  for (const k of track) {
    const a = unkey(k)
    let joined = false
    for (const d of [1, 64, -1, -64]) {
      const b = unkey(k + d)
      if (track.has(k + d)) {
        if (d > 0) joints.push([a, b])
        joined = true
      } else if (
        s.buildings.some((f) => accepts(f) && b.x >= f.x && b.y >= f.y && b.x < f.x + f.w && b.y < f.y + f.h)
      ) {
        joints.push([a, b])
        joined = true
      }
    }
    if (!joined) joints.push([point(a.x - 0.35, a.y), point(a.x + 0.35, a.y)])
  }
  return joints
}

function crops(q: Season) {
  const g = canvas2d(360, 226)
  g.translate(180, 115)
  const p = (x: number, y: number) => iso(point(x - 1.5, y - 1.5))
  const rect = (x: number, y: number, w: number, h: number, fill: string) =>
    poly(g, [p(x, y), p(x + w, y), p(x + w, y + h), p(x, y + h)], fill)
  rect(0.05, 0.05, 2.9, 2.9, q === 3 ? '#dcdbca' : '#715137')
  const harvest = q === 2
  for (let i = 0; i < 14; i++) {
    const x = 0.12 + i * 0.2
    rect(x, 0.1, 0.15, 2.8, ['#806a3c', '#827736', '#ac7f38', '#e9f0e9'][q])
    for (let j = 0; j < 31; j++) {
      const d = tileNoise(i, j, 968)
      const u = p(x + d * 0.13, 0.15 + j * 0.089)
      if (q === 3) {
        if (d > 0.83) oval(g, u, 3, 1.5, '#a3a8a5')
        continue
      }
      const h = (q === 0 ? 4 : 12) + d * 7
      for (let k = -1; k < 2; k++) {
        const lean = k * 4 + 2 * d
        stroke(g, u, translate(u, lean, -h * (1 - 0.18 * Math.abs(k))), harvest ? '#d59730' : '#5d7c21', 3.8)
        stroke(
          g,
          u,
          translate(u, lean + 1, -h * (1 - 0.18 * Math.abs(k))),
          harvest ? '#ffdf7c' : d > 0.55 ? '#b6c935' : '#92b83a',
          1.9,
        )
      }
      if (harvest) oval(g, translate(u, 1, -h), 2.4, 3.5, '#ffe597')
    }
  }
  for (const side of [0, 1]) {
    const post = (x: number, h: number) => translate(side ? p(2.92, x) : p(x, 2.92), 0, -h)
    for (let i = 0; i <= 6; i++) {
      const x = 0.08 + i * 0.47
      if (i < 6) {
        stroke(g, post(x, 8), post(x + 0.47, 8), '#684222', 5)
        stroke(g, post(x, 10), post(x + 0.47, 10), '#c09762', 2)
      }
      stroke(g, post(x, 0), post(x, 15), '#79502b', 5)
      oval(g, post(x, 15), 3, 1.5, '#e1c490')
    }
  }
  return g.canvas
}
const fields: Partial<Record<Season, HTMLCanvasElement>> = {}
export class Roads {
  bridges: { p: Point; img: HTMLCanvasElement }[] = []
  joints: [Point, Point][] = []
  farms: Point[] = []
  constructor(s: State) {
    if (s.hero.scene !== 'capital') return
    for (const y of [14, 20.5, 30, 36]) {
      const g = canvas2d(410, 240)
      const p = iso(point(riverX(y), y))
      g.translate(205 - p.x, 120 - p.y)
      bridge(g, y, y === 20.5 ? 2 : 1)
      this.bridges.push({ p, img: g.canvas })
    }
    this.joints = railLinks(s)
    this.farms = s.buildings.filter((b) => b.kind === 'farm').map((f) => iso(center(f)))
  }
  paint(c: Pen, view: Area, q: Season) {
    const mid = mapPoint(center(view)),
      r = distance(mid, mapPoint(view)) + 5
    for (const { p, img } of this.bridges) c.drawImage(img, p.x - 205, p.y - 120)
    for (const p of this.farms) c.drawImage((fields[q] ??= crops(q)), p.x - 180, p.y - 115)
    c.lineCap = 'round'
    for (let layer = 0; layer <= 2; layer++)
      for (const [a, b] of this.joints) if (distance(mid, a) < r) rail(c, a, b, layer)
    c.lineCap = 'butt'
  }
}
