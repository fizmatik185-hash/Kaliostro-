import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newGame } from '../src/sim/core'
import { plan } from '../src/sim/economy'
import { railNetwork } from '../src/sim/rail'
import { decode, encode } from '../src/sim/save'
import { createBuilding, deposits, key, placement, railPath, tileNoise, trackClear } from '../src/sim/world'

function industrialCity() {
  const s = newGame()
  for (const p of deposits) s.buildings.push(createBuilding(p.kind, p, s.nextId++))
  for (let x = 0; x < 44; x += 3)
    for (let y = 0; y < 44; y += 3) {
      const kind = s.nextId % 2 === 0 ? 'arsenal' : 'smelter'
      const p = { x, y }
      if (!placement(s, kind, p, true)) s.buildings.push(createBuilding(kind, p, s.nextId++))
    }
  for (let x = 0; x < 44; x++)
    for (let y = 0; y < 44; y++) if (trackClear(s, { x, y })) s.rails.push(key({ x, y }))
  for (const b of s.buildings) b.level = 3
  return decode(encode(s)).state
}
test('Bulk routing matches tile-by-tile search including disconnected yards, ties and depleted sources', () => {
  const s = industrialCity()
  const rails = s.rails
  assert.ok(s.buildings.length > 65)
  const sources = s.buildings.filter((b) => b.kind === 'smelter')
  const targets = s.buildings.filter((b) => b.kind === 'arsenal')
  for (const [seed, density] of [0, 0.48, 0.76, 0.95, 1].entries()) {
    s.rails = rails.filter((k) => tileNoise(k, seed) < density)
    const network = railNetwork(s)
    const available = new Map(sources.map((b) => [b.id, b.level]))
    for (const target of targets) {
      const reference = sources
        .map((a) => ({ a, path: railPath(s, a, target).map(key) }))
        .filter((r) => r.path.length)
        .sort((a, b) => a.path.length - b.path.length)
      for (const { a, path } of reference) {
        const found = network.nearest([a], target, new Map([[a.id, 1]]))
        assert.equal(found.source, a)
        assert.deepEqual(network.path(a, found.end), path)
      }
      for (let i = 0; i < 4; i++) {
        const found = network.nearest(sources, target, available)
        const expected = reference.find((r) => available.get(r.a.id)! > 0)
        assert.equal(found.connected, reference.length > 0)
        assert.equal(found.source, expected?.a)
        if (found.source && expected) {
          assert.deepEqual(network.path(found.source, found.end), expected.path)
          available.set(found.source.id, available.get(found.source.id)! - 1)
        }
      }
    }
  }
  const forecast = plan(s)
  assert.equal(forecast.shipments.length, 18)
  const start = performance.now()
  for (let i = 0; i < 30; i++) plan(s)
  console.log(
    s.buildings.length,
    'buildings,',
    s.rails.length,
    'rails, mean forecast',
    ((performance.now() - start) / 30).toFixed(2),
    'ms',
  )
})
