import { lotsToRestore, projectAt } from '../content/works'
import { allies, note, wars } from './core'
import { factions, nations, people, type State } from './model'

type Feat = { name: string; task: string; icon: string; page: string; achieved: (s: State) => boolean }
const honors: Record<string, Feat> = {
  city: {
    name: 'Снова горят окна',
    task: 'Восстановите все три разрушенных квартала.',
    icon: 'town',
    page: 'works',
    achieved: (s) => lotsToRestore.every((site) => projectAt(s, site)),
  },
  treaty: {
    name: 'Четыре подписи',
    task: 'Заключите союз со всеми тремя державами одновременно.',
    icon: 'ally',
    page: 'world',
    achieved: (s) => nations.every((k) => s.nations[k].status === 'ally'),
  },
  works: {
    name: 'Огни слободы',
    task: 'Выплавьте 100 стали. Улучшите плавильню и оружейную до третьего уровня.',
    icon: 'factory',
    page: 'production',
    achieved: (s) =>
      s.progress.steel >= 100 &&
      ['smelter', 'arsenal'].every((k) =>
        s.buildings.some((b) => b.kind === k && !b.paused && b.level === 3),
      ),
  },
  letters: {
    name: 'Личные письма',
    task: 'Завершите вторые личные дела пяти собеседников.',
    icon: 'heart',
    page: 'people',
    achieved: (s) => people.filter((k) => ['0', '1'].includes(s.choices['case:' + k])).length >= 5,
  },
  academy: {
    name: 'Шесть кафедр',
    task: 'Откройте все шесть технологий.',
    icon: 'book',
    page: 'tech',
    achieved: (s) => s.techs.length === 6,
  },
  trust: {
    name: 'Единогласие',
    task: 'Примите четыре закона и поднимите поддержку всех сословий до 70.',
    icon: 'council',
    page: 'laws',
    achieved: (s) => s.laws.length >= 4 && factions.every((f) => s.factions[f] >= 70),
  },
  harbor: {
    name: 'Под одним знаменем',
    task: 'Присоедините державу и утвердите управление новой областью.',
    icon: 'flag',
    page: 'world',
    achieved: (s) => nations.some((k) => s.nations[k].status === 'annexed' && !!s.choices['province:' + k]),
  },
  envoys: {
    name: 'Чужие ключи',
    task: 'Примите двух иноземных сановников на службу.',
    icon: 'people',
    page: 'people',
    achieved: (s) => nations.filter((k) => s.nations[k].agent).length >= 2,
  },
  peace: {
    name: 'Золотой век',
    task: 'Переживите вторую зиму. Поднимите авторитет до 90, завершите суд и обеспечьте мир на всех трёх границах через союзы или присоединения.',
    icon: 'crown',
    page: 'kingdom',
    achieved: (s) =>
      s.progress.winters >= 2 && s.authority >= 90 && !!s.trial && allies(s).length === 3 && !wars(s).length,
  },
}
export function legacy(s: State) {
  return Object.entries(honors).map(([id, entry]) => ({
    ...entry,
    id,
    date: Number(s.choices['legacy:' + id] || 0),
  }))
}
export function recordLegacy(s: State) {
  for (const feat of legacy(s)) {
    if (!feat.date && feat.achieved(s)) {
      s.choices['legacy:' + feat.id] = String(s.week)
      note(s, 'Наследие короны · ' + feat.name)
    }
  }
}
