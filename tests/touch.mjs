import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { site } from './server.mjs'

const host = await site()
const browser = await chromium.launch({
  executablePath:
    process.env.BROWSER_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
const ctx = await browser.newContext({
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
  viewport: { width: 390, height: 844 },
  locale: 'ru-RU',
})
const page = await ctx.newPage()
const client = await ctx.newCDPSession(page)
const send = (type, pts) =>
  client.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ id, x, y })) })
const pick = (action) =>
  page
    .locator('button[data-do="' + action + '"]:visible:not([inert] *)')
    .first()
    .tap()
const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('kaliostro.v1.save.auto')).state)
const frame = async () => {
  await page.waitForTimeout(240)
  const photo = await page.screenshot({ clip: { x: 26, y: 204, width: 325, height: 385 } })
  return sharp(photo).resize(104, 110).greyscale().raw().toBuffer()
}
function compare(a, b) {
  const diff = a.reduce((n, y, i) => n + Math.abs(y - b[i]), 0) / a.length
  assert.ok(diff > 8, 'expected the camera to move, mean brightness change ' + diff)
}
try {
  await page.goto(host.url)
  await pick('mute')
  await pick('new')
  await pick('start')
  await page.waitForSelector('.hud')
  await frame()
  const now = await stored()
  // Projected center of the free tile (18,22) just below the bakery.
  await page.touchscreen.tap(96, 566)
  await page.waitForFunction(() => {
    const h = JSON.parse(localStorage.getItem('kaliostro.v1.save.auto')).state.hero
    return h.x === 18 && h.y === 22
  })
  const walked = await stored()
  assert.equal(walked.week, now.week)
  const a = await frame()
  await send('touchStart', [[90, 390]])
  for (let i = 1; i <= 7; i++) await send('touchMove', [[90 + 25 * i, 390 + 10 * i]])
  await send('touchEnd', [])
  const b = await frame()
  compare(a, b)
  await send('touchStart', [
    [146, 422],
    [244, 422],
  ])
  for (let i = 1; i <= 7; i++)
    await send('touchMove', [
      [146 - 12 * i, 422],
      [244 + 12 * i, 422],
    ])
  await send('touchEnd', [])
  const c = await frame()
  compare(b, c)
  await pick('center')
  const d = await frame()
  compare(c, d)
  assert.deepEqual(await stored(), walked)
  // Orientation changes must leave the current session and in-progress placement intact.
  await pick('build')
  await pick('place:ore')
  await page.setViewportSize({ width: 844, height: 390 })
  const build = page.locator('button[data-move="build"]:visible:not([inert] *)')
  await build.tap()
  assert.ok((await stored()).buildings.some((b) => b.kind === 'ore'))
  await page.setViewportSize({ width: 390, height: 844 })
  await pick('more')
  await pick('journal')
  await pick('legacy')
  assert.equal(await page.locator('.objective-row').count(), 9)
  console.log('Touch walk, pan, two-finger zoom, camera reset, rotation and placement passed')
} finally {
  await browser.close()
  host.close()
}
