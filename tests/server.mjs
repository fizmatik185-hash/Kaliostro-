import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'

export async function site(transform) {
  if (!transform && process.env.K_TEST_URL) return { url: process.env.K_TEST_URL, close() {} }
  const root = resolve('dist'),
    base = '/Kaliostro-/'
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.webmanifest': 'application/manifest+json',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.mp3': 'audio/mpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
  }
  const server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
      if (!path.startsWith(base)) throw Error()
      const name = resolve(root, path.slice(base.length) || 'index.html')
      if (!name.startsWith(root + sep)) throw Error()
      const data = await readFile(name)
      res.setHeader('Content-Type', types[extname(name)] || 'application/octet-stream')
      res.setHeader('Cache-Control', 'no-store')
      res.writeHead(200).end(
        transform
          ? transform(
              name
                .slice(root.length + 1)
                .split(sep)
                .join('/'),
              data,
            )
          : data,
      )
    } catch {
      res.writeHead(404).end('No such file')
    }
  })
  await new Promise((finish, fail) => server.listen(0, '127.0.0.1', finish).on('error', fail))
  return { url: 'http://127.0.0.1:' + server.address().port + base, close: () => server.close() }
}
