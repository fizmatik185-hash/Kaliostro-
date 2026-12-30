// VERSION and FILES are injected by offline.mjs after the production build.
const base = self.registration.scope
const prefix = 'kaliostro:' + new URL(base).pathname + ':'
const name = prefix + VERSION
const digests = Object.entries(FILES)
const allowed = new Set(digests.map(([file]) => new URL(file, base).href))
const indexURL = new URL('__kaliostro_file_index__', base).href
const documentURL = new URL('index.html', base).href
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name)
      // A failed installation never takes control from a working edition.
      // The previous edition stays usable during an update. Copy unchanged
      // assets locally and verify new transfers before marking this cache ready.
      const prior = (await caches.keys()).filter((k) => k.startsWith(prefix) && k !== name).pop()
      const previous = prior && (await caches.open(prior))
      const marker = previous && (await previous.match(indexURL))
      const old = marker ? await marker.json() : {}
      const queue = digests.slice()
      const take = async () => {
        while (queue.length) {
          const [path, integrity] = queue.shift()
          const url = new URL(path, base).href
          let response = previous && old[path] === integrity && (await previous.match(url))
          if (!response) {
            try {
              response = await fetch(url, { integrity, cache: 'no-cache', credentials: 'same-origin' })
            } catch {
              response = await fetch(url + '?release=' + VERSION, {
                integrity,
                cache: 'reload',
                credentials: 'same-origin',
              })
            }
          }
          if (!response.ok || response.redirected) throw new Error('Asset unavailable · ' + path)
          await cache.put(url, response)
        }
      }
      const transfers = await Promise.allSettled(Array.from({ length: 4 }, take))
      const failed = transfers.find((result) => result.status === 'rejected')
      if (failed) {
        await caches.delete(name)
        throw failed.reason
      }
      await cache.put(indexURL, new Response(JSON.stringify(FILES)))
    })(),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const old = (await caches.keys()).filter((k) => k.startsWith(prefix) && k !== name)
      await Promise.all(old.map((k) => caches.delete(k)))
      await self.clients.claim()
    })(),
  )
})
async function serve(request, url) {
  const cache = await caches.open(name)
  const cached = await cache.match(url)
  if (!cached) return fetch(request)
  const range = request.headers.get('range')
  if (!range || !url.endsWith('.mp3')) return cached
  const match = /^bytes=(\d*)-(\d*)$/.exec(range)
  if (!match) return fetch(request)
  const blob = await cached.blob()
  const size = blob.size
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1
  if (start > end || start >= size)
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } })
  return new Response(blob.slice(start, end + 1, blob.type), {
    status: 206,
    headers: {
      'Content-Type': blob.type || 'audio/mpeg',
      'Content-Length': String(end + 1 - start),
      'Content-Range': 'bytes ' + start + '-' + end + '/' + size,
      'Accept-Ranges': 'bytes',
    },
  })
}
self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(base)) return
  const url = new URL(request.url)
  const target =
    request.mode === 'navigate' &&
    (url.origin + url.pathname === base || url.origin + url.pathname === documentURL)
      ? documentURL
      : url.href
  if (!allowed.has(target)) return
  event.respondWith(serve(request, target))
})
