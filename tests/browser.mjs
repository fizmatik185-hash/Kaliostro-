import { chromium, webkit, firefox } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { site } from './server.mjs'

const start = Date.now()
const log = (name, event) =>
  console.log(Math.round((Date.now() - start) / 1000) + 's · ' + name + ' · ' + event)
const engines = { chromium, webkit, firefox }
const target = await site()
const screens = process.env.CAPTURE === '1'
const output = 'reports'
const chromiumPath =
  process.env.BROWSER_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const types = (process.env.ENGINES || 'chromium').split(',')
const prefix = process.env.RUN_TAG || 'test'
const writeScreens = async (page, name) => {
  if (screens) {
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(300)
    await page.screenshot({ path: output + '/' + prefix + '-' + name + '.jpg', quality: 92 })
  }
}
await mkdir(output, { recursive: true })

async function exercise(engine) {
  const executablePath =
    engine === 'chromium' ? chromiumPath : engine === 'webkit' ? process.env.WEBKIT_PATH : undefined
  const browser = await engines[engine].launch({
    executablePath,
    headless: true,
    args: engine === 'chromium' ? ['--disable-dev-shm-usage'] : [],
  })
  const errors = []
  const context = await browser.newContext({
    viewport:
      engine === 'chromium'
        ? { width: 1366, height: 820 }
        : engine === 'webkit'
          ? { width: 390, height: 844 }
          : { width: 834, height: 1112 },
    hasTouch: engine !== 'chromium',
    isMobile: engine === 'webkit',
    deviceScaleFactor: engine === 'webkit' ? 2 : 1,
    locale: 'ru-RU',
    acceptDownloads: true,
    reducedMotion: engine === 'firefox' ? 'reduce' : 'no-preference',
  })
  const page = await context.newPage()
  const wait = page.waitForTimeout.bind(page)
  const shot = (name) => writeScreens(page, engine + '-' + name)
  page.setDefaultTimeout(process.env.K_TEST_URL ? 25000 : 9500)
  page.on('pageerror', (err) => {
    errors.push(err.message)
    console.log(engine, 'pageerror', err.message)
  })
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) errors.push(r.url() + ' ' + r.status())
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 210))
  })
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('kaliostro.v1.save.auto')).state)
  const btn = (name) => page.locator('button[data-do="' + name + '"]:visible:not([inert] *)').first()
  const mve = (type) => page.locator('button[data-move="' + type + '"]:visible:not([inert] *)')
  const press = async (elem) => {
    if (engine === 'webkit') await elem.tap()
    else await elem.click()
  }
  const click = (name) => press(btn(name))
  const act = (type, index = 0) => press(mve(type).nth(index))
  const ready = (sel) => page.locator(sel).first().waitFor({ state: 'visible' })
  const within = async () => {
    await page.evaluate(() => document.fonts.ready)
    await page.evaluate(() =>
      Promise.allSettled(
        document
          .getAnimations()
          .filter((a) => a.effect?.getTiming().iterations === 1)
          .map((a) => a.finished),
      ),
    )
    const faults = await page.evaluate(() => {
      const issues = []
      for (const el of document.querySelectorAll(
        '.drawer .scroller, .modal-box .scroller, .hud-box, .funds,.main-menu,.choice-sheet,.construction-bar,.tabs',
      )) {
        const rect = el.getBoundingClientRect()
        if (!rect.width || el.closest('[inert]')) continue
        if (
          rect.right > innerWidth + 1 ||
          rect.left < -1 ||
          rect.bottom > innerHeight + 1 ||
          rect.top < -1 ||
          el.scrollWidth > el.clientWidth + (el.matches('.dock') ? 10 : 2)
        )
          issues.push(
            el.className +
              ' ' +
              [Math.round(rect.x), Math.round(rect.y), el.clientWidth, el.scrollWidth].join(','),
          )
      }
      return issues
    })
    assert.deepEqual(faults, [])
  }
  const dismiss = () => click('dismiss')
  const open = async (name) => {
    if (!(await btn(name).isVisible())) await click('more')
    await click(name)
  }
  const scene = async (scene) =>
    page.waitForFunction((name) => {
      const save = JSON.parse(localStorage.getItem('kaliostro.v1.save.auto'))
      return save?.state.hero.scene === name
    }, scene)
  try {
    log(engine, 'opening ' + browser.version() + ' · ' + target.url)
    await page.goto(target.url, { waitUntil: 'load' })
    await ready('.main-menu')
    await shot('menu')
    await click('mute')
    await click('new')
    await click('sex:queen')
    await page.fill('#ruler-name', 'Ника')
    await click('difficulty:normal')
    await shot('choice')
    await click('start')
    await ready('.hud')
    await within()
    await shot('first')
    const s = await stored()
    assert.equal(s.hero.sex, 'queen')
    assert.equal(s.hero.name, 'Ника')
    assert.equal(s.hero.scene, 'capital')
    assert.equal(s.seals, 3)
    assert.equal(s.week, 0)
    if (engine === 'chromium') {
      await page.keyboard.down('KeyA')
      await wait(420)
      await page.keyboard.up('KeyA')
      await wait(600)
      const hero = (await stored()).hero
      assert.ok(hero.x !== s.hero.x || hero.y !== s.hero.y, 'keyboard should move the queen')
      await page.mouse.move(562, 446)
      await page.mouse.wheel(0, 140)
    }
    // On a phone, hit the actual character and facade on the canvas.
    if (engine === 'webkit') await page.touchscreen.tap(165, 539)
    else await click('talk:lida')
    await ready('.dialogue')
    assert.ok((await page.locator('.dialogue h2').innerText()).includes('Лида'))
    await within()
    await shot('lida')
    await act('quest')
    await dismiss()
    if (engine === 'webkit') await page.touchscreen.tap(210, 333)
    else await click('site:palace')
    await scene('hall')
    await shot('hall')
    await click('site:upstairs')
    await scene('archive')
    await shot('archive')
    await click('lead:books')
    await act('search')
    assert.deepEqual((await stored()).finds, ['books'])
    await dismiss()
    await click('talk:lida')
    await act('finish')
    assert.equal((await stored()).quests.lida, 'done')
    assert.ok((await stored()).relations.lida >= 50)
    await dismiss()
    log(engine, 'first court case and floors')
    for (const kind of ['coal', 'ore', 'arsenal']) {
      await click('build')
      await ready('.building-choice')
      await click('place:' + kind)
      await ready('.construction-bar')
      await within()
      if (kind === 'coal') await shot('placement')
      await act('build')
      assert.ok((await stored()).buildings.some((b) => b.kind === kind))
    }
    await click('production')
    await click('network')
    for (let i = 0; i < 3; i++) await act('rail')
    await shot('links')
    await dismiss()
    await click('district')
    await click('look:mines')
    await wait(550)
    await shot('industry')
    await click('next')
    await act('next')
    const progress = await stored()
    assert.equal(progress.progress.arms, 4)
    assert.equal(progress.progress.steel, 3)
    assert.equal(progress.stock.rifles, 12)
    assert.equal(progress.seals, 3)
    assert.equal(progress.stock.steel, 3)
    log(engine, 'production and transport')
    await open('council')
    await click('laws')
    await act('council', 1)
    assert.deepEqual((await stored()).laws, ['freeguild'])
    await dismiss()
    await click('next')
    await act('next')
    await ready('.event')
    await within()
    await shot('petition')
    await press(page.locator('.event button[data-move="decision"]:enabled').first())
    await ready('.event-result')
    assert.equal((await stored()).event, null)
    await dismiss()
    await open('world')
    await within()
    await shot('world')
    await click('nation:east')
    await click('travel:east')
    await scene('east')
    await shot('east')
    await open('people')
    await click('talk:east')
    await act('quest')
    await dismiss()
    await click('return')
    await scene('capital')
    await click('pause')
    await click('saves')
    await click('save:1')
    await ready('[data-do="load:1"]')
    const before = await stored()
    await within()
    await shot('saves')
    await dismiss()
    await page.reload()
    await click('resume')
    await ready('.hud')
    assert.deepEqual(await stored(), before)
    log(engine, 'council, events, foreign trip, saves and reload')
    if (engine === 'chromium') {
      await open('army')
      await click('borders')
      await click('nation:coast')
      await press(mve('diplomacy').last())
      await act('diplomacy')
      assert.equal((await stored()).nations.coast.status, 'war')
      await click('battle:coast')
      await shot('war')
      await act('battle', 0)
      await act('battle')
      await ready('.event-result')
      assert.notEqual((await stored()).nations.coast.lands, 0)
      await dismiss()
      await click('pause')
      await click('saves')
      await click('load:1')
      await click('restore:1')
      await ready('.hud')
      assert.deepEqual(await stored(), before)
      await click('pause')
      await click('saves')
      const download = page.waitForEvent('download')
      await click('export')
      const data = await download
      const path = await data.path()
      for (const bad of [
        '{',
        JSON.stringify({ time: 3, state: { ...before, hero: { ...before.hero, name: '<script>' } } }),
      ]) {
        const invalid = page.waitForEvent('filechooser')
        await click('import')
        await (
          await invalid
        ).setFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from(bad) })
        await ready('.toast.error')
        assert.equal(await btn('openFile').isVisible(), false)
        assert.deepEqual(await stored(), before)
      }
      const upload = page.waitForEvent('filechooser')
      await click('import')
      await (await upload).setFiles(path)
      await click('openFile')
      assert.deepEqual(await stored(), before)
      await ready('.hud')
      log(engine, 'war, restoration and file transfer')
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 40000 })
      await click('pause')
      await click('settings')
      await ready('#offline-status[data-state="ready"]')
      await dismiss()
      const tab = await context.newPage()
      await tab.goto(target.url)
      const second = (key) =>
        tab
          .locator('button[data-do="' + key + '"]:visible:not([inert] *)')
          .first()
          .click()
      await second('resume')
      await tab.locator('.hud').waitFor()
      await click('district')
      await click('travel:hall')
      await scene('hall')
      await tab
        .getByText(/другой вкладке/)
        .first()
        .waitFor()
      await second('pause')
      await second('saves')
      await second('save:2')
      await tab.locator('[data-do="load:2"]').waitFor()
      await tab.close()
      assert.equal((await stored()).hero.scene, 'hall')
      const other = await page.evaluate(() => JSON.parse(localStorage.getItem('kaliostro.v1.save.2')).state)
      assert.deepEqual(other, before)
      log(engine, 'bad imports rejected, two tabs kept independent campaigns')
      await context.setOffline(true)
      await page.reload()
      await click('resume')
      await ready('.hud')
      await click('district')
      await click('travel:archive')
      await scene('archive')
      const range = await page.evaluate(async () => {
        const r = await fetch('./sound/crown.mp3', { headers: { Range: 'bytes=0-31' } })
        return [r.status, (await r.arrayBuffer()).byteLength]
      })
      assert.deepEqual(range, [206, 32])
      await context.setOffline(false)
      log(engine, 'offline app, scene and media')
    }
    assert.deepEqual(errors, [])
    log(engine, 'passed')
  } catch (error) {
    await page.screenshot({ path: output + '/' + prefix + '-' + engine + '-error.jpg' }).catch(() => {})
    console.error(
      'Last screen · ' + engine,
      (
        await page
          .locator('body')
          .innerText()
          .catch(() => '')
      ).slice(-630),
    )
    if (errors.length) console.error(errors.slice(0, 4))
    throw error
  } finally {
    await browser.close()
  }
}
try {
  for (const name of types) await exercise(name)
} finally {
  target.close()
}
