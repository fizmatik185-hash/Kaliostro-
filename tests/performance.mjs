import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { site } from './server.mjs'

const host = await site()
const executablePath =
  process.env.BROWSER_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath, headless: true })
const duration = Number(process.argv[2]) || 3500
try {
  for (const [width, height, dpr] of [
    [1440, 900, 1],
    [390, 844, 3],
    [1024, 768, 2],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr })
    await page.addInitScript(() => {
      localStorage.setItem('kaliostro.preferences.1', JSON.stringify({ sound: false }))
      const raf = requestAnimationFrame
      let visible = false
      window.measure = { frames: [] }
      const transform = CanvasRenderingContext2D.prototype.setTransform
      CanvasRenderingContext2D.prototype.setTransform = function (...args) {
        if (this.canvas.id === 'game') visible = true
        return transform.apply(this, args)
      }
      window.requestAnimationFrame = (fn) =>
        raf.call(window, (t) => {
          const start = performance.now()
          visible = false
          fn(t)
          if (visible) window.measure.frames.push([start, performance.now() - start])
        })
    })
    await page.goto(host.url)
    await page.locator('[data-do=new]').click()
    const begin = Date.now()
    await page.locator('[data-do=start]').click()
    await page.waitForFunction(() => window.measure.frames.length > 1)
    const ready = Date.now() - begin
    const sample = async (action) => {
      await page.evaluate(() => {
        window.measure.frames = []
      })
      if (action === 'walk') await page.keyboard.down('KeyA')
      if (action === 'overview') await page.mouse.wheel(0, 240)
      await page.waitForTimeout(duration)
      const data = await page.evaluate(() => {
        const list = window.measure.frames
        const t = list.map((x) => x[1]).sort((a, b) => a - b)
        const gaps = list
          .slice(1)
          .map((x, i) => x[0] - list[i][0])
          .sort((a, b) => a - b)
        const round = (n) => Math.round(n * 10) / 10
        return {
          buffer: document.querySelector('canvas').width + '×' + document.querySelector('canvas').height,
          fps: round(((list.length - 1) * 1000) / (list.at(-1)[0] - list[0][0])),
          frameMsP50: round(t[Math.floor(t.length * 0.5)]),
          frameMsP95: round(t[Math.floor(t.length * 0.95)]),
          intervalP95: round(gaps[Math.floor(gaps.length * 0.95)]),
        }
      })
      if (action === 'walk') await page.keyboard.up('KeyA')
      console.log(JSON.stringify({ width, height, dpr, ready, action, ...data }))
    }
    await page.waitForTimeout(950)
    await sample('idle')
    await sample('walk')
    await sample('overview')
    await page.close()
  }
} finally {
  await browser.close()
  host.close()
}
