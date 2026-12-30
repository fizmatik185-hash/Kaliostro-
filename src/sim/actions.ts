import { building, country, faction, law, person, resource, tactics, technology } from '../content/catalog'
import { charter, personal, requiredTrust } from '../content/confidants'
import { projectAt, recordWork, restoration } from '../content/works'
import { eventById } from '../content/events'
import { cellsOfAsh, leads, stories } from '../content/stories'
import { advance, outcome } from './campaign'
import { adjust, clamp, deduct, goodsText, loyal, note, owns, spending } from './core'
import { prices, railCost, salvage, upgradeCost } from './economy'
import { canPass, edicts, pledgeInfo, trialBlock, trials } from './politics'
import { mandate, policies, provinceDelay } from './provinces'
import { fight, matchup, recall } from './war'
import { nations, type Cost, type Move, type Offer, type Person, type Result, type State } from './model'
import {
  createBuilding,
  distance,
  key,
  perimeter,
  placement,
  railPath,
  sites,
  trackClear,
  whereabouts,
} from './world'

type Command = Offer & { apply: (next: State) => void | string }
type Change = Command['apply']
export const closeTo = (s: State, id: Person) => {
  const pos = whereabouts(s, id)
  return pos.scene === s.hero.scene && distance(pos, s.hero) < 1.85
}
export const bonus = (s: State, id: Person) =>
  (loyal(s, id) && !(id === 'north' || id === 'east' || id === 'coast')) ||
  ((id === 'north' || id === 'east' || id === 'coast') && s.nations[id].agent)
export const relationName = (n: number) =>
  n >= 80 ? 'Преданность' : n >= 50 ? 'Доверие' : n >= 25 ? 'Симпатия' : 'Осторожность'

function command(s: State, m: Move): Command {
  const make = (
    title: string,
    description: string,
    cost: Cost,
    blocked: string | false | undefined,
    apply: Change,
  ): Command => {
    const reason = blocked || spending(s, cost)
    return { ok: !reason, title, description, cost, reason, apply }
  }
  const deny = (reason: string, title = 'Недоступно') => make(title, '', {}, reason, () => {})
  const spent = (id: string) => (s.used.includes(id) ? 'Уже выполнено на этой неделе.' : '')
  if (m.type === 'continue')
    return make(
      'Продолжить правление',
      'Свободная игра с сохранением королевства.',
      {},
      s.mode !== 'won' && 'Кампания ещё не завершена.',
      (t) => {
        t.mode = 'free'
      },
    )
  if (s.mode === 'won' || s.mode === 'lost') return deny('Правление завершено.')
  switch (m.type) {
    case 'build': {
      const b = building[m.kind]
      const reason = placement(s, m.kind, m, true)
      return make('Построить · ' + b.name, b.desc, { ...b.cost, seals: 1 }, reason, (t) => {
        t.buildings.push(createBuilding(m.kind, m, t.nextId++))
        return 'Построено · ' + b.name
      })
    }
    case 'restore': {
      const work = restoration[m.project]
      const complete = projectAt(s, work.site)
      const blocked = complete
        ? 'Здесь уже есть здание «' + restoration[complete].name + '».'
        : !work.allowed(s)
          ? work.requirement
          : ''
      return make(
        work.name,
        work.benefit + ' После строительства сменить проект нельзя.',
        { ...work.cost, seals: 1 },
        blocked,
        (t) => {
          recordWork(t, m.project)
          adjust(t, work.effect)
          return work.name + ' · ' + work.after
        },
      )
    }
    case 'priority': {
      const b = s.buildings.find((row) => row.id === m.id)
      if (!b || !['smelter', 'arsenal'].includes(b.kind)) return deny('Выберите плавильню или оружейную.')
      const first = s.buildings.find((row) => row.kind === b.kind)!
      return make(
        'Снабжать первым',
        'Цех будет получать сырьё раньше других цехов этого типа.',
        {},
        first === b && 'Уже первый в очереди.',
        (t) => {
          const idx = t.buildings.findIndex((row) => row.id === m.id)
          const top = t.buildings.findIndex((row) => row.kind === b.kind)
          t.buildings.splice(top, 0, t.buildings.splice(idx, 1)[0])
          return building[b.kind].name + ' №' + b.id + ' · первая в очереди'
        },
      )
    }
    case 'toggle':
    case 'upgrade':
    case 'demolish':
    case 'recipe': {
      const b = s.buildings.find((b) => b.id === m.id)
      if (!b) return deny('Здание не найдено.')
      const name = building[b.kind].name + ' №' + b.id
      const get = (t: State) => t.buildings.find((row) => row.id === m.id)!
      if (m.type === 'toggle')
        return make(
          b.paused ? 'Запустить' : 'Приостановить',
          'При остановке содержание не взимается.',
          {},
          '',
          (t) => {
            get(t).paused = !b.paused
            return name + (b.paused ? ' · запущено' : ' · остановлено')
          },
        )
      if (m.type === 'recipe')
        return make(
          b.cannon ? 'Собирать ружья' : 'Отливать пушки',
          'Изменить заказ на следующую неделю.',
          {},
          b.kind !== 'arsenal' && 'Только в оружейной.',
          (t) => {
            get(t).cannon = !b.cannon
            return name + (b.cannon ? ' · ружья' : ' · пушки')
          },
        )
      if (m.type === 'upgrade')
        return make(
          'Улучшить до ур. ' + (b.level + 1),
          'Ещё одна партия в неделю. Содержание вырастет на ' + building[b.kind].upkeep + ' мон.',
          upgradeCost(b),
          b.level >= 3 && 'Достигнут высший уровень.',
          (t) => {
            get(t).level++
            return name + ' · уровень ' + (b.level + 1)
          },
        )
      return make(
        'Разобрать здание',
        'В казну вернётся ' + goodsText(salvage(b)) + '. Рельсы останутся.',
        {},
        '',
        (t) => {
          t.buildings = t.buildings.filter((row) => row.id !== m.id)
          adjust(t, salvage(b))
          return 'Разобрано · ' + name
        },
      )
    }
    case 'rail': {
      const from = s.buildings.find((b) => b.id === m.from),
        to = s.buildings.find((b) => b.id === m.to)
      if (!from || !to || from === to) return deny('Выберите два разных здания.')
      const a = building[from.kind].name,
        b = building[to.kind].name
      const exists = railPath(s, from, to)
      const through = exists.length ? exists : railPath(s, from, to, true)
      const newTiles = through.map(key).filter((k) => !s.rails.includes(k))
      const desc = a + ' → ' + b + ' · ' + newTiles.length + ' нов. секц.'
      return make(
        'Проложить путь',
        desc,
        railCost(newTiles.length),
        exists.length ? 'Уже соединены.' : !through.length ? 'Нет места. Освободите проход у зданий.' : '',
        (t) => {
          t.rails.push(...newTiles)
          return desc
        },
      )
    }
    case 'track': {
      if (!Number.isInteger(m.x) || !Number.isInteger(m.y) || m.x < 0 || m.y < 0 || m.x >= 44 || m.y >= 44)
        return deny('Вне карты.')
      const k = key(m)
      const laid = s.rails.includes(k)
      return make(
        laid ? 'Снять рельсы' : 'Уложить рельсы',
        laid ? 'Вы вернёте одну монету.' : 'Одна секция пути.',
        laid ? {} : railCost(1),
        !laid && !trackClear(s, m) && 'Здесь нельзя уложить рельсы.',
        (t) => {
          if (laid) {
            t.rails = t.rails.filter((v) => v !== k)
            adjust(t, { gold: 1 })
          } else t.rails.push(k)
        },
      )
    }
    case 'tax':
      return make(
        'Налог ' + m.rate + '%',
        'Ставка действует с текущей недели.',
        {},
        ![5, 10, 15, 20].includes(m.rate) ? 'Неизвестная ставка.' : s.tax === m.rate ? 'Уже действует.' : '',
        (t) => {
          t.tax = m.rate
        },
      )
    case 'trade': {
      const p = prices(s, m.good)
      const cost: Cost = m.buy ? { gold: p.buy } : { [m.good]: p.lot }
      const label = resource[m.good] + ' × ' + p.lot
      const used = 'trade:' + m.good + ':' + m.buy
      return make(
        m.buy ? 'Купить' : 'Продать',
        label,
        cost,
        s.used.filter((a) => a === used).length >= 4 && 'На этой неделе достигнут лимит сделок.',
        (t) => {
          adjust(t, m.buy ? { [m.good]: p.lot } : { gold: p.sell })
          t.used.push(used)
          return (m.buy ? 'Куплено · ' : 'Продано · ') + label
        },
      )
    }
    case 'council': {
      const item = law[m.law]
      return make(
        'Принять закон',
        item.effect,
        { ...item.cost, seals: 1 },
        s.laws.includes(m.law)
          ? 'Закон принят.'
          : !canPass(s, m.law)
            ? 'Нужны голоса двух сословий.'
            : spent('law'),
        (t) => {
          t.laws.push(m.law)
          t.used.push('law')
          adjust(t, { authority: 4 })
          if (m.law === 'freeguild') adjust(t, { nobles: -8 })
          if (m.law === 'freedom') adjust(t, { clues: 2, cult: -8 })
          if (m.law === 'tariff')
            for (const n of nations) if (!owns(t, n)) adjust(t, { nation: n, favor: -8 })
          return 'Принят закон «' + item.name + '»'
        },
      )
    }
    case 'pledge': {
      const house = m.faction,
        deal = pledgeInfo(s, house)
      return make(
        'Дать слово',
        deal.desc,
        { seals: 1 },
        (!!s.promise && 'Нужно исполнить текущее обещание.') ||
          (house === 'nobles' && s.army >= 145 && 'В казармах нет мест.'),
        (t) => {
          t.promise = { house, target: deal.target, due: s.week + 4 }
          adjust(t, { [house]: 12 })
          return 'Обещание · ' + faction[house] + '. ' + deal.desc
        },
      )
    }
    case 'lobby': {
      const id = 'lobby' + m.faction
      return make(
        'Переговоры',
        'Поддержка +10, авторитет +1.',
        { seals: 1, gold: 18 },
        s.factions[m.faction] >= 100 ? 'Полная поддержка.' : spent(id),
        (t) => {
          t.used.push(id)
          adjust(t, { [m.faction]: 10, authority: 1 })
          return faction[m.faction] + ' поддерживают вас · ' + t.factions[m.faction]
        },
      )
    }
    case 'tech': {
      const item = technology[m.tech]
      const locked = item.after && !s.techs.includes(item.after)
      const gold = Math.max(0, (item.cost.gold || 0) - (charter(s, 'scribe') ? 12 : 0))
      return make(
        'Изучить',
        item.desc,
        { ...item.cost, gold, seals: 1 },
        s.techs.includes(m.tech)
          ? 'Изучено.'
          : locked
            ? 'Сначала · ' + technology[item.after!].name
            : spent('tech'),
        (t) => {
          t.techs.push(m.tech)
          t.used.push('tech')
          adjust(t, { guild: 3 })
          return 'Изучено · ' + item.name
        },
      )
    }
    case 'edict': {
      const e = edicts(s)[m.id]
      if (!e) return deny('Указ не найден.')
      const id = 'edict' + m.id
      return make(e.name, e.desc, e.cost, e.blocked || (!e.repeated && spent(id)), (t) => {
        if (m.id === 'fortify') t.guards++
        adjust(t, e.effect)
        t.used.push(id)
        return e.name + ' · ' + goodsText(e.effect)
      })
    }
    case 'hear':
    case 'resolve': {
      const who = m.person,
        title = person[who].name
      const { c, unlocked, accepted, resolved, ready } = personal(s, who)
      if (!closeTo(s, who)) return deny('Нужна личная встреча.')
      if (resolved) return deny('Дело уже решено.')
      if (!unlocked)
        return deny(
          'Выполните первую просьбу и наберите ' + requiredTrust + ' доверия. Вернитесь на следующей неделе.',
        )
      if (m.type === 'hear')
        return make('Взяться за дело', c.task, {}, accepted && 'Дело уже принято.', (t) => {
          t.choices['case:' + who] = 'open'
          return 'Новое дело · ' + c.name
        })
      const option = m.option ?? 0,
        a = c.choices[option]
      if (!a) return deny('Нет такого решения.')
      const reason = !accepted ? 'Сначала выслушайте просьбу.' : !ready ? c.task : ''
      return make(
        a.label,
        goodsText({ ...a.effect, person: who }) + (option === 0 ? ' · ' + c.perk : ''),
        a.cost || {},
        reason,
        (t) => {
          t.choices['case:' + who] = String(option)
          adjust(t, { ...a.effect, person: who })
          return title + ' · ' + a.response
        },
      )
    }
    case 'visit':
    case 'gift':
    case 'quest':
    case 'finish': {
      const who = m.person,
        story = stories[who],
        name = person[who].name
      const far = !closeTo(s, who) && 'Нужно встретиться лично.'
      const asked = 'ask' + who
      if (m.type === 'visit') {
        const secret = s.relations[who] >= 65
        return make(
          secret ? 'Поговорить наедине' : story.question,
          'Отношения +7',
          {},
          far || spent(asked),
          (t) => {
            t.used.push(asked)
            adjust(t, { person: who, relation: 7 })
            return name + ' · ' + (secret ? story.secret : story.other)
          },
        )
      }
      if (m.type === 'gift')
        return make(
          'Вручить подарок',
          'Отношения +14',
          { seals: 1, gold: 16 },
          far || (s.relations[who] === 100 ? 'Полное доверие.' : spent('gift' + who)),
          (t) => {
            t.used.push('gift' + who)
            adjust(t, { person: who, relation: 14 })
            return name + ' · отношения ' + t.relations[who]
          },
        )
      if (m.type === 'quest')
        return make(story.accept, story.task, {}, far || (!!s.quests[who] && 'Просьба уже принята.'), (t) => {
          t.quests[who] = 'active'
          adjust(t, { person: who, relation: 5 })
          return 'Новое дело · ' + story.name
        })
      const opt = m.option ?? 0,
        reply = story.replies[opt]
      if (!reply) return deny('Нет такого ответа.')
      return make(
        reply.label,
        goodsText(reply.effect),
        reply.cost || {},
        far || (s.quests[who] !== 'active' ? 'Сначала примите просьбу.' : !story.ready(s) ? story.task : ''),
        (t) => {
          t.quests[who] = 'done'
          t.choices[who] = String(opt)
          t.choices['return:' + who] = String(t.week + 1)
          adjust(t, { ...reply.effect, person: who })
          return name + ' · ' + reply.response
        },
      )
    }
    case 'search': {
      const lead = leads[m.id]
      if (!lead) return deny('Место не найдено.')
      const site = sites(lead.scene).find((a) => a.id === m.id)!
      const close = s.hero.scene === lead.scene && perimeter(site).some((x) => distance(x, s.hero) < 1.2)
      const reason = s.finds.includes(m.id)
        ? 'Уже осмотрено.'
        : m.id === 'cache' && !loyal(s, 'lida')
          ? 'Завершите дело Лиды и заслужите её доверие (50).'
          : !close
            ? 'Подойдите ближе.'
            : ''
      return make(lead.action, goodsText(lead.effect), {}, reason, (t) => {
        t.finds.push(m.id)
        adjust(t, lead.effect)
        return lead.story
      })
    }
    case 'cell': {
      const cell = cellsOfAsh.find((v) => v.id === m.id)
      if (!cell) return deny('Ячейка не найдена.')
      const reason = s.cells.includes(m.id)
        ? 'Ячейка закрыта.'
        : !s.finds.includes(m.id)
          ? 'Осмотрите место «' + leads[m.id].name + '».'
          : s.clues < 1
            ? 'Нужна улика.'
            : ''
      return make('Закрыть ячейку', cell.story, { seals: 1, ...cell.cost }, reason, (t) => {
        t.cells.push(m.id)
        adjust(t, { ...cell.effect, clues: -1 })
        return 'Раскрыта сеть «' + cell.name + '»'
      })
    }
    case 'trial': {
      const item = trials[m.method]
      return make(item.title, item.desc, { seals: 1 }, trialBlock(s, m.method), (t) => {
        t.trial = m.method
        adjust(t, { ...item.effect, clues: -item.clues })
        return 'Братство распущено. ' + item.epilogue
      })
    }
    case 'diplomacy': {
      const id = m.nation,
        n = s.nations[id],
        a = m.action
      const ally = n.status === 'ally',
        war = n.status === 'war'
      const block = n.status === 'annexed' && 'Эти земли уже принадлежат короне.'
      const name = country[id].name
      const k = 'diplomacy' + id
      const bonus = (s.techs.includes('press') ? 6 : 0) + (s.relations[id] >= 50 ? 4 : 0)
      const delta = 18 + bonus
      const use = (t: State) => {
        t.used.push(k)
        return t.nations[id]
      }
      if (a === 'gift')
        return make(
          'Послать делегацию',
          'Расположение +' + delta,
          { gold: 22, seals: 1 },
          block ||
            (war && 'Сначала заключите мир.') ||
            (n.favor === 100 && 'Полное расположение.') ||
            spent(k),
          (t) => {
            use(t)
            adjust(t, { nation: id, favor: delta })
            return name + ' · расположение ' + t.nations[id].favor
          },
        )
      if (a === 'treaty')
        return make(
          'Торговый договор',
          'Нужно 40 расположения. Казна +7 в неделю, на рынке скидка.',
          { gold: 22, seals: 1 },
          block ||
            (war && 'Сначала заключите мир.') ||
            (n.trade && 'Торговля налажена.') ||
            (n.favor < 40 && 'Нужно 40 расположения.') ||
            spent(k),
          (t) => {
            use(t).trade = true
            adjust(t, { nation: id, favor: 6, guild: 3 })
            return name + ' · торговый договор подписан'
          },
        )
      if (a === 'alliance')
        return make(
          'Заключить союз',
          country[id].perk + '. Союзник даёт +5 силы.',
          { gold: 42, seals: 1 },
          block ||
            (ally && 'Союз уже заключён.') ||
            (war && 'Вы воюете.') ||
            (n.favor < 70 && 'Нужно 70 расположения.') ||
            (s.authority < 50 && 'Нужно 50 авторитета.') ||
            spent(k),
          (t) => {
            use(t).status = 'ally'
            adjust(t, { authority: 5, nation: id, favor: 8 })
            return name + ' вступает в союз с Калиостро'
          },
        )
      if (a === 'defect')
        return make(
          'Предложить службу',
          person[id].benefit + (block ? '' : ' Расположение державы −22.'),
          { gold: 34, seals: 1 },
          (n.agent && 'Уже служит вам.') ||
            (war && 'Сначала заключите мир.') ||
            (!closeTo(s, id) && 'Нужна личная встреча.') ||
            (s.quests[id] !== 'done' && 'Выполните личную просьбу.') ||
            (s.relations[id] < 65 && 'Нужны отношения не ниже 65.') ||
            spent(k),
          (t) => {
            use(t).agent = true
            adjust(t, { nation: id, favor: block ? 0 : -22, authority: 3 })
            return person[id].name + ' переходит на вашу службу. Ищите в тронном зале.'
          },
        )
      if (a === 'rupture')
        return make(
          'Разорвать союз',
          'Вы потеряете доверие соседей и 10 авторитета.',
          { seals: 1 },
          (!ally && 'Нет союза.') || spent(k),
          (t) => {
            const v = use(t)
            v.status = 'peace'
            v.favor = 15
            v.trade = false
            v.truce = t.week + 2
            adjust(t, { authority: -10 })
            for (const other of nations) if (other !== id) adjust(t, { nation: other, favor: -10 })
            return name + ' · союз расторгнут'
          },
        )
      if (a === 'peace')
        return make(
          'Предложить мир',
          'Сохранить текущие границы. Гарантия перемирия на 6 недель.',
          { gold: n.lands >= 1 ? 15 : 38, seals: 1 },
          (!war && 'Вы уже в мире.') || spent(k),
          (t) => {
            const v = use(t)
            v.status = 'peace'
            v.truce = t.week + 6
            v.invasion = 0
            v.favor = 24
            return name + ' · война окончена'
          },
        )
      return make(
        'Объявить войну',
        'Остановит торговлю. Поражение лишит земли и припасов. Знать +5, горожане −6.',
        { seals: 1 },
        block ||
          (war && 'Уже идёт война.') ||
          (ally && 'Сначала расторгните союз.') ||
          (n.truce > s.week && 'До конца перемирия ' + (n.truce - s.week) + ' нед.') ||
          spent(k),
        (t) => {
          const v = use(t)
          v.trade = false
          v.favor = 0
          v.status = 'war'
          v.invasion = t.week + 3
          adjust(t, { nobles: 5, folk: -6 })
          return name + ' · началась война. До ответного удара 3 недели.' + recall(t, id)
        },
      )
    }
    case 'govern': {
      const id = m.nation,
        choice = m.policy
      const p = policies(id)[choice]
      if (!p) return deny('Неизвестная форма управления.')
      const waiting = provinceDelay(s, id)
      const reason =
        s.nations[id].lands <= 0
          ? 'Область не принадлежит короне.'
          : mandate(s, id) === choice
            ? 'Порядок уже установлен.'
            : waiting
              ? 'До смены управления · ' + waiting + ' нед.'
              : ''
      return make(
        p.title,
        p.desc + ' Пересмотр возможен через четыре недели. ' + goodsText(p.effect),
        p.cost,
        reason,
        (t) => {
          t.choices['province:' + id] = choice
          t.choices['governor:' + id] = String(t.week + 4)
          adjust(t, p.effect)
          return country[id].land + ' · ' + p.title
        },
      )
    }
    case 'battle': {
      const n = s.nations[m.nation]
      const item = tactics[m.tactic]
      const match = matchup(s, m.nation, m.tactic)
      return make(
        item.name,
        item.desc,
        match.cost,
        (n.status !== 'war' && 'Нет войны.') ||
          (s.army < 6 && 'Нужно 6 солдат.') ||
          (m.tactic === 'siege' && !s.stock.cannons && 'Нужна хотя бы одна пушка.') ||
          spent('campaign'),
        (t) => {
          t.used.push('campaign')
          return fight(t, m.nation, m.tactic)
        },
      )
    }
    case 'decision': {
      const e = eventById(s.event?.id || '')
      const act = e?.choices[m.option]
      if (!act || !e) return deny('Решение уже принято.')
      return make(act.label, goodsText(act.effect), act.cost || {}, '', (t) => {
        t.event = null
        if (e.once) t.choices['seen:' + e.id] = '1'
        t.choices['event' + t.week] = e.id + '-' + m.option
        if (t.week > 66) delete t.choices['event' + (t.week - 64)]
        adjust(t, act.effect)
        if (act.later)
          t.delayed.push({ week: t.week + act.later.after, text: act.later.text, effect: act.later.effect })
        return act.result
      })
    }
    case 'next':
      return make(
        'Завершить неделю',
        'Рассчитать доходы, расходы и действия соседей.',
        {},
        !!s.event && 'Сначала примите решение по событию.',
        advance,
      )
    case 'guide':
      return make(s.guide ? 'Скрыть подсказки' : 'Показать подсказки', '', {}, '', (t) => {
        t.guide = !s.guide
      })
  }
}
export function quote(s: State, m: Move): Offer {
  const { ok, title, description, reason, cost } = command(s, m)
  return { ok, title, description, reason, cost }
}
export function execute(s: State, m: Move): Result {
  const { apply, ...offer } = command(s, m)
  if (!offer.ok) return { ...offer, state: s, message: offer.reason }
  const state = structuredClone(s)
  deduct(state, offer.cost)
  const message = apply(state) || offer.title
  if (!['next', 'guide', 'battle', 'track', 'visit'].includes(m.type)) note(state, message)
  if (m.type !== 'next') outcome(state)
  for (const n of nations) state.nations[n].favor = clamp(state.nations[n].favor)
  return { ...offer, state, message }
}
