import { building, place, resource, seasonNames } from '../content/catalog'
import { dangers } from '../sim/campaign'
import { maxSeals, season, sign, spending } from '../sim/core'
import { goods, type Good, type Kind, type Plan, type State } from '../sim/model'
import { quote } from '../sim/actions'
import { outdoor, railPath } from '../sim/world'
import type { Tool } from '../view/paint'
import { button, esc, ib, icon, panels, portrait, seasonIcons, stamp } from './shared'
import { act, costOf, drawer, kicker } from './components'

export type Hint = { title: string; body: string; page: string; ic: string; label: string }
export function guidance(s: State, p: Plan): Hint {
  const step = (title: string, body: string, page: string, ic = 'right', label = 'Первые шаги') => ({
    title,
    body,
    page,
    ic,
    label,
  })
  if (s.event)
    return step(
      'Ответить на прошение',
      'Решение ждёт королевской печати.',
      'event',
      'scroll',
      'У дверей дворца',
    )
  if (s.mode === 'free')
    return step('Наследие короны', 'Свершения, доступные после победы.', 'legacy', 'crown', 'Свободная игра')
  if (!s.quests.lida)
    return step('Поговорите с Лидой', 'Нажмите на камеристку или на эту подсказку.', 'talk:lida', 'talk')
  if (s.quests.lida === 'active') {
    if (!s.finds.includes('books')) {
      if (s.hero.scene === 'capital')
        return step('Войдите во дворец', 'В архиве хранятся Книги долга.', 'site:palace', 'crown')
      if (s.hero.scene === 'hall')
        return step('Поднимитесь в архив', 'К лестнице на второй этаж.', 'site:upstairs', 'up')
      return step('Сверьте карточки', 'Осмотрите Книги долга.', 'lead:books', 'search')
    }
    return step('Вернитесь к Лиде', 'Её семья может дать показания.', 'talk:lida', 'talk')
  }
  const first = (kind: Kind) => s.buildings.find((b) => b.kind === kind)
  const forge = first('smelter')
  for (const kind of ['coal', 'ore', 'smelter', 'arsenal'] as const) {
    const b = first(kind)
    if (!b) {
      const title = {
        coal: 'Поставьте шахту',
        ore: 'Поставьте бур',
        smelter: 'Постройте плавильню',
        arsenal: 'Постройте оружейную',
      }[kind]
      if (!s.seals)
        return step(
          'Завершите неделю',
          'Печати для новых решений пополнятся.',
          'next',
          'time',
          'Время и печати',
        )
      if (spending(s, building[kind].cost))
        return step(
          'Пополните запасы',
          'Рынок поможет купить материалы или продать излишки.',
          'market',
          'market',
          'Промышленность',
        )
      return step(
        title,
        'Площадка уже выбрана. Можно указать другую.',
        'place:' + kind,
        'hammer',
        'Промышленность',
      )
    }
    if (b.paused)
      return step(
        'Возобновите работу',
        building[kind].name + ' стоит без дела.',
        'facility:' + b.id,
        'factory',
      )
    if (forge && kind !== 'smelter' && !railPath(s, b, forge).length)
      return step(
        'Проложите рельсы',
        building[kind].name + ' и плавильня должны быть связаны.',
        'facility:' + b.id,
        'rail',
        'Промышленность',
      )
  }
  if (!s.progress.steel && p.shipments.length)
    return step('Первая отливка', 'Завершите неделю и получите сталь.', 'next', 'clock')
  if (!s.laws.length)
    return step('Созовите совет', 'Для закона нужны голоса двух сословий.', 'council', 'council', 'Политика')
  if (!s.techs.length)
    return step('Откройте школу', 'Выберите первую технологию.', 'tech', 'book', 'Развитие')
  return step(
    'Сверьтесь с целями',
    'В журнале собраны все условия победы.',
    'journal',
    'journal',
    'Ваше правление',
  )
}
const dock = [
  ['build', 'Стройка', 'hammer'],
  ['production', 'Заводы', 'factory'],
  ['council', 'Совет', 'council'],
  ['people', 'Двор', 'people'],
  ['army', 'Войско', 'shield'],
  ['world', 'Державы', 'map'],
  ['cult', 'Братство', 'fire'],
  ['journal', 'Журнал', 'journal'],
]
const shortAmount = (value: number) => (value < 1000 ? String(value) : Math.floor(value / 1000) + 'к')
const seals = (s: State) =>
  Math.max(s.seals, maxSeals(s)) > 4
    ? '<span class="seals numbered"><i class="solid"></i>' + s.seals + '/' + maxSeals(s) + '</span>'
    : '<span class="seals" aria-label="Печатей осталось ' +
      s.seals +
      '">' +
      Array.from(
        { length: Math.max(s.seals, maxSeals(s)) },
        (_, i) => '<i class="' + (i < s.seals ? 'solid' : 'empty') + '"></i>',
      ).join('') +
      '</span>'
const monetary = (s: State, p: Plan, g: Good) =>
  button(
    'treasury',
    stamp(g) +
      '<span><b>' +
      shortAmount(s.stock[g]) +
      '</b><small class="' +
      (p.net[g] >= 0 ? 'green' : 'red') +
      '">' +
      sign(p.net[g]) +
      '</small></span>',
    'hud-good money-' + g,
    resource[g] + ' · ' + s.stock[g] + ' (' + sign(p.net[g]) + ' за неделю)',
  )
const dockButton = ([page, title, glyph]: string[]) =>
  button(
    page,
    icon(glyph) + '<span>' + title + '</span>',
    'dock-btn dock-' + page,
    panels[page]?.[0] || title,
  )
export const toolCommand = (t: Tool) =>
  t.kind === 'track'
    ? { type: 'track' as const, x: t.pos.x, y: t.pos.y }
    : { type: 'build' as const, kind: t.kind, x: t.pos.x, y: t.pos.y }
function toolbar(s: State, t: Tool) {
  const cmd = toolCommand(t),
    q = quote(s, cmd)
  return (
    '<div class="construction-bar hud-box"><div class="tool-title">' +
    ib('cancel', 'close', 'Отмена') +
    '<div><h3>' +
    (t.kind === 'track' ? 'Рельсы' : building[t.kind].name) +
    '</h3>' +
    '<small class="' +
    (q.ok ? 'soft' : 'red') +
    '">' +
    esc(q.reason || 'Выберите место на карте') +
    '</small></div></div><div class="tool-actions">' +
    (t.kind === 'track' ? '' : ib('suggest', 'locate', 'Подобрать участок')) +
    act(s, cmd, {
      label: t.kind === 'track' ? q.title : 'Построить',
      glyph: 'check',
      reason: false,
      cls: 'main',
    }) +
    '</div></div>'
  )
}
function tips(s: State, p: Plan, folded: boolean) {
  const hint = guidance(s, p),
    warning = dangers(s, p)
  const shown = s.guide || s.event
  if (!shown && !warning.length) return ''
  if (folded)
    return (
      '<div class="mission folded">' + ib('hint', 'scroll', 'Развернуть подсказку', 'orb flicker') + '</div>'
    )
  return (
    '<div class="mission">' +
    (shown
      ? '<div class="hint hud-box">' +
        button(
          hint.page,
          '<span class="gem">' +
            icon(hint.ic) +
            '</span><span class="hint-copy">' +
            kicker(hint.label) +
            '<strong>' +
            hint.title +
            '</strong><small>' +
            hint.body +
            '</small></span>',
          'hint-body',
        ) +
        ib('hint', 'fold', 'Свернуть подсказку') +
        '</div>'
      : '') +
    (warning.length
      ? button(
          'kingdom',
          icon('warn') + esc(warning[0]) + (warning.length > 1 ? ' +' + (warning.length - 1) : ''),
          'alarm',
        )
      : '') +
    '</div>'
  )
}
export function hud(s: State, p: Plan, tool: Tool | null, folded: boolean) {
  const q = season(s)
  const scene = s.hero.scene
  const year = 1 + Math.floor(s.week / 16),
    week = (s.week % 4) + 1
  const seasonLabel = seasonNames[q] + ', ' + week + ' неделя, год ' + year
  const atHome = scene === 'capital'
  const where = atHome ? 'Калиостро' : place[scene]
  return (
    '<div class="hud ' +
    (outdoor(scene) ? 'quarter-' + q : 'interior') +
    (tool ? ' is-building' : '') +
    '">' +
    '<div class="hud-top">' +
    button(
      'kingdom',
      portrait(s.hero.sex === 'king' ? 0 : 1) +
        '<span class="royal-stats"><b>' +
        esc(s.hero.name) +
        '</b><span>' +
        icon('crown') +
        s.authority +
        '<i class="short-rule"></i>' +
        seals(s) +
        '</span></span>',
      'royal-hud hud-box',
      'Королевство · авторитет ' + s.authority + ' · печатей ' + s.seals,
    ) +
    '<div class="hud-wealth hud-box' +
    (Object.values(s.stock).some((n) => n >= 1000) ? ' compact' : '') +
    '">' +
    (['gold', 'food', 'wood', 'steel', 'coal', 'ore', 'rifles', 'cannons'] as Good[])
      .map((g) => monetary(s, p, g))
      .join('') +
    ib('treasury', 'expand', 'Все ресурсы') +
    '</div>' +
    '<div class="hud-time">' +
    button(
      'calendar',
      '<span class="season-symbol s' +
        q +
        '">' +
        icon(seasonIcons[q]) +
        '</span><span><b>' +
        seasonNames[q] +
        ' · ' +
        year +
        '</b><small>Неделя ' +
        week +
        ' из 4</small></span>',
      'calendar hud-box',
      seasonLabel,
    ) +
    ib('pause', 'menu', 'Меню', 'orb') +
    '</div></div>' +
    (!tool ? tips(s, p, folded) : '') +
    '<div class="map-tools">' +
    ib('zoomIn', 'plus', 'Приблизить', 'orb zoom') +
    ib('zoomOut', 'minus', 'Отдалить', 'orb zoom') +
    ib('center', 'locate', 'К правителю', 'orb') +
    (atHome
      ? ''
      : ib(
          'return',
          outdoor(scene) ? 'home' : 'exit',
          scene === 'archive' ? 'На первый этаж' : 'Вернуться',
          'orb',
        )) +
    '</div>' +
    '<div class="location">' +
    button(
      'district',
      icon(atHome ? 'compass' : outdoor(scene) ? 'flag' : 'layers') +
        '<span>' +
        where +
        '</span>' +
        icon('expand'),
      'hud-box map-chip',
      'Карта владений · ' + where,
    ) +
    '</div>' +
    (tool
      ? toolbar(s, tool)
      : '<nav class="dock hud-box" aria-label="Управление королевством">' +
        dock.map(dockButton).join('') +
        dockButton(['more', 'Ещё', 'more']) +
        '</nav>' +
        button(
          s.event ? 'event' : 'next',
          '<span>' +
            (s.event
              ? icon('scroll') + 'Прошение'
              : '<span>Далее</span><b>Завершить неделю</b>' + icon('right')) +
            '</span>',
          'noble primary advance',
          s.event ? 'Ответить на прошение' : 'Завершить неделю',
        )) +
    '</div>'
  )
}
export function moreMenu(s: State) {
  const list = [
    'kingdom',
    'district',
    'treasury',
    'market',
    'build',
    'production',
    'tech',
    'council',
    'edict',
    'people',
    'army',
    'world',
    'cult',
    'journal',
    'help',
    'settings',
  ]
  return drawer(
    'more',
    '<div class="more-grid">' +
      list
        .map((page) => {
          const [title, glyph] = panels[page]
          return button(page, icon(glyph) + '<span>' + title + '</span>')
        })
        .join('') +
      '</div>',
    {
      heading: 'Королевство',
      glyph: 'crown',
      top:
        '<div class="funds">' + costOf(s, Object.fromEntries(goods.map((k) => [k, s.stock[k]]))) + '</div>',
    },
  )
}
