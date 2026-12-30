import { quote } from '../sim/actions'
import { goodsText, maxSeals } from '../sim/core'
import { goods, type Cargo, type Cost, type Effect, type Good, type Move, type State } from '../sim/model'
import { resource } from '../content/catalog'
import { balance, button, costText, esc, ib, icon, panels, stamp } from './shared'

export const nav = (page: string, label: string, ic = '', tone = '') =>
  button(page, (ic ? icon(ic) : '') + label, 'btn ' + tone)
export const head = (title: string, extra = '') =>
  '<div class="section-head"><h3>' + title + '</h3>' + extra + '</div>'
export const text = (s: string, cls = '') => '<p class="' + cls + '">' + s + '</p>'
export const sub = (s: string, cls = '') => '<p class="soft tiny ' + cls + '">' + s + '</p>'
export const card = (content: string, cls = '') =>
  '<section class="card ' + cls + '">' + content + '</section>'
export const gap = (...items: string[]) => '<div class="stack">' + items.filter(Boolean).join('') + '</div>'
export const row = (...items: string[]) => '<div class="row">' + items.filter(Boolean).join('') + '</div>'
export const pair = (label: string, value: string | number, cls = '') =>
  '<div class="pair ' + cls + '"><span>' + label + '</span><strong>' + value + '</strong></div>'
export const tip = (s: string, ic = 'info', cls = '') =>
  '<div class="tip ' + cls + '">' + icon(ic) + '<span>' + s + '</span></div>'
export const tag = (text: string, cls = '') => '<span class="chip ' + cls + '">' + text + '</span>'
export const ready = (label: string) => '<span class="ready">' + icon('done') + label + '</span>'
export const link = (target: string, label: string, ic = 'right', cls = '') =>
  button(target, '<span>' + label + '</span>' + icon(ic), 'link ' + cls)
export const kicker = (t: string) => '<span class="kicker">' + t + '</span>'
export const available = (s: State) => ({ ...s.stock, seals: s.seals })
export const costOf = (s: State, cost: Cost) => costText(cost, available(s))
export const effectText = (e: Effect) => '<span class="effects">' + esc(goodsText(e)) + '</span>'
export const statusBar = (s: State) =>
  '<div class="funds">' +
  (['gold', 'food', 'wood', 'steel', 'seals'] as const)
    .map(
      (g) =>
        '<span title="' +
        (g === 'seals' ? 'Печати' : resource[g]) +
        '">' +
        stamp(g) +
        (g === 'seals' ? s.seals + ' / ' + maxSeals(s) : s.stock[g]) +
        '</span>',
    )
    .join('') +
  '</div>'
export const deltaList = (items: Cargo, negative = false) =>
  '<div class="effects">' +
  goods
    .filter((g) => items[g])
    .map(
      (g) =>
        '<span title="' +
        resource[g] +
        '">' +
        stamp(g) +
        balance(items[g]! * (negative ? -1 : 1)) +
        '</span>',
    )
    .join('') +
  '</div>'
export const amount = (g: Good, n: number) => '<span class="amount">' + stamp(g) + n + '</span>'
export const actionId = (m: Move, ask = false) => (ask ? 'ask|' : 'act|') + JSON.stringify(m)
export type Options = {
  label?: string
  glyph?: string
  cls?: string
  ask?: boolean
  reason?: boolean
  cost?: boolean
  details?: string | boolean
}
export function act(s: State, m: Move, opt: Options = {}) {
  const q = quote(s, m)
  const info = opt.details === true ? q.description : opt.details
  const inner =
    '<span class="choice-title">' +
    (opt.glyph ? icon(opt.glyph) : '') +
    esc(opt.label ?? q.title) +
    '</span>' +
    (opt.cost !== false ? costOf(s, q.cost) : '')
  const el = button(
    actionId(m, opt.ask),
    inner + (info ? '<span class="choice-note">' + info + '</span>' : ''),
    'btn action ' + (opt.cls || '') + (info ? ' has-desc' : ''),
    '',
    !q.ok,
    'data-move="' + m.type + '" ' + (!q.ok ? 'title="' + esc(q.reason) + '"' : ''),
  )
  return !q.ok && opt.reason !== false
    ? '<div class="blocked">' + el + '<span>' + esc(q.reason) + '</span></div>'
    : el
}
export const tab = (current: string, items: [string, string][]) =>
  '<nav class="tabs" aria-label="Разделы">' +
  items
    .map(([page, title]) =>
      button(
        page,
        title,
        page === current ? 'selected' : '',
        '',
        false,
        page === current ? 'aria-current="page"' : '',
      ),
    )
    .join('') +
  '</nav>'
export function drawer(
  page: string,
  content: string,
  opt: { heading?: string; glyph?: string; tabs?: string; top?: string; back?: string; wide?: boolean } = {},
) {
  const [name, ic] = panels[page.split(':')[0]] || ['Калиостро', 'crown']
  const title = esc(opt.heading || name)
  return (
    '<div class="shade" data-do="dismiss"></div><aside class="drawer ' +
    (opt.wide ? 'wide' : '') +
    '" aria-modal="true" role="dialog" aria-label="' +
    title +
    '">' +
    '<header class="drawer-head">' +
    (opt.back ? ib(opt.back, 'left', 'Назад') : icon(opt.glyph || ic)) +
    '<h2>' +
    title +
    '</h2>' +
    ib('dismiss', 'close', 'Закрыть') +
    '</header>' +
    (opt.tabs || '') +
    (opt.top || '') +
    '<div class="scroller" tabindex="-1"><div class="stack pad">' +
    content +
    '</div></div></aside>'
  )
}
export function popup(content: string, label: string, className = '', closable = true, exit = 'dismiss') {
  return (
    '<div class="curtain" ' +
    (closable ? 'data-do="' + exit + '"' : '') +
    '></div><div class="modal-box ' +
    className +
    '" role="dialog" aria-modal="true" aria-label="' +
    esc(label) +
    '">' +
    (closable ? ib(exit, 'close', 'Закрыть', 'orb x-top') : '') +
    '<div class="scroller">' +
    content +
    '</div></div>'
  )
}
export const centerTitle = (title: string, above = '') =>
  '<div class="center-head">' + (above ? kicker(above) : '') + '<h2>' + title + '</h2></div>'
export const intro = (title: string, desc: string, meta = '') =>
  '<div class="intro">' + (meta ? kicker(meta) : '') + '<h3>' + title + '</h3>' + text(desc) + '</div>'
