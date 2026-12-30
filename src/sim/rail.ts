import type { Building, State } from './model'
import { key, perimeter } from './world'

type RouteTable = {
  previous: Int16Array
  rank: Int16Array
  length: Int16Array
}

// Use the same four directions, multi-source order and tie-breaking as the
// construction pathfinder. A weekly forecast traverses each producer's network
// at most once. Only routes that actually receive cargo need a list of tiles.
export function railNetwork(s: State) {
  const rails = new Uint8Array(64 * 44)
  for (const k of s.rails) rails[k] = 1
  const tables = new Map<number, RouteTable>()
  const ports = new Map<number, number[]>()
  const terminals = (b: Building) => {
    if (!ports.has(b.id))
      ports.set(
        b.id,
        perimeter(b)
          .map(key)
          .filter((k) => rails[k] === 1),
      )
    return ports.get(b.id)!
  }
  const queue = new Int16Array(s.rails.length)
  const offsets = [1, 64, -1, -64]
  function routes(a: Building) {
    const existing = tables.get(a.id)
    if (existing) return existing
    const previous = new Int16Array(rails.length),
      length = new Int16Array(rails.length),
      rank = new Int16Array(rails.length)
    let n = 0
    for (const k of terminals(a)) {
      length[k] = 1
      previous[k] = -1
      queue[n++] = k
      rank[k] = n
    }
    for (let i = 0; i < n; i++) {
      const k = queue[i]
      for (const dx of offsets) {
        const q = k + dx
        if (!rails[q] || length[q]) continue
        previous[q] = k
        length[q] = length[k] + 1
        queue[n++] = q
        rank[q] = n
      }
    }
    const tab = { previous, length, rank }
    tables.set(a.id, tab)
    return tab
  }
  function nearest(producers: Building[], b: Building, available: Map<number, number>) {
    let source: Building | undefined
    let end = -1,
      minimum = Infinity,
      connected = false
    const dest = terminals(b)
    if (dest.length)
      for (const a of producers) {
        const hasCapacity = (available.get(a.id) || 0) > 0
        if ((connected && !hasCapacity) || !terminals(a).length) continue
        const table = routes(a)
        let best = -1
        for (const k of dest) {
          if (table.rank[k] && (best < 0 || table.rank[k] < table.rank[best])) best = k
        }
        if (best < 0) continue
        connected = true
        if (!hasCapacity || table.length[best] >= minimum) continue
        source = a
        minimum = table.length[best]
        end = best
        if (minimum === 1) break
      }
    return { source, end, connected }
  }
  function path(a: Building, end: number) {
    const { previous } = routes(a)
    const list: number[] = []
    for (let k = end; k >= 0; k = previous[k]) list.push(k)
    return list.reverse()
  }
  return { nearest, path }
}
