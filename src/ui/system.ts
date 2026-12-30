import { offlineStatus } from '../offline'
import { difficulty } from '../content/catalog'
import { dateOf } from '../sim/core'
import type { State } from '../sim/model'
import { readSlot, slots, type Slot } from '../sim/save'
import { preferences as prefs, type Preferences } from '../settings'
import { act, card, centerTitle, drawer, head, kicker, nav, popup, row, sub, text, tip } from './components'
import { button, crest, esc, ib, icon, line, portrait } from './shared'
import { prefsIcon, prefsText } from './title'

export function pause(s: State) {
  return popup(
    '<div class="pad stack pause-menu">' +
      crest('pause-star') +
      centerTitle('Игра на паузе', dateOf(s.week)) +
      nav('dismiss', 'Продолжить', 'play', 'main') +
      nav('saves', 'Сохранить и загрузить', 'save') +
      nav('settings', 'Настройки', 'settings') +
      nav('help', 'Как играть', 'help') +
      line() +
      nav('leave', 'В главное меню', 'exit') +
      '<div class="menu-utils">' +
      ib('mute', prefsIcon(), prefsText(), 'orb') +
      (document.fullscreenEnabled ? ib('full', 'full', 'Во весь экран', 'orb') : '') +
      '</div></div>',
    'Игра на паузе',
    'small-modal',
  )
}
const choice = (key: keyof Preferences, label: string) =>
  '<label class="toggle-label"><input type="checkbox" data-setting="' +
  key +
  '" ' +
  (prefs[key] ? 'checked' : '') +
  '/>' +
  icon('check') +
  label +
  '</label>'
const slider = (key: keyof Preferences, label: string) =>
  '<label class="slider"><span>' +
  label +
  '</span><input type="range" data-setting="' +
  key +
  '" value="' +
  prefs[key] +
  '" min="0" max="100"><output>' +
  prefs[key] +
  '%</output></label>'
export function settings(s?: State) {
  const offline = offlineStatus()
  const levels = { auto: 'Авто', high: 'Высокое', low: 'Экономное' }
  return drawer(
    'settings',
    head('Звук') +
      card(
        choice('sound', 'Включить звук') +
          slider('music', 'Музыка') +
          slider('ambience', 'Окружение') +
          slider('effects', 'Действия'),
      ) +
      head('Качество графики') +
      '<div class="choose-difficulty">' +
      Object.entries(levels)
        .map(([id, name]) =>
          button(
            'quality:' + id,
            name,
            id === prefs.quality ? 'selected' : '',
            '',
            false,
            'aria-pressed="' + (id === prefs.quality) + '"',
          ),
        )
        .join('') +
      '</div>' +
      sub(
        'Автоматический режим подбирает разрешение по размеру экрана и скорости отрисовки. Экономный уменьшает частоту кадров и число эффектов.',
      ) +
      card(
        choice('motion', 'Погодные эффекты и анимация') +
          choice('names', 'Подписи на карте') +
          choice('large', 'Увеличенный текст в меню') +
          choice('confirmWeek', 'Прогноз перед завершением недели'),
      ) +
      (s ? act(s, { type: 'guide' }, { glyph: 'help' }) : '') +
      (document.fullscreenEnabled
        ? nav('full', document.fullscreenElement ? 'Выйти из полноэкранного режима' : 'На весь экран', 'full')
        : '') +
      head('Игра без сети') +
      '<p class="tiny soft" id="offline-status" role="status" data-state="' +
      offline.status +
      '">' +
      offline.message +
      '</p>' +
      '<div id="offline-retry" ' +
      (offline.status === 'failed' ? '' : 'hidden') +
      '>' +
      nav('offline', 'Повторить загрузку', 'load') +
      '</div>' +
      sub('Калиостро · ' + __GAME_VERSION__ + ' · Настройки сохраняются на устройстве.'),
    { back: s ? 'pause' : 'dismiss' },
  )
}
export const slotLabel = (slot: Slot) =>
  slot === 'auto' ? 'Автосохранение' : slot === 'backup' ? 'Резервная копия' : 'Слот ' + slot
const timeFormat = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})
export function saves(s?: State, stale = false) {
  const list = slots
    .map((slot) => {
      const item = readSlot(slot),
        a = item?.state
      const manual = slot !== 'backup' && slot !== 'auto'
      const saveHere = s && manual
      return card(
        '<div class="save-heading">' +
          (a ? portrait(a.hero.sex === 'king' ? 0 : 1) : icon('save')) +
          '<div>' +
          kicker(slotLabel(slot)) +
          '<h3>' +
          (a ? esc(a.hero.name) + ' · ' + difficulty[a.difficulty].name : 'Пусто') +
          '</h3>' +
          (a && item
            ? sub(
                dateOf(a.week) +
                  ' · ' +
                  timeFormat.format(new Date(item.time)) +
                  (a.mode === 'lost' ? ' · Поражение' : a.mode === 'won' ? ' · Победа' : ''),
              )
            : '') +
          '</div></div>' +
          (a || saveHere
            ? row(
                saveHere ? nav('save:' + slot, 'Записать', 'save') : '',
                a ? nav('load:' + slot, 'Загрузить', 'load', 'main') : '',
              )
            : ''),
      )
    })
    .join('')
  return drawer(
    'saves',
    (s && stale
      ? tip(
          'Автосохранение изменено в другой вкладке. Экспортируйте эту партию или запишите её в свободный слот. Загрузите нужную версию, чтобы возобновить автосохранение.',
          'warn',
          'warning',
        )
      : '') +
      tip(
        'Партия хранится в этом браузере. Для переноса на другое устройство сохраните файл и откройте его через «Импорт».',
        'info',
      ) +
      row(
        s || readSlot('auto') ? nav('export', 'Экспорт', 'export') : '',
        nav('import', 'Импорт', 'import'),
      ) +
      list +
      sub('Резервная копия хранит состояние перед последней сменой недели, сменой партии или поражением.'),
    { back: s ? 'pause' : 'dismiss' },
  )
}
const helpSections = [
  [
    'Как начать',
    'Наследуйте корону и восстановите Калиостро. На площади вас ждёт камеристка Лида. Коснитесь её или откройте «Двор». В журнале есть шесть целей. Выполните их одновременно к концу недели, чтобы победить.',
  ],
  [
    'Управление',
    'Коснитесь свободного места, чтобы пойти туда. Нажмите на человека или здание, чтобы взаимодействовать. Сдвигайте карту пальцем или мышью, меняйте масштаб двумя пальцами или колесом. Прицел вернёт камеру к герою, компас откроет карту районов.',
  ],
  [
    'Клавиши',
    'Стрелки и WASD — движение, E — взаимодействие, C — к правителю. B — стройка, J — журнал, M — карта держав, пробел — завершение недели, Esc — назад или пауза. Клавиши работают и в русской раскладке.',
  ],
  [
    'Ход времени',
    'Ход занимает неделю, сезон длится четыре хода. Поездки, беседы и укладка рельсов не тратят печатей. Новые печати выдаются в начале недели. Нажмите на портрет, чтобы увидеть угрозы и доступные указы.',
  ],
  [
    'Дворец и расследование',
    'Знак «!» означает просьбу, «?» — дело в работе, ромб со звездой — интересное место. В тронном зале справа лестница в архив. В разделе «Братство» найдите три ячейки, соберите улики и доведите дело до суда.',
  ],
  [
    'Как запустить домну',
    'В Заводской слободе уже стоит плавильня. На угольный пласт поставьте шахту, на рыжую жилу — бур. В разделе «Заводы → Рельсы» проложите от каждого путь к плавильне. При замыкании цепи по ней поедут вагонетки.',
  ],
  [
    'Старые кварталы',
    'В разделе «Стройка → Город» доступны три разрушенных здания. Для каждого есть два проекта. Решение окончательное. Условия зависят от людей при дворе, законов и торговли.',
  ],
  [
    'Личные дела',
    'Выберите собеседника при дворе. Добейтесь доверия 50 и выполните просьбу. Второе дело откроется при доверии 70 и не раньше следующей недели. Вкладка «Мои дела» показывает решения и сохраняющиеся преимущества.',
  ],
  [
    'Оружейная',
    'Поставьте оружейную и проложите рельсы к плавильне. В карточке здания выберите ружья или пушки. На каждый работающий уровень нужна отдельная партия материалов. Сырьё на складе расходуется только при наличии маршрута. В карточке цеха выберите «Снабжать первым», чтобы перенаправить дефицитную поставку.',
  ],
  [
    'Казна и зима',
    'Нажмите на ресурсы вверху. Рядом с запасом указан недельный прогноз. Продавайте излишки на рынке и меняйте налоги. Украденные сборщиками запасы можно вернуть в ходе следствия. Зимой фермы не дают урожая, городу нужны зерно и уголь.',
  ],
  [
    'Совет и власть',
    'Закон проходит двумя голосами из трёх. Повысить поддержку можно переговорами или обещанием. При поддержке 10 и ниже начинается мятеж. Три недели мятежа, падение авторитета до нуля или влияние Братства 100 стоят короны.',
  ],
  [
    'Дипломатия',
    'Заключайте торговые договоры, заводите союзников, лично приезжайте на переговоры. Общение и помощь открывают новые возможности. При доверии 65 после выполнения просьбы чужого советника можно пригласить на службу.',
  ],
  [
    'Война',
    'Проверьте прогноз боя для трёх тактик. После двух наступательных побед от исходной границы держава присоединяется. Поражение ведёт к потерям и перемирию. Враг, занявший столицу, завершит ваше правление. Защищайтесь до подхода войск.',
  ],
  [
    'Новые владения',
    'Заняв первую область, откройте державу на карте. Передайте управление местному совету или поставьте военного наместника. Область остаётся вашей после мирного договора. Поражение на этом рубеже отменяет её преимущества.',
  ],
  [
    'Наследие короны',
    'Девять памятных свершений доступны в журнале. Награды выдаются в конце недели. Они остаются у вас, даже если позднее положение в королевстве изменится. После победы можно продолжать игру со всеми прежними решениями.',
  ],
  [
    'Как сохранить',
    'Каждое решение сохраняется автоматически. Есть три ручных слота и резервная копия. Для переноса между устройствами используйте экспорт и импорт. В приватном окне браузер может удалить данные после выхода.',
  ],
]
export function help(s?: State) {
  return drawer(
    'help',
    tip('Откройте нужную главу. На маленьких экранах часть разделов находится в меню «Ещё».', 'help') +
      helpSections
        .map(
          ([title, body], i) =>
            '<details ' +
            (i === 0 ? 'open' : '') +
            '><summary>' +
            title +
            icon('expand') +
            '</summary>' +
            text(body) +
            '</details>',
        )
        .join('') +
      (s ? act(s, { type: 'guide' }, { glyph: 'help' }) : '') +
      head('О проекте') +
      text('Калиостро · ' + __GAME_VERSION__) +
      sub(
        'Самостоятельная игра. Персонажи созданы на основе предоставленных автором моделей. Иллюстрации и звук подготовлены для этой игры. Шрифты Alegreya, Cormorant Garamond, Manrope. Значки Lucide.',
      ),
    { back: s ? 'pause' : 'dismiss' },
  )
}
export function confirmDialog(
  title: string,
  message: string,
  action: string,
  caption: string,
  alert = false,
) {
  return popup(
    '<div class="pad stack">' +
      centerTitle(title) +
      text(message, 'prose') +
      row(nav('close-modal', 'Отмена', 'left'), nav(action, caption, 'check', alert ? 'danger' : 'main')) +
      '</div>',
    title,
    'small-modal',
    true,
    'close-modal',
  )
}
