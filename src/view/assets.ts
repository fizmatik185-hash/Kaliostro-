import type { State } from '../sim/model'
import { season } from '../sim/core'
import { outdoor } from '../sim/world'

const base = import.meta.env.BASE_URL
export const artUrl = (name: string) => base + 'art/' + name + '.webp'
const requests = new Map<string, Promise<HTMLImageElement>>()
const load = (url: string) => {
  let promise = requests.get(url)
  if (!promise) {
    promise = new Promise<HTMLImageElement>((ok, fail) => {
      const image = new Image()
      image.onload = () => {
        image.decode().then(
          () => ok(image),
          () => ok(image),
        )
      }
      image.onerror = () => {
        requests.delete(url)
        fail(new Error('Не удалось загрузить ' + url))
      }
      image.src = url
    })
    requests.set(url, promise)
  }
  return promise
}
export const groundId = (s: State) => (s.hero.scene === 'capital' ? 'capital-' + season(s) : s.hero.scene)
export async function images(s: State) {
  const land = groundId(s),
    outside = outdoor(s.hero.scene)
  const url = outside ? base + 'land/' + land + '.webp' : artUrl(land)
  // Only the active terrain needs to stay decoded. Reuse character atlases.
  for (const k of requests.keys())
    if ((k.includes('/land/') || k.endsWith('hall.webp') || k.endsWith('archive.webp')) && k !== url)
      requests.delete(k)
  requests.delete(artUrl(s.hero.sex === 'queen' ? 'king' : 'queen'))
  const [ground, sprites, palace, hero, court, crowd, works] = await Promise.all([
    load(url),
    ...['sprites', 'palace', s.hero.sex, 'court', 'people', 'works'].map((id) => load(artUrl(id))),
  ])
  return { ground, sprites, palace, hero, court, crowd, works }
}
export type Textures = Awaited<ReturnType<typeof images>>
