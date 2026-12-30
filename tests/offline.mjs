import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { site } from './server.mjs'
import assert from 'node:assert/strict'

let phase = 'first'
const requests = []
const doc = await readFile('dist/index.html', 'utf8')
const changed = doc.replace('</head>', '<meta name="release-test" content="new"></head>')
const digest = 'sha256-' + createHash('sha256').update(changed).digest('base64')
const host = await site((name, body) => {
  requests.push(name)
  if (phase === 'first') return body
  if (name === 'sw.js')
    return body
      .toString()
      .replace(/^const VERSION=.+/m, 'const VERSION="' + phase + '"')
      .replace(/"index\.html":"[^"]+"/, '"index.html":"' + digest + '"')
  if (name === 'index.html') return phase === 'broken' ? 'corrupt' : changed
  return body
})
const path = process.env.BROWSER_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath: path })
const ctx = await browser.newContext()
const p = await ctx.newPage()
p.setDefaultTimeout(25000)

try {
  await p.goto(host.url)
  await p.click('button[data-do="settings"]')
  await p.waitForSelector('#offline-status[data-state="ready"]')
  await p.waitForFunction(() => !!navigator.serviceWorker.controller)
  const checkUpdate = () =>
    p.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready
      const status = new Promise((resolve) => {
        reg.addEventListener(
          'updatefound',
          () => {
            const worker = reg.installing
            worker.addEventListener('statechange', () => {
              if (['redundant', 'installed'].includes(worker.state)) resolve(worker.state)
            })
          },
          { once: true },
        )
      })
      await reg.update()
      return status
    })
  phase = 'broken'
  assert.equal(await checkUpdate(), 'redundant')
  assert.ok(await p.evaluate(async () => !(await navigator.serviceWorker.ready).waiting))
  assert.equal(
    await p.evaluate(async () => (await (await fetch('./index.html')).text()).includes('release-test')),
    false,
  )
  assert.ok(!(await p.evaluate(async () => await caches.keys())).some((name) => name.endsWith(':broken')))
  console.log('A damaged release cannot replace the working cache')
  requests.length = 0
  phase = 'second'
  assert.equal(await checkUpdate(), 'installed')
  await p.waitForSelector('#offline-status[data-state="update"]')
  assert.ok(!requests.some((name) => name.endsWith('.webp') || name.endsWith('.mp3')))
  assert.ok(requests.includes('index.html'))
  console.log('Update network requests ·', requests.join(', '))
  await p.close()
  await ctx.setOffline(true)
  const next = await ctx.newPage()
  await next.goto(host.url)
  await next.waitForSelector('.main-menu')
  assert.equal(await next.locator('meta[name="release-test"]').getAttribute('content'), 'new')
  await next.click('button[data-do="new"]')
  await next.click('button[data-do="start"]')
  await next.waitForSelector('.hud')
  assert.equal((await next.evaluate(() => caches.keys())).length, 1)
  console.log('Updated game launched completely offline')
} finally {
  await browser.close()
  host.close()
}
