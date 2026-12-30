// Complete a reign through normal UI controls. The simulation supplies a plan
// for this exact random seed. No debug interface or injected game state.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { site } from './server.mjs'
import { conquest, peaceful } from './harness.ts'

const expand = process.argv.includes('--conquest')

const host = await site()
const path = process.env.BROWSER_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({
  executablePath: path,
  headless: true,
  args: ['--disable-dev-shm-usage'],
})
const page = await browser.newPage({
  locale: 'ru-RU',
  reducedMotion: 'reduce',
  viewport: { width: 1440, height: 900 },
})
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.setDefaultTimeout(16000)
const visible = ':visible:not([inert] *)'
const btn = (cmd) => page.locator('button[data-do="' + cmd + '"]' + visible).first()
const press = (cmd) => btn(cmd).click()
const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('kaliostro.v1.save.auto')).state)
const shot = async (name) => {
  if (process.env.CAPTURE === '1') {
    await page.waitForTimeout(150)
    await page.screenshot({
      path:
        'reports/' + (process.env.RUN_TAG || 'campaign') + (expand ? '-conquest' : '') + '-' + name + '.jpg',
      quality: 92,
    })
  }
}
const economic = (s) => ({
  week: s.week,
  stock: s.stock,
  mode: s.mode,
  army: s.army,
  authority: s.authority,
  factions: s.factions,
  cult: s.cult,
  seals: s.seals,
  progress: s.progress,
  relations: s.relations,
  quests: s.quests,
  trial: s.trial,
  finds: s.finds,
  nations: s.nations,
  laws: s.laws,
  techs: s.techs,
  event: s.event,
  choices: s.choices,
})
const perform = async (move) => {
  const options = page.locator('button[data-move="' + move.type + '"]:enabled' + visible)
  await options.first().waitFor()
  const actions = await options.evaluateAll((buttons) => buttons.map((b) => b.dataset.do))
  const index = actions.findIndex((cmd) => {
    const action = JSON.parse(cmd.slice(4))
    return Object.entries(move).every(([key, value]) => action[key] === value)
  })
  assert.ok(index >= 0, JSON.stringify({ move, actions }))
  await options.nth(index).click()
  if (actions[index].startsWith('ask|')) await perform(move)
}
const navigate = async (move) => {
  if (move.type === 'decision') {
    if (!(await page.locator('.event').isVisible())) await press('event')
    return
  }
  if (move.type === 'quest' || move.type === 'finish') return
  if (await btn('dismiss').isVisible()) await press('dismiss')
  switch (move.type) {
    case 'visit':
      await press('people')
      await press('talk:' + move.person)
      return
    case 'build':
      await press('build')
      await press('place:' + move.kind)
      return
    case 'rail':
      await press('production')
      await press('network')
      return
    case 'recipe':
      await press('production')
      await press('facility:' + move.id)
      return
    case 'search':
      await press('cult')
      await press('evidence')
      await press('lead:' + move.id)
      return
    case 'cell':
      await press('cult')
      return
    case 'trial':
      await press('cult')
      await press('trial')
      return
    case 'pledge':
    case 'lobby':
      await press('council')
      return
    case 'council':
      await press('council')
      await press('laws')
      return
    case 'tech':
    case 'edict':
      await press('council')
      await press(move.type)
      return
    case 'trade':
      await press('treasury')
      await press('market')
      return
    case 'battle':
      await press('world')
      await press('nation:' + move.nation)
      await press('battle:' + move.nation)
      return
    case 'govern':
    case 'diplomacy':
      await press('world')
      await press('nation:' + move.nation)
      return
    case 'next':
      await press('next')
      return
    default:
      throw new Error('Unknown UI path ' + JSON.stringify(move))
  }
}

let last
try {
  await page.goto(host.url)
  await press('mute')
  await press('new')
  await press(expand ? 'sex:king' : 'sex:queen')
  await page.fill('#ruler-name', expand ? 'Мирон' : 'Ника')
  await press('difficulty:normal')
  await page.uncheck('#guide-choice')
  await press('start')
  await page.locator('.hud').waitFor()
  const s = await state()
  const plan = []
  const record = (move, after) => plan.push({ move, want: economic(after) })
  const run = expand ? conquest(s.seed, record) : peaceful('normal', s.seed, false, record)
  assert.equal(run.s.mode, 'won')
  console.log('Playing', plan.length, 'moves, seed', s.seed, 'on', host.url)
  for (const { move, want } of plan) {
    last = move
    await navigate(move)
    await perform(move)
    if (move.type === 'next') {
      await page.waitForFunction(
        (w) => JSON.parse(localStorage.getItem('kaliostro.v1.save.auto')).state.week === w,
        want.week,
      )
      console.log('Week', want.week, '·', want.mode, '·', want.event?.id || '—')
      if (want.week % 4 === 0 && want.mode === 'playing') await shot('report-' + want.week)
    }
    const actual = await state()
    assert.deepEqual(economic(actual), want, JSON.stringify(move) + ' at ' + want.week)
  }
  await page.locator('.victory').waitFor()
  const win = await state()
  assert.equal(win.hero.sex, expand ? 'king' : 'queen')
  for (const id of ['east', 'coast']) {
    assert.equal(win.nations[id].status, expand ? 'annexed' : 'ally')
    if (expand) {
      assert.equal(win.nations[id].lands, 2)
      assert.equal(win.choices['province:' + id], 'charter')
    }
  }
  console.log(expand ? 'Both states annexed with local government' : 'Both alliances ratified')
  await shot('victory')
  await perform({ type: 'continue' })
  await page.locator('.victory').waitFor({ state: 'hidden' })
  assert.equal((await state()).mode, 'free')
  await press('next')
  await perform({ type: 'next' })
  await page.waitForFunction(
    (w) => JSON.parse(localStorage.getItem('kaliostro.v1.save.auto')).state.week === w,
    run.s.week + 1,
  )
  assert.equal((await state()).mode, 'free')
  assert.deepEqual(errors, [])
  console.log('Victory, free play and another week passed')
} catch (error) {
  console.error('Last move', last, errors)
  console.error((await page.locator('body').innerText()).slice(-880))
  await shot('failure')
  throw error
} finally {
  await browser.close()
  host.close()
}
