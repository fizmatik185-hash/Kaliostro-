import { charter } from '../content/confidants'
import { law } from '../content/catalog'
import { type State, type Cost, type Effect, type Law, factions } from './model'
import { loyal } from './core'

export function votes(s: State, id: Law) {
  const item = law[id]
  return factions.map((key, i) => {
    const supportBonus =
      key === 'nobles' && loyal(s, 'countess')
        ? 10
        : (key === 'folk' && charter(s, 'lida')) || (key === 'guild' && charter(s, 'countess'))
          ? 6
          : 0
    const threshold = item.need[i] - supportBonus
    const support = s.factions[key]
    return { key, threshold, support, yes: support >= threshold }
  })
}
export const canPass = (s: State, id: Law) => votes(s, id).filter((v) => v.yes).length >= 2

export type Edict = {
  name: string
  cost: Cost
  effect: Effect
  desc: string
  repeated?: boolean
  blocked?: string
}
export function edicts(s: State): Record<string, Edict> {
  const press = s.techs.includes('press')
  return {
    levy: {
      name: 'Набрать пехоту',
      cost: { seals: 1, gold: 26, food: 6 },
      effect: { army: 6, folk: -2 },
      desc: 'Шесть новобранцев. Ружья со склада выдаются автоматически.',
      repeated: true,
      blocked: s.army > 144 ? 'Гарнизон заполнен.' : '',
    },
    fortify: {
      name: 'Усилить караул',
      cost: { seals: 1, gold: 32, steel: 3, wood: 8 },
      effect: { authority: 2 },
      desc: '+8 к обороне, содержание +2 монеты в неделю.',
      blocked: s.guards >= 4 ? 'Все четыре заставы укреплены.' : '',
    },
    relief: {
      name: 'Раздать хлеб',
      cost: { seals: 1, food: 12 },
      effect: { folk: 7, cult: -4, authority: 3 },
      desc: 'Открыть житницы для беднейших семей.',
    },
    banquet: {
      name: 'Созвать двор',
      cost: { seals: 1, gold: 24, food: 5 },
      effect: { nobles: 7, authority: 5, folk: -2 },
      desc: 'Публично принять присягу влиятельных домов.',
    },
    public: {
      name: 'Опубликовать улики',
      cost: { seals: 1, gold: 12 },
      effect: { cult: press ? -14 : -7, authority: 2, clues: -1 },
      desc: 'Одна улика уйдёт в печать. Потребуется ещё одна для суда.',
      blocked: s.trial ? 'Братство распущено.' : s.clues < 1 ? 'Нужна улика.' : '',
    },
    watch: {
      name: 'Тайное следствие',
      cost: { seals: 1, gold: 23 },
      effect: { cult: -3, clues: 1, nobles: -2 },
      desc: 'Перехватить переписку сборщиков. Двор не одобряет слежку.',
      blocked: s.trial ? 'Братство распущено.' : '',
    },
    seize: {
      name: 'Взыскать недоимки',
      cost: { seals: 1 },
      effect: { gold: 45, folk: -5, nobles: -5, authority: -3, cult: 2 },
      desc: 'Разовый сбор. Поможет расплатиться с долгами.',
    },
    gather: {
      name: 'Королевская делянка',
      cost: { seals: 1 },
      effect: { wood: 8, food: 6 },
      desc: 'Выдать дрова и провиант из личного поместья.',
    },
  }
}
export const trials = {
  mercy: {
    title: 'Амнистия должников',
    desc: 'Сжечь расписки, освободить зависимых и судить только старших братьев.',
    limit: 30,
    clues: 2,
    effect: { folk: 14, nobles: -6, authority: 8 },
    epilogue: 'На рассвете во дворе сожгли последние расписки. Дети больше не отвечают за долги родителей.',
  },
  justice: {
    title: 'Открытый суд',
    desc: 'Сопоставить подлинные книги с показаниями и раскрыть имена на площади.',
    limit: 25,
    clues: 3,
    effect: { authority: 12, folk: 6, guild: 5 },
    epilogue:
      'В городской библиотеке лежат две карточки с одной печатью. Их показывают каждому новому судье.',
  },
  fire: {
    title: 'Военный трибунал',
    desc: 'Поручить арест глав Братства гарнизону. Для оцепления нужны 24 солдата и 16 ружей.',
    limit: 38,
    clues: 1,
    effect: { nobles: 8, folk: -14, authority: -6, army: -3 },
    epilogue: 'Сборщики исчезли за одну ночь. На площади до сих пор говорят вполголоса, проходя мимо казарм.',
  },
}
export function trialBlock(s: State, id: keyof typeof trials) {
  const rule = trials[id]
  if (s.trial) return 'Приговор уже вынесен.'
  if (s.cells.length < 3) return 'Сначала закройте все три ячейки.'
  if (id === 'mercy' && !s.laws.includes('freedom')) return 'Нужен закон «Гарантия веры».'
  if (id === 'fire' && (s.army < 24 || s.stock.rifles < 16)) return 'Нужны 24 солдата и 16 ружей.'
  if (s.cult > rule.limit) return 'Снизьте влияние до ' + rule.limit + ' или ниже.'
  if (s.clues < rule.clues) return 'Соберите улик · ' + s.clues + ' / ' + rule.clues
  return ''
}

export function pledgeInfo(s: State, house: (typeof factions)[number]) {
  const current = s.promise?.house === house ? s.promise : null
  const targets = { folk: 48, guild: s.progress.steel + 12, nobles: s.army + 6 }
  const target = current?.target ?? targets[house]
  const done = {
    folk: s.stock.food >= target && s.tax <= 10,
    guild: s.progress.steel >= target,
    nobles: s.army >= target,
  }[house]
  const desc = {
    folk: 'Сохранить ' + target + ' зерна и ставку налога не выше 10%.',
    guild: 'Довести суммарную выплавку стали до ' + target + '. Сейчас ' + s.progress.steel + '.',
    nobles: 'Увеличить гарнизон до ' + target + ' чел. Сейчас ' + s.army + '.',
  }[house]
  return { target, done, desc }
}
