import { type Cost, type Effect, type State } from '../sim/model'
import { laterYears } from './later'
import { rng, season, wars } from '../sim/core'

export type Decision = {
  label: string
  result: string
  effect: Effect
  cost?: Cost
  later?: { after: number; effect: Effect; text: string }
}
export type Occasion = {
  id: string
  title: string
  scene: number
  body: string
  once?: boolean
  choices: Decision[]
  when?: (s: State) => boolean
}

export const events: Occasion[] = [
  {
    id: 'duty',
    once: true,
    title: 'Колокол в плавильне',
    scene: 1,
    body: 'Рабочие нашли в яме старый бронзовый колокол. На ободе — имена всех, кто погиб в ночь пожара. Из металла получится хорошая партия стволов.',
    choices: [
      {
        label: 'Вернуть колокол городу',
        result: 'На площади впервые за восемь лет ударили к полудню.',
        effect: { folk: 7, authority: 3, person: 'lida', relation: 6 },
      },
      {
        label: 'Отлить оружие',
        result: 'Имена перенесли на стволы. Рабочие ушли после смены молча.',
        effect: { rifles: 6, guild: 4, folk: -5 },
      },
      {
        label: 'Дать Брону снять оттиск надписи',
        result: 'На металле сохранилось имя заказчика поддельных печатей.',
        effect: { clues: 2, guild: 3 },
        cost: { gold: 12 },
      },
    ],
  },
  {
    id: 'hunger',
    title: 'Кухня у ворот',
    scene: 0,
    when: (s) => !s.trial,
    body: 'Братство поставило столы у ворот столицы. У каждого, кто берёт миску похлёбки, переписывают имена детей. В очереди стоят даже солдаты.',
    choices: [
      {
        label: 'Кормить людей из дворцовых запасов',
        cost: { food: 12 },
        effect: { folk: 7, cult: -6 },
        result: 'К вечеру на столах лежали брошенные списки.',
      },
      {
        label: 'Запретить перепись под охраной',
        effect: { authority: 3, cult: -2, nobles: -4 },
        result: 'Ужин остыл, пока шёл спор о законе.',
      },
      {
        label: 'Не трогать раздачу',
        effect: { cult: 6, food: 12 },
        result: 'Сегодня удалось сберечь зерно. Завтра по спискам придут сборщики.',
      },
    ],
  },
  {
    id: 'spring',
    title: 'Семенной долг',
    scene: 4,
    when: (s) => season(s) === 0,
    body: 'Пахари просят ссуду до жатвы. Наёмные сборщики предлагают выкупить их долги сейчас.',
    choices: [
      {
        label: 'Ссудить зерно до жатвы',
        cost: { food: 10 },
        effect: { folk: 5 },
        result: 'В землю лёг запас со знаком короны.',
        later: {
          after: 4,
          effect: { food: 22, authority: 3 },
          text: 'Пахари вернули семенной долг с первым урожаем.',
        },
      },
      {
        label: 'Продать расписки',
        effect: { gold: 32, folk: -6, nobles: 4 },
        result: 'Сборщик отсчитал монеты и взял ещё две охранные грамоты.',
      },
      {
        label: 'Позволить отработать долг',
        effect: { wood: 8, folk: 1 },
        result: 'За весну пахари привели в порядок просеку.',
      },
    ],
  },
  {
    id: 'summer',
    title: 'Вода в колесе',
    scene: 1,
    when: (s) => season(s) === 1,
    body: 'Мельники возвели запруду. Сухое русло теперь делит пополам пастбище, а лесопилка второй день стоит.',
    choices: [
      {
        label: 'Прорыть отводной канал',
        cost: { gold: 22 },
        effect: { folk: 5, guild: 6 },
        result: 'К утру зашумели оба колеса.',
        later: { after: 2, effect: { wood: 12, food: 10 }, text: 'По новому каналу приплыл первый груз.' },
      },
      {
        label: 'Отдать воду полям',
        effect: { food: 16, guild: -5, folk: 4 },
        result: 'Пшеницу спасли. Плотники разбирают запруду.',
      },
      {
        label: 'Оставить запруду мастерам',
        effect: { wood: 16, guild: 7, folk: -6 },
        result: 'Купцы получили заказы в срок.',
      },
    ],
  },
  {
    id: 'autumn',
    title: 'Осенний торг',
    scene: 2,
    when: (s) => season(s) === 2,
    body: 'Вельмар прислал баржу за зерном. Купцы готовы заплатить летнюю цену. Марта просит сначала пересчитать зимний запас.',
    choices: [
      {
        label: 'Отгрузить зерно',
        cost: { food: 24 },
        effect: { gold: 54, nation: 'coast', favor: 10 },
        result: 'Баржа отчалила с полной осадкой.',
      },
      {
        label: 'Заполнить городские подвалы',
        effect: { food: 12, folk: 4, nation: 'coast', favor: -4 },
        result: 'Дети разрисовали двери подвалов колосьями.',
      },
      {
        label: 'Обменять зерно на уголь',
        cost: { food: 12 },
        effect: { coal: 14, guild: 4 },
        result: 'На пристани уже чернеют бочки с углём.',
      },
    ],
  },
  {
    id: 'winter',
    title: 'Дым над крышами',
    scene: 2,
    when: (s) => season(s) === 3,
    body: 'Лёд сковал реку. Ночью в ремесленном квартале лопнули трубы. Староста собирает пустые двери на растопку.',
    choices: [
      {
        label: 'Отправить плотников и топливо',
        cost: { wood: 12, coal: 4 },
        effect: { authority: 5, folk: 9, cult: -4 },
        result: 'Печи затопили до наступления ночи.',
      },
      {
        label: 'Открыть залы дворца',
        effect: { folk: 5, nobles: -7, authority: 2 },
        result: 'Пришлось свернуть ковры. В тронном зале разместились двадцать семей.',
      },
      {
        label: 'Принять зимний караван',
        cost: { gold: 28 },
        effect: { food: 20, coal: 8, nation: 'east', favor: 5 },
        result: 'Верблюды добрались даже по льду.',
      },
    ],
  },
  {
    id: 'spy',
    once: true,
    title: 'Шпион с белой лентой',
    scene: 5,
    when: (s) => s.nations.north.status === 'peace',
    body: 'Северный разведчик вошёл в город с белой лентой на рукаве. У него карта мостов и письмо, в котором гарнизон просит мира.',
    choices: [
      {
        label: 'Передать ответ Руне',
        effect: { nation: 'north', favor: 14, person: 'north', relation: 8 },
        result: 'Караул проводил его тайной тропой.',
      },
      {
        label: 'Показать карту на совете',
        effect: { authority: 6, nobles: 7, nation: 'north', favor: -9 },
        result: 'Совет потребовал укрепить мосты.',
      },
    ],
  },
  {
    id: 'vests',
    title: 'Красные мундиры',
    scene: 5,
    body: 'Генерал показывает сукно двух цветов. Красное поднимает дух, зелёное спасёт жизни в лесу. Заказа хватит лишь одной артели.',
    choices: [
      {
        label: 'Заказать парадное сукно',
        cost: { gold: 18 },
        effect: { authority: 5, nobles: 6, army: 2 },
        result: 'За первым же маршем потянулись новобранцы.',
      },
      {
        label: 'Шить полевые плащи',
        cost: { gold: 16 },
        effect: { army: 5, person: 'general', relation: 7 },
        result: 'Егеря передали в полк своих лучших стрелков.',
      },
      {
        label: 'Перешить старые запасы',
        effect: { wood: 4, guild: -3, folk: 3 },
        result: 'В карманах нашли немного монет и одно любовное письмо.',
      },
    ],
  },
  {
    id: 'slander',
    title: 'Листки у дверей',
    scene: 3,
    when: (s) => !s.trial,
    body: 'Каждой семье подсунули под дверь листок с вашими расходами. Обед дворцовой стражи выдали за пир на сорок вельмож.',
    choices: [
      {
        label: 'Показать подлинные счета',
        effect: { authority: 4, folk: 4, nobles: -5, cult: -4 },
        result: 'Особенно долго город читал о тратах знати.',
      },
      {
        label: 'Купить матрицу у печатника',
        effect: { clues: 1, cult: -6 },
        cost: { gold: 20 },
        result: 'В углу матрицы нашли знаки Братства.',
      },
      {
        label: 'Пусть люди выскажутся',
        effect: { authority: -4, folk: 6 },
        result: 'После третьего дня в городе сменили тему разговоров.',
      },
    ],
  },
  {
    id: 'coal',
    title: 'Провал в штольне',
    scene: 1,
    when: (s) => s.buildings.some((b) => b.kind === 'coal'),
    body: 'В заброшенной штольне обрушилась кровля. Двое горняков подают знаки. Для спуска придётся разобрать готовые крепи.',
    choices: [
      {
        label: 'Разобрать крепи',
        cost: { wood: 8, steel: 2 },
        effect: { guild: 10, authority: 4 },
        result: 'Горняков подняли до заката. Один из них нашёл вторую жилу.',
        later: { after: 2, effect: { coal: 14 }, text: 'Из спасённой штольни прислали уголь.' },
      },
      {
        label: 'Позвать добровольцев',
        effect: { army: -2, guild: 4, folk: 2 },
        result: 'Двое спасателей ушли из полка работать с шахтёрами.',
      },
      {
        label: 'Нанять рудокопов',
        cost: { gold: 18 },
        effect: { ore: 8, guild: 5 },
        result: 'Управились за час. Нашли ещё два воза красной руды.',
      },
    ],
  },
  {
    id: 'crown',
    once: true,
    title: 'Золотая мерка',
    scene: 3,
    body: 'Дворцовый ювелир предлагает переплавить старые регалии на разменную монету. В сундуке осталась и первая корона династии.',
    choices: [
      {
        label: 'Сохранить реликвии',
        effect: { nobles: 7, authority: 2 },
        result: 'Корону вернули под стекло.',
      },
      {
        label: 'Пустить золото в дело',
        effect: { gold: 65, nobles: -9, authority: -3 },
        result: 'В трактирах расплачиваются золотом прежнего монарха.',
      },
      {
        label: 'Показать реликвии городу',
        effect: { gold: 18, folk: 4, nobles: -2 },
        result: 'Желающих оказалось столько, что пришлось открывать зал ещё два дня.',
      },
    ],
  },
  {
    id: 'fair',
    title: 'Ворота ярмарки',
    scene: 2,
    body: 'Цеха просят исключительное право торговли на ярмарке. Мелкие мастера уже разбили палатки перед городскими воротами.',
    choices: [
      {
        label: 'Открыть ворота всем',
        effect: { folk: 6, guild: -5, gold: 18 },
        result: 'К полудню на площади смешались все говоры трёх соседних стран.',
      },
      {
        label: 'Признать цеховую грамоту',
        effect: { guild: 9, folk: -5, steel: 3 },
        result: 'Мастера обещали оплатить следующую плавку.',
      },
    ],
  },
  {
    id: 'letter',
    once: true,
    title: 'Письмо из погреба',
    scene: 0,
    when: (s) => !s.trial,
    body: 'Казначей Братства предлагает дать показания. Требует неприкосновенности для своей семьи. Адела настаивает, что помилование унизит корону.',
    choices: [
      {
        label: 'Защитить свидетеля',
        effect: { clues: 2, cult: -5, nobles: -6 },
        result: 'Семью поселили при дворце. Показания занимают четыре страницы.',
      },
      {
        label: 'Назначить открытые слушания',
        effect: { authority: 5, nobles: 4, cult: -2 },
        result: 'На скамье свидетелей вместо него оказалась дочь.',
      },
    ],
  },
  {
    id: 'battlefield',
    title: 'Письма с фронта',
    scene: 5,
    when: (s) => wars(s).length > 0,
    body: 'Из обоза пришли тридцать писем без адресов. Писарь просит людей на поиски родственников.',
    choices: [
      {
        label: 'Направить гонцов',
        cost: { gold: 18 },
        effect: { army: 4, folk: 5 },
        result: 'Последнее письмо вернулось с четырьмя добровольцами.',
      },
      {
        label: 'Зачитать имена на площади',
        effect: { authority: 2, folk: 3, nobles: -3 },
        result: 'Из толпы отозвался брат безымянного канонира.',
      },
    ],
  },
  {
    id: 'refugees',
    title: 'Телеги издалека',
    scene: 4,
    body: 'У северных ворот ночуют три семьи переселенцев. Знают кузнечное ремесло и готовы поселиться на окраине.',
    choices: [
      {
        label: 'Помочь отстроиться',
        cost: { wood: 10 },
        effect: { guild: 5, folk: 5 },
        result: 'Кузнецы взялись за дело.',
        later: { after: 3, effect: { steel: 5, rifles: 4 }, text: 'Кузнецы отдали двору первый заказ.' },
      },
      {
        label: 'Дать работу в карауле',
        effect: { army: 4, folk: -2 },
        result: 'Новые часовые знают больше одного языка.',
      },
      {
        label: 'Найти попутный обоз',
        effect: { nation: 'north', favor: 6, nobles: 3 },
        result: 'К утру переселенцы уехали к северным родным.',
      },
    ],
  },
  {
    id: 'heirs',
    once: true,
    title: 'Наследство мастера',
    scene: 1,
    body: 'Две дочери делят мастерскую. Старшая выучила ремесло, младшей покойный оставил деньги и права на чертежи.',
    choices: [
      {
        label: 'Выкупить чертежи для города',
        cost: { gold: 24 },
        effect: { guild: 8, cannons: 1 },
        result: 'По старым лекалам отлили первую пушку.',
      },
      {
        label: 'Примирить сестёр',
        effect: { authority: 3, guild: 3 },
        result: 'На новой вывеске две скрещённые киянки.',
      },
    ],
  },
  {
    id: 'peace',
    once: true,
    title: 'Ужин без масок',
    scene: 3,
    when: (s) => s.trial !== '' && wars(s).length === 0,
    body: 'Впервые со времён Братства горожане накрывают столы у открытых окон. Двор спорит о том, что считать государственным праздником.',
    choices: [
      {
        label: 'День урожая',
        effect: { food: 20, folk: 6 },
        result: 'Дети украсили окно тронного зала колосьями.',
      },
      {
        label: 'День общей печати',
        effect: { authority: 5, guild: 4, nobles: 4 },
        result: 'В понедельник подмастерья смогли поставить свои имена рядом с мастерами.',
      },
    ],
  },
  ...laterYears,
]
export const eventById = (id: string) => events.find((e) => e.id === id)
export function selectEvent(s: State) {
  if (s.week % 2 !== 0 || s.week === 0) return null
  const valid = events.filter(
    (e) =>
      (s.week >= 16 || !laterYears.includes(e)) &&
      (!e.once || (!s.choices['seen:' + e.id] && !s.history.includes(e.id))) &&
      (!e.when || e.when(s)),
  )
  const fresh = valid.filter((e) => !s.history.includes(e.id))
  const returning = fresh.filter((e) => laterYears.includes(e) && e.once)
  const deck =
    returning.length && s.week % 4 === 2
      ? returning
      : fresh.length
        ? fresh
        : valid.filter((e) => !s.history.slice(-5).includes(e.id))
  let choice =
    s.week === 2
      ? events[0]
      : s.week === 18
        ? valid.find((e) => ['echo', 'names', 'stamp'].includes(e.id))
        : undefined
  if (!choice && s.week % 4 === 0 && s.week <= 16)
    choice = valid.find((e) => e.id === ['spring', 'summer', 'autumn', 'winter'][season(s)])
  if (!choice) choice = deck[Math.floor(rng(s) * deck.length)] || valid[0]
  s.history.push(choice.id)
  if (s.history.length > events.length) s.history.shift()
  return { id: choice.id, week: s.week }
}
