import { preferences as prefs } from '../settings'
import { clamp } from '../sim/core'
import { type Plan, type Point, type State } from '../sim/model'
import {
  arrivals,
  bounded,
  distance,
  grid,
  key,
  mapSize,
  obstacles,
  outdoor,
  point,
  same,
  walk,
} from '../sim/world'
import { type Textures } from './assets'
import { between, direction, iso, mapPoint, mix, sub, translate, type Camera } from './geometry'
import { Painter, type Tool } from './paint'

export type MapHooks = {
  click: (target: string, tile: Point) => void
  moved: () => void
  fail: (reason: string) => void
  center?: (p: Point) => void
}
const moveKeys: Record<string, Point> = {
  ArrowLeft: point(-1, 0),
  ArrowRight: point(1, 0),
  ArrowUp: point(0, -1),
  ArrowDown: point(0, 1),
  KeyW: point(0, -1),
  KeyS: point(0, 1),
  KeyA: point(-1, 0),
  KeyD: point(1, 0),
}
export class MapView {
  private s?: State
  private painter?: Painter
  private ctx: CanvasRenderingContext2D
  private cam: Camera = { x: 0, y: 0, z: 1 }
  private aim: Camera = { x: 0, y: 0, z: 1 }
  private pose = point(0, 0)
  private follow = false
  private path: Point[] = []
  private segment = 0
  private finish?: () => void
  private odom = 0
  private keys = new Set<string>()
  private manual = false
  private block = new Set<number>()
  private fingers = new Map<number, Point>()
  private start = point(0, 0)
  private dragging = false
  private blocked = false
  private width = 1
  private height = 1
  private dpr = 1
  private clock = 0
  private drawn = 0
  private mouse: Point | null = null
  private hover = ''
  private focus = ''
  private focusUntil = 0
  private raf = 0
  private dirty = true
  private lastCost = 0
  private costlyFrames = 0
  private adaptive = false
  private lastQuality = ''
  tool: Tool | null = null
  constructor(
    private surface: HTMLCanvasElement,
    private hooks: MapHooks,
  ) {
    this.ctx = surface.getContext('2d', { alpha: false })!
    new ResizeObserver(() => this.resize()).observe(surface)
    this.resize()
    this.install()
    document.addEventListener('visibilitychange', () => {
      this.clearInput()
      if (!document.hidden) {
        this.drawn = 0
        this.request()
      }
    })
    window.addEventListener('blur', () => this.clearInput())
  }
  private install() {
    const el = this.surface
    const pos = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect()
      return point(e.clientX - rect.left, e.clientY - rect.top)
    }
    const center = (a: Point[]) => between(a[0], a[1], 0.5)
    el.addEventListener('pointerdown', (e) => {
      if (this.blocked || !this.s || e.button > 1) return
      el.setPointerCapture(e.pointerId)
      const p = pos(e)
      this.fingers.set(e.pointerId, p)
      this.start = p
      this.dragging = this.fingers.size > 1 || e.button === 1
      this.mouse = null
      this.hover = ''
    })
    el.addEventListener('pointermove', (e) => {
      if (this.blocked || !this.s) return
      const p = pos(e)
      const prev = this.fingers.get(e.pointerId)
      if (!prev) {
        if (e.pointerType === 'mouse' && this.painter && !this.fingers.size) {
          const tile = grid(this.toMap(p))
          const hit = this.tool ? '' : this.painter.hit(p)
          if (!this.mouse || !same(this.mouse, tile) || hit !== this.hover) {
            this.mouse = tile
            this.hover = hit
            el.style.cursor = hit ? 'pointer' : ''
            this.request()
          }
        }
        return
      }
      const a = Array.from(this.fingers.values())
      this.fingers.set(e.pointerId, p)
      if (!this.dragging && distance(this.start, p) > (e.pointerType === 'mouse' ? 4 : 8))
        this.dragging = true
      if (!this.dragging) return
      if (this.fingers.size >= 2) {
        const b = Array.from(this.fingers.values())
        const ratio = distance(b[0], b[1]) / Math.max(8, distance(a[0], a[1]))
        this.zoom(ratio, center(a), true)
        this.pan(sub(center(b), center(a)))
      } else this.pan(sub(p, prev))
    })
    el.addEventListener('pointerup', (e) => {
      const p = pos(e)
      if (!this.fingers.delete(e.pointerId) || this.blocked || !this.s) return
      if (this.dragging || distance(this.start, p) > 12 || this.fingers.size) return
      const hit = this.painter?.hit(p) || ''
      this.hooks.click(hit, grid(this.toMap(p)))
    })
    el.addEventListener('pointerleave', () => {
      this.mouse = null
      this.hover = ''
      el.style.cursor = ''
      this.request()
    })
    el.addEventListener('pointercancel', (e) => {
      this.fingers.delete(e.pointerId)
      this.dragging = true
    })
    el.addEventListener('lostpointercapture', (e) => this.fingers.delete(e.pointerId))
    el.addEventListener('contextmenu', (e) => e.preventDefault())
    el.addEventListener(
      'wheel',
      (e) => {
        if (!this.s || this.blocked) return
        e.preventDefault()
        this.zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode === 0 ? 0.0013 : 0.035), -0.4, 0.4)), pos(e), true)
      },
      { passive: false },
    )
  }
  clearInput() {
    this.keys.clear()
    this.fingers.clear()
    this.hover = ''
    this.mouse = null
    this.surface.style.cursor = ''
  }
  blockInput(flag: boolean) {
    this.blocked = flag
    if (flag) this.clearInput()
    this.request()
  }
  private toMap(p: Point) {
    return mapPoint(
      translate(this.cam, (p.x - this.width / 2) / this.cam.z, (p.y - this.height / 2) / this.cam.z),
    )
  }
  private pan(move: Point) {
    this.follow = false
    this.aim = { ...this.cam, x: this.cam.x - move.x / this.cam.z, y: this.cam.y - move.y / this.cam.z }
    this.constrain()
    this.cam = { ...this.aim }
    this.request()
  }
  private constrain() {
    if (!this.s) return
    const h = this.s.hero,
      n = mapSize(h.scene)
    const p = mapPoint(this.aim)
    const margin = outdoor(h.scene) ? 1.9 : 2
    const min = outdoor(h.scene) ? margin : 1
    const m = iso(point(clamp(p.x, min, n - margin), clamp(p.y, min, n - margin)))
    this.aim.x = m.x
    this.aim.y = m.y
  }
  zoom(factor: number, at?: Point, instant = false) {
    this.follow = false
    const from = instant ? this.cam : this.aim
    const z = clamp(from.z * factor, 0.235, 1.95)
    this.aim = { ...from, z }
    if (at) {
      this.aim.x += (at.x - this.width / 2) * (1 / from.z - 1 / z)
      this.aim.y += (at.y - this.height / 2) * (1 / from.z - 1 / z)
    }
    this.constrain()
    if (instant) this.cam = { ...this.aim }
    this.request()
  }
  private defaultZoom() {
    if (this.s && !outdoor(this.s.hero.scene))
      return clamp(Math.min(this.width / 1430, this.height / 1370), 0.46, 0.97)
    if (this.width < 650 && this.height > this.width) return clamp(this.width / 630, 0.53, 0.74)
    return clamp(this.height / 1100, 0.48, 1.12)
  }
  private initial() {
    if (!this.s) return
    const hero = this.s.hero,
      z = this.defaultZoom()
    if (hero.scene === 'capital' && same(hero, arrivals.capital)) {
      this.aim = { x: this.width < 650 ? -64 : -30, y: this.height > this.width ? 888 : 844, z }
    } else if (!outdoor(hero.scene)) {
      this.aim = { x: this.width <= 480 ? 30 : 0, y: 248, z }
    } else if (hero.scene !== 'capital' && same(hero, arrivals[hero.scene])) {
      this.aim = { x: 12, y: 590, z }
    } else this.aim = { ...translate(iso(this.pose), 0, -64), z }
    this.cam = { ...this.aim }
    this.follow = false
    this.request()
  }
  center() {
    this.aim = { ...translate(iso(this.pose), 0, -60), z: Math.max(this.aim.z, this.defaultZoom()) }
    this.follow = true
    this.request()
  }
  look(tile: Point, offY = -72, z?: number, target = '') {
    this.follow = false
    this.aim = { ...translate(iso(tile), 0, offY), z: z || Math.max(this.aim.z, 0.7) }
    this.focus = target
    this.focusUntil = this.clock + 3
    this.constrain()
    this.request()
  }
  assign(s: State, assets: Textures, p: Plan, reset = false) {
    const samePlace = this.s?.hero.scene === s.hero.scene
    if (reset || !samePlace || !this.s || !same(this.s.hero, s.hero)) this.cancel()
    this.s = s
    this.block = obstacles(s, s.hero.scene, true)
    this.painter = new Painter(s, assets, p)
    if (!this.path.length) this.pose = grid(s.hero)
    this.clearInput()
    if (reset || !samePlace) this.initial()
    this.request()
  }
  remove() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.s = undefined
    this.painter = undefined
    this.tool = null
    delete this.surface.dataset.tool
    this.drawn = 0
    this.cancel()
    this.clearInput()
    this.focus = ''
  }
  setTool(tool: Tool | null) {
    this.tool = tool
    if (tool) {
      this.cancel()
      this.surface.dataset.tool = tool.kind
    } else delete this.surface.dataset.tool
    this.request()
  }
  cancel() {
    this.finish = undefined
    this.path = []
    this.segment = 0
    this.manual = false
    if (this.s) this.pose = grid(this.s.hero)
    this.keys.clear()
    this.request()
  }
  go(destinations: Point[], arrive?: () => void, face?: Point) {
    const s = this.s
    if (!s || !destinations.length) return false
    const path = walk(s, s.hero.scene, s.hero, destinations, this.block)
    if (!path.length) {
      this.hooks.fail('Здесь нет прохода. Выберите место рядом.')
      return false
    }
    this.cancel()
    this.path = path.slice(1)
    this.finish = () => {
      if (face && !same(s.hero, face)) s.hero.dir = direction(s.hero, face)
      this.hooks.moved()
      arrive?.()
    }
    this.follow = true
    if (this.cam.z < 0.5) this.aim.z = Math.max(0.56, this.defaultZoom())
    if (!this.path.length) {
      this.finish()
      this.finish = undefined
    }
    this.request()
    return true
  }
  key(code: string, down: boolean) {
    if (!this.s || !moveKeys[code]) return false
    if (!down) {
      this.keys.delete(code)
      return true
    }
    if (this.blocked || this.tool) return false
    if (!this.manual) this.cancel()
    this.manual = true
    this.follow = true
    this.keys.add(code)
    this.request()
    return true
  }
  private step() {
    const s = this.s!
    const a = point(0, 0)
    for (const code of this.keys) {
      a.x += moveKeys[code].x
      a.y += moveKeys[code].y
    }
    const dx = Math.sign(a.x + a.y),
      dy = Math.sign(a.y - a.x),
      hero = s.hero
    if (!dx && !dy) return
    const ok = (x: number, y: number) => bounded(hero.scene, x, y) && !this.block.has(key({ x, y }))
    const x = hero.x + dx,
      y = hero.y + dy
    const target = point(x, y)
    hero.dir = direction(hero, target)
    if (ok(x, y) && ok(x, hero.y) && ok(hero.x, y)) this.path = [target]
    else if (dx && dy) {
      if (ok(x, hero.y)) this.path = [point(x, hero.y)]
      else if (ok(hero.x, y)) this.path = [point(hero.x, y)]
    }
  }
  private move(dt: number) {
    const s = this.s!
    if (!this.path.length && this.keys.size) this.step()
    if (!this.path.length) return
    const a = s.hero,
      b = this.path[0],
      d = distance(a, b)
    a.dir = direction(a, b)
    const step = dt * (this.manual ? 4.8 : this.path.length > 10 ? 7 : 5.1)
    this.segment += step
    this.odom += step
    if (this.segment < d) {
      this.pose = between(a, b, this.segment / d)
      return
    }
    this.segment -= d
    this.pose = point(b.x, b.y)
    a.x = b.x
    a.y = b.y
    this.path.shift()
    if (!this.path.length && this.keys.size) this.step()
    if (!this.path.length) {
      this.segment = 0
      this.manual = false
      const cb = this.finish
      this.finish = undefined
      if (cb) cb()
      else this.hooks.moved()
    }
  }
  resize() {
    const wasNarrow = this.width < 650,
      oldZoom = this.defaultZoom()
    this.width = Math.max(1, this.surface.clientWidth)
    this.height = Math.max(1, this.surface.clientHeight)
    if (prefs.quality !== this.lastQuality) {
      this.adaptive = false
      this.costlyFrames = 0
      this.lastQuality = prefs.quality
    }
    const low = prefs.quality === 'low' || (prefs.quality === 'auto' && this.adaptive)
    const cap = prefs.quality === 'high' ? 4800000 : low ? 950000 : 2450000
    this.dpr = clamp(
      Math.min(
        devicePixelRatio,
        low ? 1 : prefs.quality === 'high' ? 2.5 : 1.8,
        Math.sqrt(cap / (this.width * this.height)),
      ),
      0.62,
      2.5,
    )
    const w = Math.round(this.width * this.dpr),
      h = Math.round(this.height * this.dpr)
    if (this.surface.width !== w) this.surface.width = w
    if (this.surface.height !== h) this.surface.height = h
    if (
      this.s &&
      wasNarrow !== this.width < 650 &&
      Math.abs(this.cam.z - oldZoom) < 0.02 &&
      !this.path.length &&
      !this.tool
    )
      this.initial()
    this.drawn = 0
    this.request()
  }
  private request() {
    this.dirty = true
    this.schedule()
  }
  private schedule() {
    if (!this.raf && this.painter && !document.hidden) this.raf = requestAnimationFrame(this.tick)
  }
  private tick = (stamp: number) => {
    this.raf = 0
    if (!this.painter || document.hidden) return
    const low = prefs.quality === 'low' || (prefs.quality === 'auto' && this.adaptive)
    const moving =
      this.keys.size ||
      this.path.length ||
      distance(this.aim, this.cam) > 0.25 ||
      Math.abs(this.aim.z - this.cam.z) > 0.002
    const elapsed = stamp - this.drawn
    const fps = this.blocked ? 8 : moving ? (low ? 30 : 60) : low ? 20 : 30
    if (!this.dirty && elapsed < 1000 / fps - 0.7) {
      this.schedule()
      return
    }
    const dt = this.drawn ? clamp(elapsed / 1000, 0, 0.075) : 0
    this.drawn = stamp
    this.dirty = false
    if (!this.blocked) {
      this.clock += dt
      this.move(dt)
    }
    if (this.follow && this.path.length) {
      const p = iso(this.pose)
      const dx = p.x - this.cam.x,
        dy = p.y - this.cam.y + 18 / this.cam.z
      const radiusX = (this.width * 0.185) / this.cam.z,
        radiusY = (this.height * 0.2) / this.cam.z
      if (Math.abs(dx) > radiusX) this.aim.x = p.x - Math.sign(dx) * radiusX
      if (Math.abs(dy) > radiusY) this.aim.y = p.y + 18 / this.cam.z - Math.sign(dy) * radiusY
    }
    const k = prefs.motion ? 1 - Math.pow(0.00003, dt) : 1
    for (const key of ['x', 'y', 'z'] as const) {
      const v = mix(this.cam[key], this.aim[key], k)
      this.cam[key] = Math.abs(v - this.aim[key]) < (key === 'z' ? 0.001 : 0.15) ? this.aim[key] : v
    }
    if (this.focus && this.clock > this.focusUntil) this.focus = ''
    const start = performance.now()
    this.painter.paint(this.ctx, {
      width: this.width,
      height: this.height,
      pixel: this.dpr,
      camera: this.cam,
      time: this.clock,
      hero: this.pose,
      path: this.path,
      odom: this.odom,
      hover: this.hover,
      mouse: this.mouse,
      tool: this.tool,
      low,
      focus: this.focus,
    })
    if (moving || this.dragging || this.dirty) this.hooks.center?.(mapPoint(this.cam))
    this.lastCost = 0.87 * this.lastCost + 0.13 * (performance.now() - start)
    if (this.lastCost > 27 && prefs.quality === 'auto' && !this.adaptive && ++this.costlyFrames > 30) {
      this.adaptive = true
      this.resize()
    }
    if (this.dirty || moving || (!this.blocked && prefs.motion)) this.schedule()
  }
}
