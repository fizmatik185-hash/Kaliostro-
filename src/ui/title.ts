import { difficulty } from '../content/catalog'
import type { Difficulty, Sex } from '../sim/model'
import { preferences } from '../settings'
import { button, crest, esc, ib, icon, line, portrait } from './shared'

export type Creation = { sex: Sex; name: string; difficulty: Difficulty; guide: boolean }
export const initialChoice = (): Creation => ({ name: '', sex: 'king', difficulty: 'normal', guide: true })
const menuButton = (action: string, text: string, glyph: string, primary = false) =>
  button(action, '<span>' + icon(glyph) + text + '</span>', 'noble ' + (primary ? 'primary' : ''))
export function titleScreen(canResume: boolean) {
  const motes = Array.from(
    { length: 17 },
    (_, i) =>
      '<b style="--i:' +
      i +
      ';left:' +
      (((i * 31) % 88) + 5) +
      '%;bottom:' +
      i * 3 +
      '%;animation-delay:-' +
      ((i * 131) % 283) / 10 +
      's"></b>',
  ).join('')
  return (
    '<div class="title-screen"><div class="art-title"></div><div class="motes">' +
    motes +
    '</div><div class="title-actions">' +
    ib('mute', prefsIcon(), prefsText(), 'orb') +
    (document.fullscreenEnabled ? ib('full', 'full', 'Во весь экран', 'orb') : '') +
    '</div>' +
    '<div class="title-main"><div class="identity">' +
    crest('main-crest') +
    '<h1>Калиостро</h1>' +
    line() +
    '</div>' +
    '<div class="main-menu">' +
    (canResume ? menuButton('resume', 'Продолжить', 'play', true) : '') +
    menuButton('new', 'Новая игра', canResume ? 'feather' : 'crown', !canResume) +
    menuButton('saves', 'Загрузить игру', 'book') +
    menuButton('settings', 'Настройки', 'settings') +
    '</div></div>' +
    '<footer class="title-foot">' +
    button('help', icon('help') + 'Как играть', 'quiet') +
    '<span>v' +
    __GAME_VERSION__ +
    '</span></footer></div>'
  )
}
export const prefsIcon = () => (preferences.sound ? 'sound' : 'mute')
export const prefsText = () => (preferences.sound ? 'Выключить звук' : 'Включить звук')
export function createScreen(c: Creation) {
  return (
    '<div class="title-screen choosing"><div class="art-title"></div><div class="choice-sheet"><div class="create-inner">' +
    '<div class="create-head">' +
    ib('title', 'left', 'В главное меню', 'orb') +
    '<div><h2>Новая игра</h2><span>Наследие престола</span></div><i></i></div>' +
    '<p class="preamble">Вам достались остывшие домны, пустые казармы и долги перед Братством Золы. Судьбу Калиостро решать вам.</p>' +
    '<div class="select-royal">' +
    (['king', 'queen'] as const)
      .map((sex, i) =>
        button(
          'sex:' + sex,
          portrait(i) + '<span>' + (i ? 'Королева' : 'Король') + '</span>',
          'royal' + (c.sex === sex ? ' selected' : ''),
          '',
          false,
          'aria-pressed="' + (c.sex === sex) + '"',
        ),
      )
      .join('') +
    '</div>' +
    '<label class="name-box"><span>Имя</span><input type="text" id="ruler-name" maxlength="22" autocomplete="off" spellcheck="false" value="' +
    esc(c.name) +
    '" placeholder="' +
    (c.sex === 'king' ? 'Леон' : 'Элиана') +
    '"/>' +
    icon('feather') +
    '</label>' +
    '<div class="choose-difficulty">' +
    (Object.entries(difficulty) as [Difficulty, { name: string }][])
      .map(([id, d]) =>
        button(
          'difficulty:' + id,
          d.name,
          c.difficulty === id ? 'selected' : '',
          '',
          false,
          'aria-pressed="' + (c.difficulty === id) + '"',
        ),
      )
      .join('') +
    '</div>' +
    '<div class="tiny soft">' +
    difficulty[c.difficulty].desc +
    '</div>' +
    '<label class="toggle-label"><input type="checkbox" id="guide-choice" ' +
    (c.guide ? 'checked' : '') +
    '/>' +
    icon('check') +
    'Обучение</label>' +
    menuButton('start', 'Принять корону', 'crown', true) +
    '</div></div></div>'
  )
}
