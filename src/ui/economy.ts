import { building, resource, seasonNames, seasonText } from '../content/catalog'
import { derelict, lotsToRestore, projectAt, projects, restoration, type BlockId } from '../content/works'
import { season, sign, spending } from '../sim/core'
import { cropYield, extraction, foodCapacity, prices, recipes } from '../sim/economy'
import { goods, kinds, type Building, type Good, type Kind, type Plan, type State } from '../sim/model'
import { quote } from '../sim/actions'
import { balance, button, esc, icon, picture, stamp } from './shared'
import {
  act,
  actionId,
  amount,
  card,
  costOf,
  deltaList,
  drawer,
  effectText,
  gap,
  head,
  kicker,
  link,
  nav,
  pair,
  ready,
  row,
  statusBar,
  sub,
  tab,
  tag,
  text,
  tip,
} from './components'

const stockTabs = (page: string) =>
  tab(page, [
    ['treasury', 'Сводка'],
    ['market', 'Рынок'],
    ['taxes', 'Налоги'],
    ['calendar', 'Сезоны'],
  ])
const buildTabs = (page: string) =>
  tab(page, [
    ['build', 'Построить'],
    ['production', 'Здания'],
    ['network', 'Рельсы'],
    ['works', 'Город'],
  ])
const economy = (s: State, page: string, body: string) =>
  drawer('treasury', body, { tabs: stockTabs(page), top: page === 'treasury' ? '' : statusBar(s) })
const industry = (s: State, page: string, body: string) =>
  drawer('production', body, { tabs: buildTabs(page), top: statusBar(s), heading: 'Промышленность' })
export function ledger(s: State, p: Plan) {
  return (
    '<table class="ledger"><thead><tr><th>Ресурс</th><th>Запас</th><th>Итог недели</th><th>Будет</th></tr></thead><tbody>' +
    goods
      .map(
        (g) =>
          '<tr><td>' +
          stamp(g) +
          resource[g] +
          '</td><td>' +
          s.stock[g] +
          '</td><td>' +
          balance(p.net[g]) +
          '</td><td>' +
          (p.deficits[g] ? '<span class="red">−' + p.deficits[g] + '</span>' : p.stock[g]) +
          '</td></tr>',
      )
      .join('') +
    '</tbody></table>'
  )
}
export function treasury(s: State, p: Plan) {
  return economy(
    s,
    'treasury',
    ledger(s, p) +
      sub(
        'Зернохранилища вмещают ' +
          foodCapacity(s) +
          ' зерна. Излишки автоматически продаются за треть цены в монетах.',
      ) +
      (p.notes.length
        ? tip(p.notes.join(' '), 'warn', Object.keys(p.deficits).length ? 'warning' : '')
        : '') +
      row(nav('taxes', 'Налог ' + s.tax + '%', 'tax'), nav('market', 'На рынок', 'market', 'main')) +
      head('Доходы и расходы', tag('За неделю')) +
      '<div class="rows">' +
      p.balances.map((b) => pair(esc(b.label), deltaList(b.delta))).join('') +
      '</div>' +
      (Object.values(p.changes).some(Boolean)
        ? tip('При таких запасах · ' + effectText(p.changes), 'scales')
        : '') +
      link('edict', 'Издать указ'),
  )
}
export function market(s: State) {
  const items = goods.filter((g): g is Exclude<Good, 'gold'> => g !== 'gold')
  return economy(
    s,
    'market',
    tip(
      'Цены зависят от сезона и торговых договоров. За неделю можно купить и продать по четыре партии каждого товара.',
      'market',
    ) +
      items
        .map((g) => {
          const price = prices(s, g)
          return card(
            head(stamp(g) + ' ' + resource[g] + ' × ' + price.lot, tag('Запас ' + s.stock[g])) +
              row(
                ...[true, false].map((buy) => {
                  const m = { type: 'trade' as const, good: g, buy },
                    q = quote(s, m)
                  return button(
                    actionId(m),
                    (buy ? 'Купить ' : 'Продать ') + amount('gold', buy ? price.buy : price.sell),
                    'btn ' + (buy ? 'main' : ''),
                    buy ? 'Купить · ' + resource[g] : 'Продать · ' + resource[g],
                    !q.ok,
                    'data-move="trade"',
                  )
                }),
              ),
          )
        })
        .join('') +
      link('world', 'Заключить торговый договор'),
  )
}
export function taxes(s: State, p: Plan) {
  const info = [
    'Горожане +2, цеха +1. При довольных горожанах растёт авторитет.',
    'Обычная ставка. При довольных горожанах растёт авторитет.',
    'Горожане −2 в неделю. Знать и мастера не возражают.',
    'Горожане −5, цеха −3, знать −2 и авторитет −2 в неделю.',
  ]
  const income = p.balances.find((b) => b.label === 'Налоги и владения')!.delta.gold!
  return economy(
    s,
    'taxes',
    head('Подати и земли', tag('+' + income + ' мон.')) +
      text(
        'Ставку можно менять до конца недели. Доход также зависит от числа владений и поддержки горожан.',
      ) +
      [5, 10, 15, 20]
        .map((rate, i) => {
          const diff =
            Math.floor(((s.difficulty === 'hard' ? 2.25 : 2.55) + s.factions.folk / 105) * rate) -
            Math.floor(((s.difficulty === 'hard' ? 2.25 : 2.55) + s.factions.folk / 105) * s.tax)
          return button(
            actionId({ type: 'tax', rate }),
            '<b>' +
              rate +
              '%</b><span><strong>Казна за неделю ' +
              balance(p.net.gold + diff) +
              '</strong><small>' +
              info[i] +
              '</small></span>' +
              icon(rate === s.tax ? 'done' : 'next'),
            'pick-row ' + (rate === s.tax ? 'picked' : ''),
            'Установить налог ' + rate + '%',
            false,
            'data-move="tax"',
          )
        })
        .join('') +
      link('council', 'Посмотреть поддержку сословий'),
  )
}
export function calendar(s: State, p: Plan) {
  const q = season(s)
  return economy(
    s,
    'calendar',
    head('Год ' + (1 + Math.floor(s.week / 16)), tag('Неделя ' + ((s.week % 16) + 1) + ' из 16')) +
      tip(
        'Год длится 16 недель. На каждом ходу вы решаете, когда завершить неделю. Пока вы в пути, время не идёт.',
        'clock',
      ) +
      seasonNames
        .map((name, i) =>
          card(
            head(name, i === q ? tag('Сейчас · ' + ((s.week % 4) + 1) + '/4', 'green') : '') +
              text(seasonText[i]) +
              sub('Зерно с фермы первого уровня · ' + [10, 16, 24, 0][i] + ' без улучшений.'),
            i === q ? 'highlight' : '',
          ),
        )
        .join('') +
      tip(
        'В ближайший ход · ' +
          (p.net.food >= 0 ? '+' : '') +
          p.net.food +
          ' зерна, ' +
          sign(p.net.coal) +
          ' угля.',
        'wheat',
      ) +
      nav('next', 'Завершить неделю', 'right', 'main'),
  )
}

function buildingChoice(s: State, k: Kind) {
  const b = building[k],
    cost = { ...b.cost, seals: 1 }
  const short = spending(s, cost)
  const noVein = (k === 'coal' || k === 'ore') && s.buildings.filter((f) => f.kind === k).length >= 2
  return button(
    'place:' + k,
    picture(b.art) +
      '<span><strong>' +
      b.name +
      '</strong>' +
      costOf(s, cost) +
      '<small>' +
      (noVein
        ? 'Все месторождения заняты.'
        : short || b.size + ' × ' + b.size + ' · содержание ' + b.upkeep + ' мон.') +
      '</small></span>' +
      icon('next'),
    'pick-row building-choice',
    b.name,
    noVein,
  )
}
export function construction(s: State) {
  return industry(
    s,
    'build',
    tip(
      'Выберите здание. Мастер предложит участок, который можно сменить касанием карты. Печать и материалы спишутся после подтверждения.',
      'hammer',
    ) +
      head('Промышленная цепь') +
      kinds
        .slice(0, 4)
        .map((k) => buildingChoice(s, k))
        .join('') +
      link('network', 'Железная дорога', 'rail') +
      head('Хозяйство и защита') +
      kinds
        .slice(4)
        .map((k) => buildingChoice(s, k))
        .join('') +
      link('market', 'Купить материалы'),
  )
}
function floorInfo(b: Building, p: Plan) {
  const l = p.lines.find((x) => x.id === b.id)!
  if ((l.reason && !l.loads) || b.paused) return tag(l.reason, b.paused ? 'soft' : 'red')
  if (b.kind === 'fort') return tag('Оборона +' + b.level * 14, 'green')
  if (b.kind === 'barn') return tag('Вместимость +' + b.level * 100, 'green')
  return deltaList(l.out) + (l.reason ? tag(l.reason, b.kind === 'farm' ? '' : 'red') : '')
}
export function production(s: State, p: Plan) {
  return industry(
    s,
    'production',
    card(
      kicker('На этой неделе') +
        head('От шахты до оружейной') +
        '<div class="supply">' +
        picture('coal') +
        '<i>+</i>' +
        picture('ore') +
        icon('right') +
        picture('smelter') +
        icon('right') +
        picture('arsenal') +
        '</div>' +
        row(link('network', 'Поставки · ' + p.shipments.length, 'rail')),
    ) +
      head('Ваши здания', tag(String(s.buildings.length))) +
      (s.buildings.length
        ? s.buildings
            .map((b) =>
              button(
                'facility:' + b.id,
                picture(b.kind) +
                  '<span><strong>' +
                  building[b.kind].name +
                  ' №' +
                  b.id +
                  '</strong><small>Уровень ' +
                  b.level +
                  ' · ' +
                  (b.paused ? 'стоит' : building[b.kind].upkeep * b.level + ' мон. в неделю') +
                  '</small>' +
                  floorInfo(b, p) +
                  '</span>' +
                  icon('next'),
                'pick-row facility-row',
              ),
            )
            .join('')
        : tip('Зданий нет. Заложите первую шахту.')) +
      nav('build', 'Поставить здание', 'hammer', 'main') +
      link('works', 'Восстановить кварталы', 'town'),
  )
}
const pairings = (s: State, which?: number, slot = 0) => {
  const pairs: [Building, Building][] = []
  for (const furnace of s.buildings.filter((b) => b.kind === 'smelter')) {
    for (const b of s.buildings.filter((b) => ['coal', 'ore', 'arsenal'].includes(b.kind))) {
      if (which && which !== furnace.id && which !== b.id) continue
      const [a, z] = b.kind === 'arsenal' ? [furnace, b] : [b, furnace]
      pairs.push([a, z])
    }
  }
  if (!pairs.length)
    return tip('Для маршрута нужна плавильня и хотя бы одна шахта, бур или оружейная.', 'rail')
  // Avoid constructing and quoting every possible route on large networks.
  const perPage = 8
  if (!which && pairs.length > perPage) {
    return (
      head('Выберите плавильню') +
      s.buildings
        .filter((b) => b.kind === 'smelter')
        .map((b) => link('network:' + b.id + '-0', 'Плавильня №' + b.id + ' · уровень ' + b.level, 'factory'))
        .join('')
    )
  }
  const pages = Math.ceil(pairs.length / perPage)
  const current = Math.max(0, Math.min(slot, pages - 1))
  const picker =
    pages > 1
      ? row(
          current > 0 ? nav('network:' + which + '-' + (current - 1), 'Назад', 'left') : '',
          current < pages - 1 ? nav('network:' + which + '-' + (current + 1), 'Ещё пути', 'right') : '',
        )
      : ''
  return (
    (pages > 1 ? sub('Маршруты · страница ' + (current + 1) + ' из ' + pages) : '') +
    pairs
      .slice(current * perPage, (current + 1) * perPage)
      .map(([a, z]) => {
        const m = { type: 'rail' as const, from: a.id, to: z.id }
        const q = quote(s, m),
          linked = q.reason === 'Уже соединены.'
        return card(
          '<div class="rail-links">' +
            picture(a.kind) +
            icon('right') +
            picture(z.kind) +
            '<span>' +
            building[a.kind].name +
            ' №' +
            a.id +
            '<br/>' +
            building[z.kind].name +
            ' №' +
            z.id +
            '</span></div>' +
            (linked
              ? ready('Путь проложен')
              : sub(q.description.split(' · ').pop() || '') + act(s, m, { glyph: 'rail', cls: 'main' })),
          'route-card',
        )
      })
      .join('') +
    picker
  )
}
export function network(s: State, p: Plan, filter = '') {
  const [source, slot] = filter.split('-').map(Number)
  const picked = source ? s.buildings.find((b) => b.id === source) : null
  return industry(
    s,
    'network',
    head('Железная дорога', tag(s.rails.length + ' секц.')) +
      tip(
        'Рельсы соединяют края зданий. Автопрокладка использует свободные клетки. Каждый уровень поставщика обслуживает одну партию в неделю.',
        'rail',
      ) +
      (p.shipments.length
        ? '<div class="rows">' +
          p.shipments.map((x) => pair('№' + x.from + ' → №' + x.to, amount(x.good, x.amount))).join('') +
          '</div>'
        : '') +
      (picked
        ? link('facility:' + source, building[picked.kind].name + ' №' + source, 'factory') +
          pairings(s, source, slot)
        : pairings(s)) +
      nav('place:track', 'Уложить или снять одну секцию', 'hammer') +
      link('build', 'Добавить здание'),
  )
}
function description(s: State, k: Kind) {
  const { smelter, rifles, cannon } = recipes(s)
  switch (k) {
    case 'arsenal':
      return (
        'На партию из ' +
        rifles.output.rifles +
        ' руж. требуется ' +
        rifles.input.steel +
        ' стали, на пушку — ' +
        cannon.input.steel +
        '. Сталь поступает по рельсам.'
      )
    case 'smelter':
      return (
        'На ' +
        smelter.output.steel +
        ' стали требуется ' +
        smelter.input.ore +
        ' руды и ' +
        smelter.input.coal +
        ' угля. Нужны пути от шахты и бура.'
      )
    case 'farm':
      return (
        'На каждом уровне с весны до зимы за неделю созревает ' +
        [0, 1, 2, 3].map((q) => cropYield(s, q)).join(' / ') +
        ' зерна.'
      )
    case 'ore':
    case 'coal':
      return (
        'Добыча за неделю на каждом уровне · ' +
        extraction(s, k) +
        (k === 'ore' ? ' руды.' : ' угля.') +
        ' Соедините рельсами с плавильней.'
      )
    default:
      return building[k].desc
  }
}
export function facilityPage(s: State, p: Plan, id: number) {
  const b = s.buildings.find((x) => x.id === id)
  if (!b) return production(s, p)
  const l = p.lines.find((x) => x.id === id)!
  const item = building[b.kind]
  const siblings = s.buildings.filter((other) => other.kind === b.kind)
  const priority = ['smelter', 'arsenal'].includes(b.kind) && siblings.length > 1
  const related = (
    {
      coal: ['smelter'],
      ore: ['smelter'],
      smelter: ['coal', 'ore', 'arsenal'],
      arsenal: ['smelter'],
    } as Partial<Record<Kind, Kind[]>>
  )[b.kind]
  return drawer(
    'production',
    '<div class="building-head">' +
      picture(b.kind) +
      '<div>' +
      kicker('Уровень ' + b.level + ' из 3') +
      head(item.name + ' №' + b.id) +
      floorInfo(b, p) +
      '</div></div>' +
      text(description(s, b.kind)) +
      (priority
        ? card(
            head('Порядок снабжения', tag(siblings.indexOf(b) + 1 + ' из ' + siblings.length)) +
              (siblings[0] === b
                ? ready('Получает сырьё первым')
                : act(s, { type: 'priority', id }, { glyph: 'up', details: true })),
          )
        : '') +
      card(
        pair('Содержание', amount('gold', b.paused ? 0 : item.upkeep * b.level)) +
          (l.loads && Object.keys(l.input).length ? pair('Сырьё', deltaList(l.input, true)) : '') +
          (Object.keys(l.out).length ? pair('За неделю', deltaList(l.out)) : '') +
          (b.kind === 'arsenal'
            ? pair('Заказ', b.cannon ? 'Пушки' : 'Ружья') +
              act(s, { type: 'recipe', id }, { glyph: 'factory' })
            : ''),
      ) +
      row(
        nav('show:' + id, 'На карте', 'pin'),
        act(s, { type: 'toggle', id }, { glyph: b.paused ? 'play' : 'pause' }),
      ) +
      (related
        ? head('Пути снабжения') +
          pairings(s, id) +
          related
            .filter((k) => !s.buildings.some((b) => b.kind === k))
            .map((k) => link('place:' + k, 'Построить · ' + building[k].name, 'plus'))
            .join('')
        : '') +
      head('Управление') +
      gap(
        b.level < 3
          ? act(s, { type: 'upgrade', id }, { glyph: 'up', details: true })
          : ready('Наивысший уровень'),
        act(s, { type: 'demolish', id }, { ask: true, glyph: 'trash', cls: 'danger' }),
      ),
    { heading: 'Управление зданием', top: statusBar(s), back: 'production' },
  )
}

export function works(s: State, focus?: BlockId) {
  if (!focus) {
    return industry(
      s,
      'works',
      head('Восстановление города', tag(lotsToRestore.filter((x) => projectAt(s, x)).length + ' / 3')) +
        tip(
          'На каждом пустыре можно восстановить одно здание. Вы получите поддержку одних сословий и рискуете потерять доверие других. Эти решения сохраняются до конца правления.',
          'town',
        ) +
        lotsToRestore
          .map((id) => {
            const project = projectAt(s, id),
              before = derelict[id]
            const options = projects.filter((p) => restoration[p].site === id)
            return button(
              'works:' + id,
              picture(project || before.art) +
                '<span><strong>' +
                (project ? restoration[project].name : before.name) +
                '</strong>' +
                (project
                  ? ready('Построено') + sub(restoration[project].benefit)
                  : '<small>' + options.map((p) => restoration[p].name).join(' или ') + '</small>') +
                '</span>' +
                icon('next'),
              'pick-row',
            )
          })
          .join('') +
        link('district', 'Открыть карту города', 'compass'),
    )
  }
  const place = derelict[focus],
    project = projectAt(s, focus)
  const content =
    '<div class="building-head">' +
    picture(project || place.art) +
    '<div>' +
    kicker('Городские проекты') +
    head(project ? restoration[project].name : place.name) +
    (project ? ready('Восстановлено') : sub('Один из двух проектов')) +
    '</div></div>' +
    text(project ? restoration[project].after : place.memo, 'prose') +
    row(
      nav('zoomSite:' + focus, 'На карте', 'pin'),
      focus === 'ruins' && !s.finds.includes('ruins') ? nav('lead:ruins', 'Осмотреть', 'search') : '',
    ) +
    (project
      ? tip(restoration[project].benefit, 'done')
      : projects
          .filter((k) => restoration[k].site === focus)
          .map((k) => {
            const option = restoration[k]
            return card(
              '<div class="building-head before-after">' +
                picture(k) +
                '<div>' +
                head(option.name) +
                text(option.benefit) +
                '</div></div>' +
                effectText(option.effect) +
                act(
                  s,
                  { type: 'restore', project: k },
                  { glyph: 'hammer', label: 'Восстановить', cls: 'main', ask: true },
                ),
            )
          })
          .join(''))
  return drawer('works', content, { back: 'works', top: statusBar(s), heading: 'Судьба квартала' })
}
