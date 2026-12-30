import { season } from '../sim/core'
import type { Area, Kind, Plan, Point, Season, State } from '../sim/model'
import {
  areaFor,
  bounded,
  cells,
  center,
  mapSize,
  outdoor,
  placement,
  point,
  tileNoise,
  trackClear,
} from '../sim/world'
import { preferences as prefs } from '../settings'
import type { Textures } from './assets'
import {
  canvas2d,
  glow,
  iso,
  mapPoint,
  oval,
  poly,
  splash,
  stroke,
  tau,
  tile,
  translate,
  within,
  type Camera,
  type Pen,
} from './geometry'
import { Roads } from './ground'
import { Backdrop } from './backdrop'
import { cart, citizen, facility, inhabitants, scenery, shipments, type Figure } from './scenery'
import { sprites } from './sprites'
import { projectArt } from './projects'

type Region = Area & { target: string; mask?: string }
export type Tool = { kind: Kind | 'track'; pos: Point }
export type Frame = {
  width: number
  height: number
  pixel: number
  camera: Camera
  time: number
  hero: Point
  path: Point[]
  odom: number
  hover: string
  mouse: Point | null
  tool: Tool | null
  low: boolean
  focus: string
}
const shade = glow([
  [0, '#281715ba'],
  [0.35, '#2418139c'],
  [0.65, '#2818197a'],
  [1, '#1f161200'],
])
const sun = glow([
  [0, '#fffadcfe'],
  [0.12, '#ffd879ce'],
  [0.35, '#ffb93870'],
  [1, '#ff872000'],
])
const smoke = glow([
  [0, '#ecdfcccd'],
  [0.5, '#ddd4c197'],
  [1, '#fff9e000'],
])
const hover = glow([
  [0, '#fffebb6e'],
  [0.5, '#ffe69699'],
  [1, '#ffd44700'],
])
const maskSize = 64
const masks: Record<string, Uint8ClampedArray> = {}
function mask(textures: Textures, id: string) {
  if (masks[id]) return masks[id]
  const g = canvas2d(maskSize, maskSize)
  if (id === 'palace') g.drawImage(textures.palace, 0, 0, maskSize, maskSize)
  else
    g.drawImage(projectArt[id] ? textures.works : textures.sprites, ...sprites[id], 0, 0, maskSize, maskSize)
  return (masks[id] = g.getImageData(0, 0, maskSize, maskSize).data)
}

function paintSprite(c: Pen, t: Textures, o: Figure) {
  const { art, at, size, height: h } = o
  const x = at.x - size / 2,
    y = at.y - h
  if (art === 'palace') c.drawImage(t.palace, x, y, size, h)
  else {
    if (o.turned) {
      c.save()
      c.translate(at.x * 2, 0)
      c.scale(-1, 1)
    }
    c.drawImage(projectArt[art] ? t.works : t.sprites, ...sprites[art], x, y, size, h)
    if (o.turned) c.restore()
  }
}
function highlights(c: Pen, f: Figure, t: number) {
  const { art, at, size: w, height: h } = f
  if (f.smoke) {
    const x =
      art === 'smelter'
        ? 0.16
        : art === 'coal'
          ? -0.14
          : art === 'arsenal'
            ? 0.23
            : art === 'snowhome'
              ? -0.24
              : 0.22
    const phase = (t + at.x / 9) / 3.5
    const p = translate(at, x * w, -h * (art === 'coal' ? 0.73 : 0.93))
    const opacity = c.globalAlpha
    for (let i = 0; i < 8; i++) {
      const r = (((phase + i * 0.125) % 1) + 1) % 1
      const z = (r * 0.13 + 0.028) * w
      c.globalAlpha = opacity * 0.43 * (1 - r)
      splash(
        c,
        smoke,
        translate(p, Math.sin(r * 8 + t) * w * 0.027 + r * r * w * 0.26, -r * h * 0.58),
        z,
        z * 0.83,
      )
    }
    c.globalAlpha = opacity
    if (art === 'smelter') splash(c, sun, translate(at, -0.18 * w, -0.31 * h), 16 + Math.sin(9 * t) * 3, 24)
  }
  if (art === 'lamp') splash(c, sun, translate(at, 0, -h * 0.87), 26, 22)
  if (art === 'fountain') {
    for (let j = 0; j < 6; j++) {
      const v = (t * 1.1 + j * 0.479) % 1,
        a = (j * tau) / 6
      const p = translate(
        at,
        w * (0.13 + v * 0.17) * Math.cos(a),
        h * (-0.42 + 0.25 * v + Math.sin(a) * (0.055 + v * 0.055)) - Math.sin(v * 3.14) * h * 0.071,
      )
      oval(c, p, w * 0.007, w * 0.015, '#ebffffcb')
    }
  }
  if (art === 'palace') {
    const p = translate(at, 0, -h * 0.963)
    splash(c, sun, p, 36 + Math.sin(t * 1.8) * 8, 29)
    stroke(c, translate(p, -46, 0), translate(p, 46, 0), '#fffad587', 1)
  }
}
function paintActor(c: Pen, t: Textures, o: Figure) {
  const { kind, at, size, height: h, col, row } = o
  const type = kind === 'hero' ? 'hero' : kind === 'court' ? 'court' : 'crowd'
  const cell = type === 'crowd' ? 80 : 120
  c.drawImage(
    t[type],
    col * cell,
    row * cell * 1.2,
    cell,
    cell * 1.2,
    at.x - size / 2,
    at.y - h * 0.898,
    size,
    h,
  )
}
function ring(c: Pen, p: Point, time: number, move: boolean) {
  const ext = move ? 0 : Math.sin(time * 3) * 2
  oval(c, p, 32 + ext, 16 + ext * 0.5, '#f3c95d40')
  c.strokeStyle = '#503d23'
  c.lineWidth = 4
  c.stroke()
  c.strokeStyle = '#ffe092'
  c.lineWidth = 2.5
  c.stroke()
  c.beginPath()
  c.ellipse(p.x, p.y, 38 + ext, 19 + ext * 0.5, 0, 0, tau)
  c.setLineDash([6, 4])
  c.strokeStyle = '#fff5bd'
  c.lineWidth = 1.5
  c.stroke()
  c.setLineDash([])
}
function heroCrest(c: Pen, p: Point) {
  const x = p.x,
    y = p.y
  const shape = [
    point(x - 10, y - 8),
    point(x - 4, y - 4),
    point(x, y - 11),
    point(x + 4, y - 4),
    point(x + 10, y - 8),
    point(x + 7, y + 2),
    point(x, y + 6),
    point(x - 7, y + 2),
  ]
  poly(c, shape, '#ffdd78')
  c.lineWidth = 2
  c.strokeStyle = '#513019'
  c.stroke()
  stroke(c, point(x - 5, y), point(x + 5, y), '#9e521e', 1.65)
}
function mark(c: Pen, p: Point, tag: string, active: boolean) {
  const r = active ? 14.5 : 12.5
  const danger = tag === 'issue'
  const fill = danger ? '#963b30' : tag === '?' ? '#195852' : tag === '!' ? '#ab411d' : '#213133'
  const shape = (v: number) => [
    point(p.x, p.y - v),
    point(p.x + v * 0.87, p.y),
    point(p.x, p.y + v),
    point(p.x - v * 0.87, p.y),
  ]
  poly(c, shape(r + 3), '#483121da')
  poly(c, shape(r + 1), '#ffdd84')
  poly(c, shape(r - 1), fill)
  const label =
    (
      { lead: '✦', issue: '!', pause: 'Ⅱ', works: '+', ore: '◆', coal: '◆', door: '↑' } as Record<
        string,
        string
      >
    )[tag] || tag
  c.fillStyle = tag === 'ore' ? '#ff9562' : '#ffe7a3'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = 'bold 15px Georgia, serif'
  c.fillText(label, p.x, p.y + 1)
}
function nameplate(c: Pen, p: Point, title: string, selected: boolean, width: number): Region {
  c.font = '700 ' + (prefs.large ? 15 : 13) + 'px "Manrope Variable",sans-serif'
  const w = Math.ceil(c.measureText(title).width) + 23,
    h = prefs.large ? 32 : 27
  const l = Math.max(4, Math.min(width - w - 4, Math.round(p.x - w / 2))),
    b = Math.round(p.y)
  c.beginPath()
  if (c.roundRect) c.roundRect(l, b - h, w, h, 5)
  else c.rect(l, b - h, w, h)
  c.fillStyle = selected ? '#362517f7' : '#0a191df0'
  c.fill()
  c.strokeStyle = selected ? '#ffdb85' : '#dcb571be'
  c.lineWidth = 1.25
  c.stroke()
  c.fillStyle = selected ? '#ffe3a4' : '#fff2d4'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(title, l + w * 0.5, b - h * 0.5)
  return { x: l, y: b - h, w, h, target: '' }
}
function sea(c: Pen, t: number, n: number, view: Area, city: boolean) {
  const winds = city ? 320 : 136
  for (let i = 0; i < winds; i++) {
    const angle = i * 2.39996
    const r = n * (0.545 + tileNoise(i, 7) * 0.25)
    const p = iso(point(n / 2 + Math.cos(angle) * r, n / 2 + Math.sin(angle) * r))
    if (!within(p, view)) continue
    const phase = (i * 1.919 + t * 0.35) % 1
    const x = p.x + phase * 27
    const w = 5 + phase * 15
    const a = Math.sin(phase * Math.PI)
    stroke(
      c,
      point(x - w, p.y + phase * 8),
      point(x + w, p.y + phase * 8),
      'rgba(244,255,245,' + 0.45 * a + ')',
      1.8,
    )
    stroke(
      c,
      point(x - w - 9, p.y + phase * 8 + 4),
      point(x, p.y + phase * 8 + 4),
      'rgba(244,255,245,' + 0.22 * a + ')',
      1.25,
    )
  }
}
function weather(c: Pen, t: number, w: number, h: number, q: Season, indoors: boolean) {
  const count = Math.min(q === 3 && !indoors ? 185 : 65, Math.floor((w * h) / (q === 3 ? 5600 : 19600)) + 14)
  const speeds = [25, 9, 42, 54]
  const palette = ['#ffcad5', '#ffec82', '#dd7023', '#fbffff']
  for (let i = 0; i < count; i++) {
    const v = tileNoise(i, 2, 52),
      u = tileNoise(i, 1, 52)
    const x =
      ((u * w + Math.sin(i + t) * 18 + (w + 48) + t * (v + 0.22) * (indoors ? 2 : q === 3 ? 18 : 14)) %
        (w + 48)) -
      24
    const y =
      ((((v * h + (indoors ? -9 : speeds[q]) * t * (0.54 + u)) % (h + 40)) + (h + 40)) % (h + 40)) - 20
    const r = 1.35 + 2.7 * v
    c.globalAlpha = indoors
      ? 0.26 + 0.23 * Math.sin(t + i)
      : q === 1
        ? 0.21 + 0.19 * Math.sin(t + i)
        : 0.36 + v * 0.48
    if (indoors || q === 3 || q === 1)
      oval(c, point(x, y), r * 0.59, r * 0.59, indoors ? '#ffe49b' : palette[q])
    else {
      c.beginPath()
      c.ellipse(x, y, r * 0.67, r * 1.23, Math.sin(t * 2.5 + i) * 1.7, 0, tau)
      c.fillStyle = palette[q]
      c.fill()
    }
  }
  c.globalAlpha = 1
  if (!indoors && t % 37 < 9) {
    const time = t % 37
    for (let i = 0; i < 4; i++) {
      const x = w * (time / 7 - 0.13) - i * 52,
        y = h * (0.3 - 0.21 * Math.sin(time * 0.55)) + i * 16 + Math.sin(i) * 24
      const k = Math.sin(t * 8 - i) * 4
      c.beginPath()
      c.moveTo(x - 17, y + k - 4)
      c.quadraticCurveTo(x - 6, y + k - 4, x, y)
      c.quadraticCurveTo(x + 5, y + k - 7, x + 11, y + k - 8)
      c.lineWidth = 2
      c.strokeStyle = '#3c3130ab'
      c.stroke()
    }
  }
}

export class Painter {
  private roads: Roads
  private scenery: ReturnType<typeof scenery>
  private carts: ReturnType<typeof shipments>
  private hitZones: Region[] = []
  private backdrop = new Backdrop()
  constructor(
    private s: State,
    private t: Textures,
    forecast: Plan,
  ) {
    this.roads = new Roads(s)
    this.scenery = scenery(s, forecast)
    this.scenery.figures.sort((a, b) => a.depth - b.depth)
    this.carts = shipments(s, forecast)
  }
  hit(p: Point) {
    for (let i = this.hitZones.length - 1; i >= 0; i--) {
      const r = this.hitZones[i]
      if (!within(p, r)) continue
      if (r.mask) {
        const x = Math.floor(((p.x - r.x) / r.w) * maskSize),
          y = Math.floor(((p.y - r.y) / r.h) * maskSize)
        if (mask(this.t, r.mask)[(y * maskSize + x) * 4 + 3] < 38) continue
      }
      return r.target
    }
    return ''
  }
  paint(c: Pen, f: Frame) {
    const { width: w, height: h, camera: cam, pixel: d, hover: hot, low, tool } = f
    const { s, t } = this
    const time = prefs.motion ? f.time : 1.03
    const q = season(s)
    const scene = s.hero.scene,
      inside = !outdoor(scene)
    const n = mapSize(scene),
      zoom = cam.z
    const view = { x: cam.x - w / 2 / zoom, y: cam.y - h / 2 / zoom, w: w / zoom, h: h / zoom }
    const screen = (p: Point) => point((p.x - view.x) * zoom, (p.y - view.y) * zoom)
    const visible = (o: Figure) =>
      o.at.x + o.size * 0.7 > view.x &&
      o.at.x - o.size * 0.7 < view.x + view.w &&
      o.at.y + o.size * 0.25 > view.y &&
      o.at.y - o.height * 1.4 < view.y + view.h
    const transform = (dst: Pen, scale: number, v: Area) => {
      dst.setTransform(scale, 0, 0, scale, -v.x * scale, -v.y * scale)
      dst.imageSmoothingEnabled = true
      dst.imageSmoothingQuality = prefs.quality === 'high' ? 'medium' : 'low'
    }
    const scale = d * zoom
    const actors = inhabitants(s, time, f.hero, !!f.path.length, f.odom)
    // Fade only the props that actually hide a main character.
    const faded = new Set<Figure>()
    if (!inside)
      for (const o of this.scenery.figures) {
        if (o.height < 56) continue
        if (
          actors.some(
            (a) =>
              a.at.y <= o.depth + 3 &&
              a.at.y >= o.at.y - o.height * 0.9 &&
              Math.abs(a.at.x - o.at.x) < o.size * 0.38 + 12 &&
              a.at.y - 44 < o.at.y - 10,
          )
        )
          faded.add(o)
      }
    const opacity = (o: Figure) => (tool && o.kind === 'sprite' && !o.target ? 0.44 : faded.has(o) ? 0.37 : 1)
    const drawGround = (c: Pen, whole: Area, bake: boolean, view: Area = whole) => {
      transform(c, scale, whole)
      c.fillStyle = inside ? '#142022' : '#245b68'
      c.fillRect(view.x - 1, view.y - 1, view.w + 2, view.h + 2)
      if (inside) {
        const glow = c.createRadialGradient(0, 240, 80, 0, 240, 920)
        glow.addColorStop(0, '#856344')
        glow.addColorStop(0.71, '#263032')
        glow.addColorStop(1, '#10191c')
        c.fillStyle = glow
        c.fillRect(view.x - 1, view.y - 1, view.w + 2, view.h + 2)
        if (scene === 'hall') c.drawImage(t.ground, -839, -344, 1678, 1118)
        else c.drawImage(t.ground, -936, -304, 1872, 1095)
      } else {
        c.drawImage(t.ground, -(n + 4) * 56, -140, (n + 4) * 112, (n + 4) * 56)
        this.roads.paint(c, view, q)
      }
      if (tool) {
        const m = mapPoint(center(view))
        const range = Math.min(44, Math.ceil((view.w / 2 + view.h) / 112) + 2)
        for (let y = Math.max(0, Math.floor(m.y) - range); y <= Math.min(43, m.y + range); y++) {
          for (let x = Math.max(0, Math.floor(m.x) - range); x <= Math.min(43, m.x + range); x++) {
            if (!bounded('capital', x, y)) continue
            const p = iso({ x, y })
            if (
              p.x < view.x - 60 ||
              p.x > view.x + view.w + 60 ||
              p.y < view.y - 32 ||
              p.y > view.y + view.h + 32
            )
              continue
            tile(c, p, '#e9f4da4c', '#152f2d22')
          }
        }
      }
      for (const o of this.scenery.figures) {
        const { at: p, shadow: r, size } = o
        if (
          !r ||
          p.x + r * 1.5 < view.x ||
          p.x - r > view.x + view.w ||
          p.y + r < view.y ||
          p.y - size * 0.68 > view.y + view.h
        )
          continue
        const base = translate(p, 0, -size * 0.16)
        if (!low) splash(c, shade, translate(base, size * 0.16, -size * 0.08), r * 1.16, r * 0.62)
        splash(c, shade, base, r, r * 0.46)
      }
      if (bake)
        for (const o of this.scenery.figures) {
          if (o.kind !== 'sprite') continue
          const { at, size, height } = o
          if (
            at.x + size / 2 < view.x ||
            at.x - size / 2 > view.x + view.w ||
            at.y < view.y ||
            at.y - height > view.y + view.h
          )
            continue
          c.globalAlpha = opacity(o)
          paintSprite(c, t, o)
        }
      c.globalAlpha = 1
    }
    this.hitZones = []
    const baked = this.backdrop.render(
      c,
      view,
      scale,
      [low, !!tool, prefs.quality].join('-'),
      faded,
      drawGround,
    )
    transform(c, scale, view)
    if (!low && prefs.motion && !inside) sea(c, time, n, view, scene === 'capital')
    if (f.path.length) {
      for (const p of f.path) {
        const a = iso(p)
        oval(c, a, 6, 3.6, '#79452b')
        oval(c, a, 4, 2.5, '#ffe2a7')
      }
      tile(c, iso(f.path[f.path.length - 1]), '#fae3a7', '#efc6705e', 41)
    } else if (f.mouse && !hot && !tool && bounded(scene, f.mouse.x, f.mouse.y))
      tile(c, iso(f.mouse), '#ffe6b4bd', '#fcf2b732', 45)

    const figures = this.scenery.figures.filter(visible)
    const player = actors[actors.length - 1].at
    for (const o of actors) if (visible(o)) figures.push(o)
    for (const walker of this.scenery.walkers) {
      const o = citizen(walker, time + 5)
      if (!visible(o) || actors.some((a) => Math.abs(o.at.x - a.at.x) < 34 && Math.abs(o.at.y - a.at.y) < 32))
        continue
      figures.push(o)
    }
    for (const flow of this.carts) {
      const o = cart(flow, time)
      if (visible(o)) figures.push(o)
    }
    figures.sort((a, b) => a.depth - b.depth)
    for (const o of figures) {
      const { at: p, shadow: r, size: w, kind: k } = o
      if (r && k !== 'sprite') splash(c, shade, p, r, r * 0.46)
      if (o.target && (hot === o.target || f.focus === o.target) && k !== 'spot')
        splash(c, hover, p, w * 0.64, w * 0.26)
    }
    ring(c, player, time, !!f.path.length)
    const tags: Region[] = []
    const moving: Area[] = []
    for (const o of figures) {
      const { kind, at, size, height, art, target } = o
      const p = screen(at),
        sw = size * zoom,
        sh = height * zoom
      const actor = kind === 'court' || kind === 'hero'
      if (kind === 'spot') {
        this.hitZones.push({ x: p.x - 56 * zoom, y: p.y - 68 * zoom, w: 112 * zoom, h: 116 * zoom, target })
      } else if (kind === 'sprite' || kind === 'cart') {
        if (kind === 'cart') {
          paintSprite(c, t, o)
          moving.push({ x: at.x - size / 2, y: at.y - height, w: size, h: height })
        } else if (!baked) {
          c.globalAlpha = opacity(o)
          paintSprite(c, t, o)
        } else if (opacity(o) === 1) {
          // The scenery is already in the backdrop. Restore just the parts in front of a moving figure.
          let clipped = false
          for (const a of moving) {
            if (
              a.x > at.x + size * 0.5 ||
              a.x + a.w < at.x - size * 0.5 ||
              a.y > at.y ||
              a.y + a.h < at.y - height
            )
              continue
            if (!clipped) {
              c.save()
              c.beginPath()
              clipped = true
            }
            c.rect(a.x, a.y, a.w, a.h)
          }
          if (clipped) {
            c.clip()
            paintSprite(c, t, o)
            c.restore()
          }
        }
        c.globalAlpha = opacity(o)
        if (kind === 'cart' && o.tag !== 'coal') {
          const color = o.tag === 'steel' ? '#bdd2df' : '#d47832'
          for (let i = 0; i < 5; i++)
            oval(c, translate(at, Math.sin(i * 2) * 8, -height * 0.7 + Math.cos(i * 2) * 3), 4, 2.9, color)
        }
        if (!low) highlights(c, o, time)
        c.globalAlpha = 1
        if (target) this.hitZones.push({ x: p.x - sw / 2, y: p.y - sh, w: sw, h: sh, mask: art, target })
      } else {
        paintActor(c, t, o)
        moving.push({ x: at.x - size * 0.5, y: at.y - height * 0.9, w: size, h: height })
        if (actor) {
          const r = Math.max(19, sw * 0.266)
          tags.push({ x: p.x - r, y: p.y - sh * 0.86, w: r * 2, h: sh * 0.86 + 9, target })
        }
      }
    }
    if (tool) {
      const area = tool.kind === 'track' ? { ...tool.pos, w: 1, h: 1 } : areaFor(tool.kind, tool.pos)
      const can = tool.kind === 'track' ? trackClear(s, tool.pos) : !placement(s, tool.kind, tool.pos)
      if (can && tool.kind !== 'track') {
        c.globalAlpha = 0.76
        paintSprite(c, t, facility(tool.kind, area, '', ''))
        c.globalAlpha = 1
      }
      for (const p of cells(area))
        tile(c, iso(p), can ? '#caff9f' : '#ffb0a2', can ? '#65c45e65' : '#d24c4271')
      const at = iso(center(area))
      splash(c, can ? hover : shade, at, 48, 24)
    }
    c.setTransform(d, 0, 0, d, 0, 0)
    if (!low && prefs.motion) weather(c, time, w, h, q, inside)
    const plates: Region[] = []
    for (const o of figures) {
      const { at, tag, title, target, kind } = o
      if (!target) continue
      const selected = hot === target || f.focus === target
      const body = kind === 'hero' || kind === 'court'
      const named =
        selected ||
        (prefs.names &&
          (kind === 'court' ||
            target.startsWith('facility:') ||
            (!target.startsWith('site:home') && o.size > 220))) ||
        (kind === 'court' && target === 'talk:lida' && s.guide && !s.quests.lida) ||
        kind === 'spot' ||
        (!!tool && (tag === 'coal' || tag === 'ore'))
      const height = body ? o.height * 0.86 : kind === 'spot' ? 0 : o.height * 0.88
      const p = screen(translate(at, 0, -height))
      const bob = Math.sin(time * 2 + at.x) * 2
      if (kind === 'hero') heroCrest(c, translate(p, 0, -9 + bob))
      else if (tag && !tool && (zoom > 0.38 || kind === 'court' || kind === 'spot' || selected)) {
        const k = translate(p, 0, -14 + bob)
        mark(c, k, tag, selected)
        tags.push({ x: k.x - 17, y: k.y - 17, w: 34, h: 34, target })
      }
      if (named && (!tool || tag === 'coal' || tag === 'ore')) {
        const doorBelow = ['site:exit', 'site:downstairs'].includes(target)
        const k = translate(p, 0, doorBelow ? 38 : tag || kind === 'hero' ? -31 : -6)
        const heroAt = screen(player)
        if (
          kind !== 'hero' &&
          kind !== 'court' &&
          Math.abs(heroAt.x - k.x) < 112 &&
          k.y > heroAt.y - 111 * zoom &&
          k.y < heroAt.y + 33
        ) {
          k.y = doorBelow ? heroAt.y + 45 : heroAt.y - 110 * zoom - 16
        }
        if (selected && k.y < 90) k.y = Math.min(h - 75, Math.max(106, screen(at).y - 10))
        const size = nameplate(c, k, title, selected, w)
        plates.push({ ...size, target })
      }
    }
    this.hitZones.push(...tags, ...plates)
  }
}
