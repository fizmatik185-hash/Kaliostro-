import { eventById } from '../content/events'
import { country, seasonText } from '../content/catalog'
import { quote } from '../sim/actions'
import { dateOf, lands, maxSeals, season } from '../sim/core'
import { goods, type Move, type Plan, type State } from '../sim/model'
import { matchup } from '../sim/war'
import {
  act,
  card,
  centerTitle,
  deltaList,
  effectText,
  head,
  kicker,
  link,
  nav,
  popup,
  row,
  sub,
  text,
  tip,
} from './components'
import { art, esc, icon, line, stamp } from './shared'
import { ledger } from './economy'

const frame = (label: string, body: string, cls = '', allow = true, exit = 'dismiss') =>
  popup(body, label, 'story-modal ' + cls, allow, exit)
export function forecast(s: State, p: Plan) {
  const pending = s.seals > 0 && s.guide && s.week < 4
  return frame(
    'Завершение недели',
    '<div class="pad stack">' +
      centerTitle('Завершить неделю?', dateOf(s.week)) +
      text(seasonText[season(s)], 'soft') +
      ledger(s, p) +
      (p.notes.length ? tip(p.notes.join(' '), 'warn', 'warning') : '') +
      (pending
        ? tip(
            'Осталось печатей · ' +
              s.seals +
              '. Они не переносятся. В начале новой недели вы получите ' +
              maxSeals(s) +
              '.',
            'time',
          )
        : '') +
      (s.week % 4 === 3
        ? tip('Далее · ' + dateOf(s.week + 1) + '. ' + seasonText[season({ week: s.week + 1 })], 'clock')
        : '') +
      (Object.values(p.changes).some(Boolean) ? effectText(p.changes) : '') +
      row(nav('dismiss', 'Назад', 'left'), act(s, { type: 'next' }, { glyph: 'right', cls: 'main' })) +
      '</div>',
  )
}
export function report(s: State, automatic = false) {
  const r = s.report
  if (!r) return ''
  const changed = goods.some((g) => r.net[g])
  const action = automatic && s.event ? 'event' : 'dismiss'
  return frame(
    'Итоги недели',
    '<div class="pad stack">' +
      centerTitle('Итоги недели', dateOf(r.week)) +
      (changed
        ? card(
            head('Изменение запасов') +
              deltaList(r.net) +
              (r.changes.length ? sub(r.changes.map(esc).join(' · ')) : ''),
          )
        : '') +
      r.message.map((m, i) => text(esc(m), 'report-message' + (i ? '' : ' first'))).join('') +
      (r.week % 4 === 3 ? tip(seasonText[season(s)], 'clock') : '') +
      nav(action, automatic && s.event ? 'Выслушать прошение' : 'Продолжить', 'right', 'main') +
      '</div>',
  )
}
export function event(s: State) {
  const e = s.event ? eventById(s.event.id) : null
  if (!e) return ''
  return frame(
    e.title,
    art(e.scene) +
      '<div class="pad stack">' +
      kicker('У дверей дворца · ' + dateOf(s.week)) +
      '<h2>' +
      e.title +
      '</h2>' +
      text(e.body, 'prose') +
      e.choices
        .map((a, i) =>
          act(
            s,
            { type: 'decision', option: i },
            {
              glyph: 'feather',
              cls: 'choice',
              details:
                effectText(a.effect) +
                (a.later ? sub('Последствия через ' + a.later.after + ' нед.', 'gold') : ''),
            },
          ),
        )
        .join('') +
      link('dismiss', 'Обдумать позже', 'time') +
      '</div>',
    'event',
  )
}
export function eventReply(title: string, response: string, effect: string, visual: number) {
  return frame(
    title,
    art(visual) +
      '<div class="pad stack">' +
      kicker('Королевское решение') +
      '<h2>' +
      esc(title) +
      '</h2>' +
      text(esc(response), 'prose') +
      (effect ? sub(esc(effect), 'gold') : '') +
      nav('dismiss', 'Продолжить', 'right', 'main') +
      '</div>',
    'event-result',
  )
}
export function confirmMove(s: State, m: Move) {
  const q = quote(s, m)
  const risk =
    m.type === 'battle' ||
    m.type === 'demolish' ||
    (m.type === 'diplomacy' && ['declare', 'rupture'].includes(m.action))
  let warning = ''
  if (m.type === 'battle') {
    const a = matchup(s, m.nation, m.tactic)
    warning = tip(
      country[m.nation].name +
        ' · шанс победы ' +
        a.chance +
        '%. В случае поражения вы потеряете людей, припасы и область.',
      'war',
      'warning',
    )
  }
  if (m.type === 'pledge')
    warning = tip(
      'Проверка через 4 недели. За выполнение получите 6 авторитета, 4 поддержки и 15 монет. За нарушение потеряете 9 авторитета и 22 поддержки. Братство получит +4 влияния.',
      'time',
    )
  if (m.type === 'trial') warning = tip('После этого решения суд завершится.', 'law')
  return frame(
    q.title,
    '<div class="pad stack">' +
      centerTitle(q.title) +
      text(q.description, 'prose') +
      warning +
      row(
        nav('close-modal', 'Назад', 'left'),
        act(s, m, { glyph: 'check', label: 'Подтвердить', cls: risk ? 'danger' : 'main' }),
      ) +
      '</div>',
    'small-modal',
    true,
    'close-modal',
  )
}
export function ending(s: State) {
  const won = s.mode === 'won'
  const title = won ? 'Королевство возрождено' : 'Корона потеряна'
  return frame(
    title,
    '<div class="ending-art ' +
      (won ? 'victory' : 'defeat') +
      '"></div><div class="pad stack">' +
      centerTitle(title, esc(s.hero.name) + ' · ' + dateOf(s.week)) +
      text(esc(s.outcome), 'prose') +
      '<div class="figures">' +
      [
        ['Земли', Math.max(0, lands(s))],
        ['Выплавлено стали', s.progress.steel],
        ['Победы', s.progress.victories],
      ]
        .map(([k, v]) => '<span><b>' + v + '</b>' + k + '</span>')
        .join('') +
      '</div>' +
      line() +
      (won
        ? act(s, { type: 'continue' }, { glyph: 'crown', cls: 'main' })
        : nav('saves', 'Загрузить сохранение', 'load', 'main')) +
      row(nav('new', 'Новая игра', 'new'), nav('title', 'В меню', 'exit')) +
      '</div>',
    'ending',
    false,
  )
}
export function notice(message: string, error = false) {
  const toast = document.createElement('div')
  toast.className = 'toast' + (error ? ' error' : '')
  toast.innerHTML = icon(error ? 'alert' : 'check') + '<span>' + esc(message) + '</span>'
  const box = document.querySelector('#notices')!
  if (!error) box.querySelectorAll('.toast:not(.error)').forEach((node) => node.remove())
  if (box.childElementCount >= 2) box.firstChild?.remove()
  box.appendChild(toast)
  setTimeout(() => toast.remove(), Math.min(5500, (error ? 3100 : 1400) + message.length * 30))
}
export const loading = () =>
  '<div class="loading-state">' + stamp('crown') + '<span>Открываем летопись…</span></div>'
