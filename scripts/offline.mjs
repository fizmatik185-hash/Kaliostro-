import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

const dir = 'dist'
const all = await readdir(dir, { recursive: true, withFileTypes: true })
const names = all
  .filter((x) => x.isFile())
  .map((x) =>
    join(x.parentPath, x.name)
      .slice(dir.length + 1)
      .replaceAll('\\', '/'),
  )
  .sort()
const hash = createHash('sha256')
const worker = await readFile('scripts/worker.js', 'utf8')
hash.update(worker)
const assets = []
const digests = {}
let size = 0
for (const name of names) {
  if (
    !/\.(js|css|html|webp|png|svg|woff2|mp3|webmanifest)$/.test(name) ||
    name === 'art/terrain.webp' ||
    name === 'sw.js'
  )
    continue
  const data = await readFile(join(dir, name))
  hash.update(name).update(data)
  assets.push(name)
  digests[name] = 'sha256-' + createHash('sha256').update(data).digest('base64')
  size += data.length
}
const version = hash.digest('hex').slice(0, 16)
await writeFile(
  join(dir, 'sw.js'),
  'const VERSION=' + JSON.stringify(version) + '\nconst FILES=' + JSON.stringify(digests) + '\n' + worker,
)
await writeFile(join(dir, '.nojekyll'), '')
console.log(
  'Offline edition ' + version + ' · ' + assets.length + ' files · ' + (size / 1048576).toFixed(2) + ' MiB',
)
