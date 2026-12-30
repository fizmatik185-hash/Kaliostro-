import { country, faction, seasonNames } from '../content/catalog'
import { selectEvent } from '../content/events'
import { factions, goods, type State } from './model'
import { adjust, allies, clamp, dateOf, lands, maxSeals, note, recordOf, season, sign, wars } from './core'
import { plan } from './economy'
import { recordLegacy } from './legacy'
import { foreignWeek } from './war'
import { trials, pledgeInfo } from './politics'

export function objectives(s: State) {
  const p = plan(s)
  const production = p.lines.some((l) => l.out.steel) && p.shipments.some((l) => l.good === 'steel')
  const safe = allies(s).length
  const hard = s.difficulty === 'hard',
    easy = s.difficulty === 'story'
  const steel = hard ? 36 : easy ? 12 : 18,
    arms = hard ? 32 : easy ? 12 : 20
  const army = hard ? 36 : easy ? 24 : 30,
    rifles = hard ? 28 : easy ? 16 : 20,
    cannons = hard ? 3 : easy ? 1 : 2
  const authority = hard ? 80 : easy ? 65 : 70,
    count = hard ? 3 : 2
  return [
    {
      name: 'Вернуть промышленность',
      text:
        'Выплавить ' +
        steel +
        ' стали, собрать ' +
        arms +
        ' ед. оружия и сохранить работающую цепь. Пушка считается за 4 ед.',
      value: s.progress.steel + ' стали · ' + s.progress.arms + ' оружия' + (production ? '' : ' · простой'),
      done: s.progress.steel >= steel && s.progress.arms >= arms && production,
      page: 'production',
    },
    {
      name: 'Вооружить полк',
      text: 'Войско от ' + army + ' чел., запас от ' + rifles + ' ружей. Пушки · ' + cannons + '.',
      value: s.army + ' солд. · ' + s.stock.rifles + ' руж. · ' + s.stock.cannons + ' пуш.',
      done: s.army >= army && s.stock.rifles >= rifles && s.stock.cannons >= cannons,
      page: 'army',
    },
    {
      name: 'Утвердить корону',
      text: 'Авторитет от ' + authority + '. Законы и технологии · по ' + count + '.',
      value: s.authority + ' авт. · ' + s.laws.length + ' зак. · ' + s.techs.length + ' тех.',
      done: s.authority >= authority && s.laws.length >= count && s.techs.length >= count,
      page: 'council',
    },
    {
      name: 'Покончить с Братством',
      text: 'Раскрыть три ячейки и провести суд.',
      value: s.trial ? trials[s.trial].title : s.cells.length + ' из 3 · ' + s.clues + ' улик',
      done: !!s.trial,
      page: 'cult',
    },
    {
      name: 'Закрепить границы',
      text: 'Заручиться поддержкой двух держав или присоединить их. Закончить все войны.',
      value: safe + ' из 2 · ' + (wars(s).length ? 'Идёт война' : 'Мир'),
      done: safe >= 2 && !wars(s).length,
      page: 'world',
    },
    {
      name: 'Пережить зиму',
      text: 'Довести страну до начала второго года.',
      value: dateOf(s.week),
      done: s.progress.winters >= 1,
      page: 'treasury',
    },
  ]
}

export function outcome(s: State, checkWin = false) {
  let end = ''
  if (lands(s) < 0) end = 'Последний рубеж пал. Над дворцом подняли чужое знамя.'
  else if (s.cult >= 100)
    end =
      'Братство забрало ключи от казны. На рассвете вместо ваших указов на площади читали клятвы сборщиков.'
  else if (s.authority <= 0) end = 'Караул сложил оружие. Совет отозвал присягу и передал печать регенту.'
  else if (s.revolts >= 3)
    end = 'После трёх недель мятежа сословия созвали чрезвычайный совет. Вас лишили престола.'
  if (end) {
    s.mode = 'lost'
    s.outcome = end
    s.event = null
    note(s, end)
  } else if (checkWin && s.mode === 'playing' && objectives(s).every((q) => q.done)) {
    s.mode = 'won'
    const empire = allies(s).filter((k) => s.nations[k].status === 'annexed')
    s.outcome =
      (empire.length === 0
        ? 'Торговые пути снова открыты. Дети у застав знают флаги соседей по посольским каретам.'
        : empire.length === 1
          ? 'Между соседями проведены новые границы. Победу закрепили печати послов.'
          : 'На всех дорогах от перевала до моря встаёт солнце Калиостро. Знамёна прежних держав перенесли в зал совета.') +
      ' ' +
      (s.trial ? trials[s.trial].epilogue : '')
    s.event = null
    note(s, 'Калиостро восстановлено. ' + s.outcome)
  }
}
export function advance(s: State) {
  const before = { ...s.stock },
    pol = { authority: s.authority, cult: s.cult, ...s.factions }
  const w = s.week
  const p = plan(s)
  const news = [...p.notes]
  s.stock = p.stock
  adjust(s, p.changes)
  for (const l of p.lines) {
    s.progress.steel += l.out.steel || 0
    s.progress.arms += (l.out.rifles || 0) + (l.out.cannons || 0) * 4
  }
  if (!s.trial && s.cult >= 75)
    news.push('Братство близко к захвату дворца. При 100 влияния корона будет потеряна.')
  if (s.authority <= 20) news.push('Авторитет падает. При 0 совет отзовёт присягу.')
  s.week++
  s.seals = maxSeals(s)
  s.used = []
  if (s.week % 4 === 0) {
    news.unshift('Наступает ' + seasonNames[season(s)].toLowerCase() + '.')
    if (season(s) === 0) s.progress.winters++
  }
  if (s.week % 16 === 11) news.push('До зимы одна неделя. Проверьте зерно и уголь.')
  for (const follow of s.delayed.filter((d) => d.week === s.week)) {
    adjust(s, follow.effect)
    news.push(follow.text)
  }
  s.delayed = s.delayed.filter((d) => d.week > s.week)
  foreignWeek(s, news)
  if (s.promise && s.week >= s.promise.due) {
    const house = s.promise.house
    if (pledgeInfo(s, house).done) {
      adjust(s, { authority: 6, [house]: 4, gold: 15 })
      news.push('Обещание выполнено · ' + faction[house] + '. Авторитет +6, поддержка +4, казна +15.')
    } else {
      adjust(s, { authority: -9, [house]: -22, cult: 4 })
      news.push('Слово нарушено · ' + faction[house] + '. Авторитет −9, поддержка −22.')
    }
    s.promise = null
  }
  if (factions.some((k) => s.factions[k] <= 10)) {
    s.revolts++
    news.push('Мятеж · ' + s.revolts + ' из 3 недель. Поднимите поддержку каждого сословия выше 10.')
  } else s.revolts = 0
  const changes: string[] = []
  for (const key of [...factions, 'authority', 'cult'] as const) {
    const delta = (key === 'authority' || key === 'cult' ? s[key] : s.factions[key]) - pol[key]
    if (delta)
      changes.push(
        (key === 'authority' ? 'Авторитет' : key === 'cult' ? 'Братство' : faction[key]) + ' ' + sign(delta),
      )
  }
  for (const g of goods) s.stock[g] = clamp(s.stock[g], 0, 999999)
  const net = recordOf(goods, (g) => s.stock[g] - before[g])
  s.report = { week: w, net, changes, message: news }
  for (const item of news) if (s.journal[0]?.text !== item) note(s, item)
  if (!news.length)
    note(s, 'Казна ' + sign(net.gold) + ' · зерно ' + sign(net.food) + ' · сталь ' + sign(net.steel))
  outcome(s, true)
  if (s.mode !== 'lost') recordLegacy(s)
  if (s.mode === 'playing' || s.mode === 'free') s.event = selectEvent(s)
}

export function dangers(s: State, p = plan(s)) {
  const list: string[] = []
  if (s.authority < 20) list.push('Совет готов отозвать присягу')
  if (s.cult >= 75) list.push('Братство готовит переворот')
  if (s.revolts) list.push('Мятеж сословий · ' + s.revolts + '/3')
  for (const id of wars(s))
    list.push(country[id].name + ' · до удара ' + (s.nations[id].invasion - s.week) + ' нед.')
  if (p.deficits.gold) list.push('Не хватает жалованья')
  if (p.deficits.food) list.push('Грядёт голод')
  if (p.deficits.coal) list.push('Нечем топить дома')
  return list
}
