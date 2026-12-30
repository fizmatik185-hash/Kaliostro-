import type { Area } from '../sim/model'
import type { Figure } from './scenery'
import { canvas2d, type Pen } from './geometry'

type Paint = (layer: Pen, view: Area, bake: boolean, patch?: Area) => void
type Surface = Area & { target: Pen; stamp: string; faded: Set<Figure> }

// One screen cache with extra room for a few steps. Move the pixels already on screen,
// then repaint exposed strips and only those roofs that changed translucency.
export class Backdrop {
  private surface?: Surface
  private previousScale = 0
  render(c: Pen, view: Area, scale: number, mode: string, faded: Set<Figure>, draw: Paint) {
    if (scale !== this.previousScale) {
      this.previousScale = scale
      draw(c, view, false)
      return false
    }
    const W = c.canvas.width,
      H = c.canvas.height
    const pad = Math.min(176, Math.round(Math.min(W, H) * 0.12))
    const w = W + 2 * pad,
      h = H + 2 * pad
    const stamp = [w, h, scale, mode].join('/')
    let s = this.surface
    const dx = s ? Math.round((s.x - view.x) * scale) + pad : 0
    const dy = s ? Math.round((s.y - view.y) * scale) + pad : 0
    if (!s || s.stamp !== stamp || Math.abs(dx) > w * 0.52 || Math.abs(dy) > h * 0.52) {
      const target = s?.target || canvas2d(w, h)
      if (target.canvas.width !== w) target.canvas.width = w
      if (target.canvas.height !== h) target.canvas.height = h
      s = this.surface = {
        x: view.x - pad / scale,
        y: view.y - pad / scale,
        w: w / scale,
        h: h / scale,
        target,
        stamp,
        faded,
      }
      draw(target, s, true)
    } else {
      const dirty: Area[] = []
      const g = s.target
      const px = Math.abs(dx) > pad ? dx : 0,
        py = Math.abs(dy) > pad ? dy : 0
      if (px || py) {
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.drawImage(g.canvas, px, py)
        s.x -= px / scale
        s.y -= py / scale
        if (px) dirty.push({ x: px > 0 ? 0 : w + px, y: 0, w: Math.abs(px), h })
        if (py) dirty.push({ x: 0, y: py > 0 ? 0 : h + py, w, h: Math.abs(py) })
      }
      const { x: ox, y: oy } = s
      const cover = (o: Figure) => {
        const x = Math.floor((o.at.x - o.size * 0.5 - ox) * scale) - 2
        const y = Math.floor((o.at.y - o.height - oy) * scale) - 2
        dirty.push({ x, y, w: Math.ceil(o.size * scale) + 4, h: Math.ceil(o.height * scale) + 4 })
      }
      for (const f of s.faded) if (!faded.has(f)) cover(f)
      for (const f of faded) if (!s.faded.has(f)) cover(f)
      s.faded = faded
      for (const r of dirty) {
        if (r.x > w || r.x + r.w < 0 || r.y > h || r.y + r.h < 0) continue
        g.save()
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.beginPath()
        g.rect(r.x, r.y, r.w, r.h)
        g.clip()
        const patch = { x: s.x + r.x / scale, y: s.y + r.y / scale, w: r.w / scale, h: r.h / scale }
        draw(g, s, true, patch)
        g.restore()
      }
    }
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.drawImage(s.target.canvas, Math.round((s.x - view.x) * scale), Math.round((s.y - view.y) * scale))
    return true
  }
}
