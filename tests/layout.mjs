import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { site } from './server.mjs'
import assert from 'node:assert/strict'

const target = await site()
const browser = await chromium.launch({
  executablePath:
    process.env.BROWSER_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
const sizes = [
  [320, 480],
  [320, 568],
  [350, 625],
  [386, 670],
  [360, 640],
  [375, 667],
  [390, 844],
  [430, 932],
  [540, 720],
  [768, 1024],
  [820, 1180],
  [550, 340],
  [568, 320],
  [600, 390],
  [640, 360],
  [667, 375],
  [715, 501],
  [716, 520],
  [720, 430],
  [812, 375],
  [830, 500],
  [831, 515],
  [844, 390],
  [932, 430],
  [1011, 650],
  [1024, 768],
  [1180, 820],
  [1181, 820],
  [1280, 720],
  [1366, 768],
  [1421, 800],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
]
await mkdir('reports', { recursive: true })
const issues = []
let checked = 0
const page = await browser.newPage({
  hasTouch: true,
  reducedMotion: 'reduce',
  viewport: { width: 390, height: 844 },
})
await page.addInitScript(() =>
  localStorage.setItem(
    'kaliostro.preferences.1',
    JSON.stringify({ sound: false, quality: 'low', motion: false }),
  ),
)
page.on('pageerror', (err) => issues.push(err.message))
const click = async (action) =>
  page
    .locator('button[data-do="' + action + '"]:visible:not([inert] *)')
    .first()
    .click()
const visit = async (name, selectors, sweep = sizes) => {
  for (const [width, height] of sweep) {
    checked++
    await page.setViewportSize({ width, height })
    const flub = await page.evaluate(async (list) => {
      await document.fonts.ready
      await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)))
      const faults = []
      for (const el of document.querySelectorAll(
        '.hud-top,.hud-wealth,.funds,.ledger,.tabs,.scroller,.hud-good',
      )) {
        if (!el.clientWidth || el.closest('[inert]')) continue
        if (el.scrollWidth > el.clientWidth + 2)
          faults.push([el.className, 'overflow', el.clientWidth, el.scrollWidth])
      }
      const items = list
        .map((selector) => [selector, document.querySelector(selector)?.getBoundingClientRect()])
        .filter(([, r]) => r && r.width > 1)
      for (const [i, [name, r]] of items.entries()) {
        if (r.x < -1 || r.y < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
          faults.push([name, 'outside', ...[r.x, r.y, r.right, r.bottom].map(Math.round)])
        for (const [other, t] of items.slice(i + 1)) {
          const w = Math.min(t.right, r.right) - Math.max(t.x, r.x)
          const h = Math.min(t.bottom, r.bottom) - Math.max(t.y, r.y)
          if (w > 1 && h > 1) faults.push([name, other, 'overlap', Math.round(w), Math.round(h)])
        }
      }
      return faults
    }, selectors)
    if (flub.length) {
      issues.push({ name, width, height, flub })
      await page.screenshot({ path: 'reports/layout-' + name + '-' + width + '-' + height + '.jpg' })
    }
  }
}
try {
  await page.goto(target.url)
  const menu = ['.identity', '.main-menu', '.title-actions', '.title-foot']
  await page.waitForSelector('.title-main')
  await visit('title', menu)
  await click('new')
  await visit('choice', [
    '.create-head',
    '.select-royal',
    '.name-box',
    '.preamble',
    '.choose-difficulty',
    '.create-inner>.noble',
  ])
  await page.fill('#ruler-name', 'Александра Розенгольд')
  await click('start')
  await page.waitForSelector('.hud')
  await visit('hud', [
    '.royal-hud',
    '.hud-wealth',
    '.hud-time',
    '.mission',
    '.map-tools',
    '.location',
    '.dock',
    '.advance',
  ])
  await click('build')
  await click('place:coal')
  await visit('build', [
    '.royal-hud',
    '.hud-wealth',
    '.hud-time',
    '.map-tools',
    '.location',
    '.construction-bar',
  ])
  await click('cancel')
  await click('pause')
  await click('leave')
  await visit('resume', menu)
  // Model a long-running kingdom and open the same saved game with large text.
  const late = await page.evaluate(() => JSON.parse(localStorage.getItem('kaliostro.v1.save.auto')))
  Object.assign(late.state.stock, {
    gold: 942356,
    food: 148,
    wood: 759876,
    steel: 11111,
    coal: 1002,
    ore: 9568,
    rifles: 71229,
    cannons: 964,
  })
  Object.assign(late.state, { army: 98, week: 488, authority: 100, seals: 5, laws: ['assembly'] })
  late.state.choices['restore:ruins'] = 'school'
  await click('saves')
  const chooser = page.waitForEvent('filechooser')
  await click('import')
  await (
    await chooser
  ).setFiles({ name: 'late.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(late)) })
  await click('openFile')
  await page.waitForSelector('.hud')
  await visit('reserves', [
    '.royal-hud',
    '.hud-wealth',
    '.hud-time',
    '.mission',
    '.map-tools',
    '.location',
    '.dock',
    '.advance',
  ])
  await click('pause')
  await click('settings')
  await page.locator('[data-setting="large"]').check()
  await click('dismiss')
  await click('treasury')
  await visit('ledger', ['.drawer'])
  await click('dismiss')
  await click('journal')
  await click('legacy')
  await visit('legacy', ['.drawer'])
  console.log(sizes.length + ' viewport sizes, ' + checked + ' layout checks, ' + issues.length + ' issues')
  if (issues.length) console.log(JSON.stringify(issues))
  assert.equal(issues.length, 0)
} finally {
  await browser.close()
  target.close()
}
