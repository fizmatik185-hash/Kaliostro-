import { difficulty, faction, law, technology } from '../content/catalog'
import { built } from '../content/works'
import { cellsOfAsh, leads } from '../content/stories'
import { dangers } from '../sim/campaign'
import { allies, dateOf, lands, maxSeals, season, sign } from '../sim/core'
import { factions, laws, techs, type Plan, type State } from '../sim/model'
import { edicts, pledgeInfo, trials, votes } from '../sim/politics'
import { strength } from '../sim/war'
import {
  act,
  card,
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
import { art, balance, button, esc, icon, meter, portrait, stamp } from './shared'

export function promise(s: State) {
  if (!s.promise) return ''
  const house = s.promise.house
  const info = pledgeInfo(s, house)
  return card(
    kicker('Слово короны') +
      head(faction[house], tag('Осталось ' + (s.promise.due - s.week) + ' нед.')) +
      text(info.desc) +
      (info.done
        ? ready('Условия выполнены. Сохраните их до проверки.')
        : sub(
            'При нарушении слова вы теряете 9 авторитета и 22 поддержки. Влияние Братства вырастет на 4.',
            'red',
          )),
    'highlight',
  )
}
export function kingdom(s: State, p: Plan) {
  const warnings = dangers(s, p)
  const { defence } = strength(s)
  const list = [
    ['treasury', 'Казна', 'coins'],
    ['people', 'Окружение', 'people'],
    ['army', 'Гарнизон', 'shield'],
    ['world', 'Державы', 'map'],
    ['council', 'Совет', 'council'],
    ['tech', 'Открытия', 'book'],
    ['cult', 'Братство Золы', 'fire'],
    ['journal', 'Цели правления', 'journal'],
  ]
  return drawer(
    'kingdom',
    '<div class="profile">' +
      portrait(s.hero.sex === 'king' ? 0 : 1) +
      '<div>' +
      kicker(s.hero.sex === 'queen' ? 'Королева' : 'Король') +
      '<h2>' +
      esc(s.hero.name) +
      '</h2>' +
      sub(difficulty[s.difficulty].name + ' · ' + dateOf(s.week)) +
      '</div></div>' +
      (warnings.length ? tip(warnings.join(' · '), 'warn', 'warning') : '') +
      card(
        pair(stamp('crown') + ' Авторитет', s.authority + ' / 100 ' + balance(p.changes.authority || 0)) +
          meter(s.authority) +
          pair(
            stamp('cult') + ' Влияние Братства',
            s.trial ? 'Распущено' : s.cult + ' / 100 ' + balance(p.changes.cult || 0, true),
          ) +
          meter(s.cult, 'ember') +
          pair(stamp('seals') + ' Печати', s.seals + ' / ' + maxSeals(s)) +
          sub('Крупные решения требуют печати. Каждую неделю запас обновляется.'),
      ) +
      '<div class="figures">' +
      [
        ['Земли', lands(s)],
        ['Оборона', defence],
        ['Союзы', allies(s).length],
      ]
        .map(([k, v]) => '<span><b>' + v + '</b>' + k + '</span>')
        .join('') +
      '</div>' +
      row(nav('edict', 'Издать указ', 'feather', 'main'), nav('taxes', 'Налоги', 'tax')) +
      promise(s) +
      link('works', 'Восстановление города', 'town') +
      '<div class="more-grid">' +
      list.map(([id, t, ic]) => button(id, icon(ic) + t)).join('') +
      '</div>' +
      act(s, { type: 'guide' }, { glyph: 'help' }),
  )
}
const government = (s: State, page: string, body: string) =>
  drawer('council', body, {
    tabs: tab(page, [
      ['council', 'Сословия'],
      ['laws', 'Законы'],
      ['edict', 'Указы'],
      ['tech', 'Открытия'],
    ]),
    top: statusBar(s),
  })
export function council(s: State, p: Plan) {
  return government(
    s,
    'council',
    art(3) +
      tip(
        'Для закона нужны два голоса из трёх. Ниже 25 поддержки падает авторитет. Три недели с поддержкой 10 или ниже приведут к свержению.',
        'scales',
      ) +
      promise(s) +
      nav('laws', 'К голосованию', 'law', 'main') +
      factions
        .map((h) => {
          const score = s.factions[h],
            deal = pledgeInfo(s, h),
            low = score < 25
          return card(
            head(
              faction[h],
              '<b class="' +
                (low ? 'red' : 'gold') +
                '">' +
                score +
                ' / 100 ' +
                balance(p.changes[h] || 0) +
                '</b>',
            ) +
              meter(score, low ? 'ember' : 'honey') +
              act(s, { type: 'lobby', faction: h }, { label: 'Переговоры · +10', glyph: 'talk' }) +
              (s.promise
                ? ''
                : sub('За обещание на четыре недели сразу получите 12 поддержки. ' + deal.desc) +
                  act(s, { type: 'pledge', faction: h }, { glyph: 'feather', ask: true })),
          )
        })
        .join('') +
      link('people', 'Голоса при дворе'),
  )
}
export function legislature(s: State) {
  return government(
    s,
    'laws',
    head('Королевские законы', tag(s.laws.length + ' из ' + laws.length)) +
      tip(
        'Один закон в неделю. Каждое сословие голосует «за», если ваша поддержка достигает указанного порога. Принятие даёт +4 авторитета.',
        'law',
      ) +
      laws
        .map((id) => {
          const a = law[id],
            passed = s.laws.includes(id)
          return card(
            head(a.name, passed ? ready('Принят') : '') +
              text(a.desc) +
              sub(a.effect, 'gold') +
              (passed
                ? ''
                : '<div class="votes">' +
                  votes(s, id)
                    .map(
                      (v) =>
                        '<div class="' +
                        (v.yes ? 'green' : 'red') +
                        '"><span>' +
                        icon(v.yes ? 'check' : 'close') +
                        faction[v.key] +
                        '</span><b>' +
                        v.support +
                        ' / ' +
                        v.threshold +
                        '</b></div>',
                    )
                    .join('') +
                  '</div>' +
                  act(s, { type: 'council', law: id }, { cls: 'main', glyph: 'law' })),
          )
        })
        .join('') +
      nav('council', 'Заручиться поддержкой', 'people'),
  )
}
export function edictCard(s: State, id: string) {
  const e = edicts(s)[id]
  return card(
    head(e.name) +
      text(e.desc) +
      effectText(e.effect) +
      act(
        s,
        { type: 'edict', id },
        {
          label: id === 'levy' ? 'Набрать пехоту' : id === 'fortify' ? 'Усилить караул' : 'Подписать указ',
          glyph: 'feather',
        },
      ),
  )
}
export function orders(s: State) {
  return government(
    s,
    'edict',
    tip(
      'Указ действует сразу и не требует голосования. Большинство указов можно подписать раз в неделю.',
      'feather',
    ) +
      ['relief', 'banquet', 'gather', 'seize', 'watch', 'public', 'levy', 'fortify']
        .map((id) => edictCard(s, id))
        .join(''),
  )
}
export function school(s: State) {
  return government(
    s,
    'tech',
    head('Королевские школы', tag(s.techs.length + ' из ' + techs.length)) +
      tip(
        'Одно открытие в неделю. Новая школа даёт 3 поддержки цехов. ' +
          (built(s, 'school')
            ? 'Академия оплачивает содержание школ.'
            : 'Содержание каждой школы · ' + (s.difficulty === 'hard' ? 2 : 1) + ' мон. в неделю.'),
        'book',
      ) +
      techs
        .map((k) => {
          const t = technology[k],
            known = s.techs.includes(k)
          return card(
            (t.after ? kicker('После «' + technology[t.after].name + '»') : '') +
              head(t.name, known ? ready('Изучено') : '') +
              text(t.desc) +
              (known ? '' : act(s, { type: 'tech', tech: k }, { glyph: 'book', cls: 'main' })),
          )
        })
        .join(''),
  )
}

function cultHeader(s: State, p: Plan) {
  return card(
    head(
      stamp('cult') + ' Влияние',
      tag(s.cult + ' / 100 (' + sign(p.changes.cult || 0) + ')', s.cult >= 75 ? 'red' : ''),
    ) +
      meter(s.cult, 'ember') +
      row(tag('Улики · ' + s.clues), tag('Ячейки · ' + s.cells.length + ' / 3')),
    'cult-summary',
  )
}
export function cult(s: State, p: Plan, page: string) {
  const next = season(s) === 3 ? 'Зимой нехватка угля также привлекает людей к Братству.' : ''
  let body = ''
  if (s.trial) {
    const result = trials[s.trial]
    body =
      art(3) +
      ready('Братство распущено') +
      head(result.title) +
      text(result.epilogue) +
      link('journal', 'Цели правления')
  } else if (page === 'cult') {
    body =
      cultHeader(s, p) +
      art(0) +
      tip(
        'Осмотрите три места, затем закройте ячейки за улики. При 100 влияния Братство возьмёт власть. ' +
          next,
        'fire',
      ) +
      cellsOfAsh
        .map((a) => {
          const done = s.cells.includes(a.id)
          return card(
            head(a.name, done ? ready('Закрыта') : '') +
              text(a.story) +
              (done
                ? ''
                : s.finds.includes(a.id)
                  ? sub('Нужна 1 улика. ' + (a.effect.authority ? 'Разоблачение укрепит авторитет.' : '')) +
                    effectText(a.effect) +
                    act(s, { type: 'cell', id: a.id }, { glyph: 'hidden', cls: 'main' })
                  : nav('lead:' + a.id, leads[a.id].name, 'pin', 'main')),
          )
        })
        .join('') +
      row(nav('evidence', 'К уликам', 'search'), nav('trial', 'Начать суд', 'scales'))
  } else if (page === 'evidence') {
    body =
      cultHeader(s, p) +
      tip(
        'Собирайте улики на местах и в разговорах. Королевский розыск можно повторять каждую неделю.',
        'search',
      ) +
      gap(
        ...Object.entries(leads).map(([id, f]) =>
          s.finds.includes(id)
            ? pair(esc(f.name), ready('Осмотрено'))
            : link('lead:' + id, esc(f.name), 'pin'),
        ),
      ) +
      head('Действия короны') +
      ['watch', 'public', 'relief'].map((id) => edictCard(s, id)).join('')
  } else {
    body =
      cultHeader(s, p) +
      tip(
        'Решите судьбу Братства после закрытия трёх ячеек. Приговор определит судьбу участников и концовку.',
        'scales',
      ) +
      (['mercy', 'justice', 'fire'] as const)
        .map((id) => {
          const t = trials[id]
          return card(
            head(t.title) +
              text(t.desc) +
              sub(
                'Не больше ' +
                  t.limit +
                  ' влияния. Улик для суда · ' +
                  t.clues +
                  '.' +
                  (id === 'mercy' ? ' Нужен закон «Гарантия веры».' : ''),
                'gold',
              ) +
              effectText(t.effect) +
              act(
                s,
                { type: 'trial', method: id },
                { label: 'Вынести приговор', glyph: 'law', ask: true, cls: 'main' },
              ),
          )
        })
        .join('')
  }
  return drawer('cult', body, {
    tabs: s.trial
      ? ''
      : tab(page, [
          ['cult', 'Ячейки'],
          ['evidence', 'Улики'],
          ['trial', 'Суд'],
        ]),
    top: statusBar(s),
  })
}
