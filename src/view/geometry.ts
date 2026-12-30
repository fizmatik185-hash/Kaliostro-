import type { Area, Point } from '../sim/model'
import { point } from '../sim/world'

export const iso = ({ x, y }: Point) => point((x - y) * 56, (x + y) * 28)
export const mapPoint = ({ x, y }: Point) => point((x + 2 * y) / 112, (2 * y - x) / 112)
export const direction = (a: Point, b: Point) => {
  const x = b.x - a.x,
    y = b.y - a.y
  return (8 + Math.round((Math.atan2(x - y, x + y) * 4) / Math.PI)) % 8
}
export type Camera = Point & { z: number }
export const mix = (a: number, b: number, k: number) => a + (b - a) * k
export const between = (a: Point, b: Point, k: number) => point(mix(a.x, b.x, k), mix(a.y, b.y, k))
export const add = (a: Point, b: Point) => point(a.x + b.x, a.y + b.y)
export const sub = (a: Point, b: Point) => point(a.x - b.x, a.y - b.y)
export const within = (p: Point, r: Area) => p.x >= r.x && p.y >= r.y && p.x <= r.x + r.w && p.y <= r.y + r.h
export const tau = Math.PI * 2
export function canvas2d(w: number, h: number) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  return el.getContext('2d')!
}
export type Pen = CanvasRenderingContext2D
export function oval(c: Pen, p: Point, w: number, h: number, color: string) {
  c.beginPath()
  c.ellipse(p.x, p.y, w, h, 0, 0, tau)
  c.fillStyle = color
  c.fill()
}
export function stroke(c: Pen, p: Point, q: Point, color: string, width: number) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  c.moveTo(p.x, p.y)
  c.lineTo(q.x, q.y)
  c.stroke()
}
export function tile(c: Pen, p: Point, color: string, fill: string, w = 56) {
  c.beginPath()
  c.moveTo(p.x - w, p.y)
  c.lineTo(p.x, p.y + w / 2)
  c.lineTo(p.x + w, p.y)
  c.lineTo(p.x, p.y - w / 2)
  c.closePath()
  c.fillStyle = fill
  c.fill()
  c.lineWidth = 1.35
  c.strokeStyle = color
  c.stroke()
}
export function poly(c: Pen, ps: Point[], color: string) {
  c.beginPath()
  c.moveTo(ps[0].x, ps[0].y)
  for (let i = 1; i < ps.length; i++) c.lineTo(ps[i].x, ps[i].y)
  c.closePath()
  c.fillStyle = color
  c.fill()
}
export function glow(colors: [number, string][]) {
  const g = canvas2d(144, 144)
  const grad = g.createRadialGradient(72, 72, 0, 72, 72, 72)
  for (const [at, s] of colors) grad.addColorStop(at, s)
  g.fillStyle = grad
  g.fillRect(0, 0, 144, 144)
  return g.canvas
}
export function splash(c: Pen, stamp: HTMLCanvasElement, p: Point, w: number, h: number) {
  c.drawImage(stamp, p.x - w, p.y - h, w * 2, h * 2)
}
export function translate(p: Point, x: number, y: number) {
  return point(p.x + x, p.y + y)
}
