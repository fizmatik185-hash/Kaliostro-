import { person, place } from '../content/catalog'
import { personal, requiredTrust } from '../content/confidants'
import { leads, stories } from '../content/stories'
import { bonus, relationName } from '../sim/actions'
import { legacy } from '../sim/legacy'
import { objectives } from '../sim/campaign'
import { dateOf, season } from '../sim/core'
import { nations, people, type Nation, type Person, type Site, type State } from '../sim/model'
import { quarters, whereabouts } from '../sim/world'
import {
  act,
  card,
  drawer,
  effectText,
  head,
  kicker,
  link,
  nav,
  popup,
  ready,
  row,
  sub,
  tab,
  tag,
  text,
  tip,
} from './components'
import { button, esc, icon, line, meter, picture, portrait, stamp } from './shared'
import { promise } from './government'
const questPages: Record<Person, string> = {
  lida: 'lead:books',
  general: 'army',
  smith: 'production',
  baker: 'market',
  countess: 'laws',
  ranger: 'lead:warehouse',
  scribe: 'lead:ruins',
  north: 'market',
  east: 'production',
  coast: 'production',
}
function questRoute(id: Person) {
  return link(questPages[id], stories[id].target ? 'К месту расследования' : 'Перейти к делу', 'right')
}
const bond = (s: State, id: Person) =>
  '<div class="bond">' +
  icon('heart') +
  '<span>' +
  relationName(s.relations[id]) +
  '</span>' +
  meter(s.relations[id], 'rose') +
  '<b>' +
  s.relations[id] +
  '</b></div>'
export function circle(s: State) {
  const scene = s.hero.scene
  const here = people.filter((id) => whereabouts(s, id).scene === scene)
  const others = people.filter((id) => !here.includes(id))
  const member = (id: Person) => {
    const f = person[id],
      location = whereabouts(s, id).scene
    const done = s.quests[id] === 'done'
    const next = done ? personal(s, id) : undefined
    const petition =
      next?.unlocked && !next.resolved
        ? tag(next.ready ? 'Ждёт ответа' : next.accepted ? 'В работе' : 'Новое дело')
        : ''
    return button(
      'talk:' + id,
      portrait(f.portrait) +
        '<span><strong>' +
        f.name +
        '</strong><small>' +
        f.role +
        ' · ' +
        place[location] +
        '</small>' +
        bond(s, id) +
        (!done
          ? tag(!s.quests[id] ? 'Есть просьба' : stories[id].ready(s) ? 'Ждёт ответа' : 'В работе')
          : petition || (bonus(s, id) ? ready('Союзник') : '')) +
        '</span>' +
        icon('next'),
      'pick-row court-row',
    )
  }
  return drawer(
    'people',
    tip(
      'Выберите человека, чтобы подойти и поговорить. Один разговор в неделю даёт +7 к отношениям. Завершите просьбу и заслужите 50 доверия для поддержки двора. При доверии 70 откроется второе дело.',
      'talk',
    ) +
      (here.length ? head(place[scene]) + here.map(member).join('') : '') +
      head('В других местах') +
      others.map(member).join('') +
      link('story', 'Список личных дел', 'scroll'),
  )
}
function secondTask(s: State, id: Person, said: string) {
  const { c, accepted, resolved, unlocked, reply, perk, ready: canAnswer, introduction } = personal(s, id)
  if (resolved) return ready(c.name + ' · ' + reply!.label) + (perk ? sub(perk, 'gold') : '')
  if (!unlocked)
    return (
      ready('Дело завершено · ' + stories[id].name) +
      sub(
        s.relations[id] < requiredTrust
          ? 'Ещё одна просьба откроется при доверии ' + requiredTrust + '.'
          : 'Вернитесь на следующей неделе. У собеседника появится новая просьба.',
      )
    )
  const headText = said ? text(esc(introduction), 'prose') : ''
  if (!accepted)
    return headText + sub(c.task) + act(s, { type: 'hear', person: id }, { glyph: 'scroll', cls: 'main' })
  if (canAnswer)
    return (
      headText +
      c.choices
        .map((answer, i) =>
          act(
            s,
            { type: 'resolve', person: id, option: i },
            {
              details: effectText({ ...answer.effect, person: id }) + (i === 0 ? sub(c.perk, 'gold') : ''),
              glyph: 'talk',
              cls: 'choice',
            },
          ),
        )
        .join('')
    )
  return headText + card(text(c.task) + link(c.route, 'Перейти к делу'), 'commission')
}
export function conversation(s: State, id: Person, said: string) {
  const who = person[id],
    story = stories[id]
  const done = s.quests[id] === 'done',
    started = !!s.quests[id],
    report = started && !done && story.ready(s)
  const abroad = nations.includes(id as Nation)
  const next = personal(s, id),
    second = next.unlocked && !next.resolved
  const lineOfDialogue =
    said ||
    (!started
      ? story.intro
      : done
        ? second
          ? next.introduction
          : next.reply?.response || story.bond
        : report
          ? story.report
          : story.hint || story.intro)
  const goal = started && !done && !report
  const task = !started
    ? act(s, { type: 'quest', person: id }, { glyph: 'scroll', cls: 'main' })
    : report
      ? story.replies
          .map((a, i) =>
            act(
              s,
              { type: 'finish', person: id, option: i },
              { details: effectText({ ...a.effect, person: id }), glyph: 'talk', cls: 'choice' },
            ),
          )
          .join('')
      : done
        ? secondTask(s, id, said)
        : card(head(story.name) + text(story.task) + questRoute(id), 'commission')
  const listener = second
    ? next.c.name
    : goal && !said && !story.hint
      ? 'Поручение'
      : !started
        ? 'Просьба'
        : report
          ? 'Решение за вами'
          : done
            ? 'Личный разговор'
            : 'Встреча'
  const adviser = bonus(s, id)
    ? ready(who.benefit)
    : sub(
        (abroad ? 'При переходе на службу' : 'При доверии 50 после выполнения просьбы') + ' · ' + who.benefit,
      )
  return popup(
    '<div class="dialogue-stage"><div class="dialogue-profile">' +
      portrait(who.portrait) +
      '<div>' +
      kicker(who.role) +
      '<h2>' +
      who.name +
      '</h2>' +
      bond(s, id) +
      '</div></div></div>' +
      '<div class="pad stack dialogue-content">' +
      kicker(listener + (done || goal ? '' : ' · ' + story.name)) +
      '<blockquote>' +
      esc(lineOfDialogue) +
      '</blockquote>' +
      (!started ? sub(story.task) : '') +
      task +
      (!s.used.includes('ask' + id)
        ? act(s, { type: 'visit', person: id }, { glyph: 'talk', details: 'Бесплатно · отношения +7' })
        : '') +
      (abroad && !s.nations[id as Nation].agent
        ? act(
            s,
            { type: 'diplomacy', action: 'defect', nation: id as Nation },
            {
              ask: true,
              glyph: 'ally',
              details:
                (s.nations[id as Nation].status === 'annexed' ? '' : 'Расположение державы −22. ') +
                'Нужны 65 доверия и выполненная просьба.',
            },
          )
        : '') +
      adviser +
      row(
        act(s, { type: 'gift', person: id }, { glyph: 'heart', label: 'Подарок +14', reason: false }),
        nav('dismiss', 'Уйти', 'exit'),
      ) +
      '</div>',
    who.name,
    'dialogue',
  )
}
export function investigation(s: State, a: Site) {
  const f = leads[a.id],
    seen = s.finds.includes(a.id)
  return popup(
    '<div class="pad stack"><div class="subject">' +
      (a.art ? picture(a.art) : icon('hidden')) +
      '<div>' +
      kicker(place[s.hero.scene]) +
      '<h2>' +
      a.name +
      '</h2></div></div>' +
      (seen
        ? text(esc(f.story), 'prose') + effectText(f.effect) + ready('Осмотрено')
        : text(descriptionFor[a.id] || 'Обыщите это место. Здесь могут остаться следы Братства.', 'prose') +
          act(s, { type: 'search', id: a.id }, { glyph: 'search', cls: 'main' })) +
      (a.id === 'ruins' && seen ? link('works:ruins', 'Решить судьбу монастыря', 'town') : '') +
      row(nav('cult', 'Братство', 'fire'), nav('dismiss', 'Вернуться', 'left')) +
      '</div>',
    a.name,
    'small-modal',
  )
}
const descriptionFor: Record<string, string> = {
  books: 'Под слоем пыли в позолоченном переплёте лежат реестры пекарей. Нити между страницами перерезаны.',
  ruins: 'За обгорелыми воротами среди прошлогодней листвы белеет дорожка из муки.',
  warehouse: 'Весы над дверью перевязаны красным шнуром. Внутри слышно, как кто-то быстро закрывает ставни.',
  cache: 'Портрет слегка отходит от стены. В щели что-то блестит.',
  camp: 'Дозорные ждали, что из дворца приедет хоть кто-то. На столе у костра разложены улики.',
  farmer: 'Повозки не пускают на площадь. Старший просит выслушать его до заката.',
  obelisk: 'Под именами тех, кто проложил дорогу в горах, выгравирована короткая строка.',
}
export function neighborhood(s: State, a: Site) {
  const b =
    a.id === 'fountain'
      ? 'К этому фонтану приходят с прошениями со всех концов столицы.'
      : a.art === 'mansion'
        ? 'В окнах допоздна виден свет. Знать обсуждает предстоящее голосование.'
        : 'Жители обсуждают цены на хлеб и новый налог. За этой дверью решают, можно ли доверять короне.'
  return popup(
    '<div class="pad stack"><div class="subject">' +
      picture(a.art) +
      '<div>' +
      kicker('Калиостро') +
      '<h2>' +
      a.name +
      '</h2></div></div>' +
      text(b, 'prose') +
      card(
        head('Горожане', tag('Поддержка ' + s.factions.folk)) +
          meter(s.factions.folk) +
          sub('Ставка налога ' + s.tax + '% · в хранилищах ' + s.stock.food + ' зерна.'),
      ) +
      row(nav('taxes', 'Налоги', 'tax'), nav('council', 'Сословия', 'people')) +
      link('talk:baker', 'Поговорить с Мартой', 'talk') +
      '</div>',
    a.name,
    'small-modal',
  )
}
export function journal(s: State, page: string) {
  let body = ''
  if (page === 'journal') {
    const tasks = objectives(s),
      score = tasks.filter((q) => q.done).length
    body =
      head('Возрождение Калиостро', tag(score + ' / ' + tasks.length)) +
      meter(score, 'honey', tasks.length) +
      (s.mode === 'free'
        ? ready('Кампания пройдена · свободная игра')
        : sub('Выполните все цели одновременно к концу недели. После победы можно продолжить правление.')) +
      (s.mode === 'free' ? link('legacy', 'Свершения короны', 'crown') : '') +
      promise(s) +
      tasks
        .map((t) =>
          button(
            t.page,
            icon(t.done ? 'done' : 'target') +
              '<span><strong>' +
              t.name +
              '</strong><small>' +
              t.text +
              '</small><em>' +
              t.value +
              '</em></span>' +
              icon('next'),
            'pick-row objective-row ' + (t.done ? 'complete' : ''),
          ),
        )
        .join('') +
      tip(
        'Авторитет 0, влияние Братства 100, потеря столицы или три недели мятежа завершают правление.',
        'warn',
      )
  } else if (page === 'story') {
    const pending = people.filter((k) => s.quests[k] === 'active')
    const done = people.filter((k) => s.quests[k] === 'done')
    const extra = done.filter((k) => personal(s, k).unlocked && !personal(s, k).resolved)
    const active = pending.length + extra.filter((k) => personal(s, k).accepted).length
    body =
      promise(s) +
      head('Личные просьбы', tag('В работе · ' + active)) +
      (!pending.length && !extra.length
        ? tip('Новые собеседники отмечены знаком «!». Выберите человека в списке двора.', 'talk')
        : '') +
      pending
        .map((k) => {
          const story = stories[k],
            r = story.ready(s)
          return card(
            kicker(person[k].name) +
              head(story.name) +
              text(story.task) +
              (story.hint ? sub(story.hint) : '') +
              (!r ? questRoute(k) : ready('Можно дать ответ')) +
              nav('talk:' + k, 'Встретиться · ' + person[k].name, 'talk', r ? 'main' : ''),
          )
        })
        .join('') +
      extra
        .map((k) => {
          const p = personal(s, k)
          return card(
            kicker(person[k].name + ' · ' + (p.accepted ? 'Личное дело' : 'Новое дело')) +
              head(p.c.name) +
              text(p.c.task) +
              (p.ready ? ready('Можно дать ответ') : p.accepted ? link(p.c.route, 'Перейти к делу') : '') +
              nav(
                'talk:' + k,
                'Встретиться · ' + person[k].name,
                'talk',
                !p.accepted || p.ready ? 'main' : '',
              ),
          )
        })
        .join('') +
      nav('people', 'Окружение', 'people') +
      (done.length
        ? head('Завершённые дела') +
          done
            .map((k) => {
              const p = personal(s, k)
              return card(
                kicker(person[k].name) +
                  head(stories[k].name) +
                  sub(stories[k].replies[Number(s.choices[k])]?.label || 'Завершено') +
                  (p.resolved
                    ? head(p.c.name) + sub(p.reply!.label) + (p.perk ? ready(p.perk) : '')
                    : !p.unlocked
                      ? link(
                          'talk:' + k,
                          s.relations[k] < requiredTrust
                            ? 'Нужно доверие · ' + s.relations[k] + ' / ' + requiredTrust
                            : 'Новая встреча через неделю',
                          'talk',
                        )
                      : ''),
              )
            })
            .join('')
        : '')
  } else if (page === 'legacy') {
    const rewards = legacy(s)
    const total = rewards.filter((r) => r.date).length
    body =
      head('Наследие короны', tag(total + ' / ' + rewards.length)) +
      meter(total, 'honey', rewards.length) +
      sub(
        'Награды записываются в конце недели и остаются в этой партии. Их можно получить и после победы. Для прохождения кампании они не нужны.',
      ) +
      rewards
        .map((r) =>
          button(
            r.page,
            icon(r.icon) +
              '<span><strong>' +
              r.name +
              '</strong><small>' +
              r.task +
              '</small>' +
              (r.date ? '<em>' + dateOf(r.date) + '</em>' : '') +
              '</span>' +
              icon(r.date ? 'done' : 'next'),
            'pick-row objective-row ' + (r.date ? 'complete' : ''),
          ),
        )
        .join('')
  } else {
    body =
      head('Хроника правления') +
      (s.report ? link('report', 'Итоги прошлой недели', 'news') : '') +
      '<div class="timeline">' +
      s.journal
        .map(
          (m, i) =>
            (!i || m.week !== s.journal[i - 1].week ? kicker(dateOf(m.week)) : '') +
            '<p>' +
            esc(m.text) +
            '</p>',
        )
        .join('') +
      '</div>'
  }
  return drawer('journal', body, {
    tabs: tab(page, [
      ['journal', 'Цели'],
      ['story', 'Мои дела'],
      ['history', 'Летопись'],
      ['legacy', 'Наследие'],
    ]),
  })
}
export function district(s: State) {
  const scene = s.hero.scene
  const dots = quarters
    .map((q) =>
      button(
        'look:' + q.id,
        icon(q.icon),
        'hotspot',
        q.name,
        false,
        'style="left:' + ((q.x - q.y + 48) / 96) * 100 + '%;top:' + ((q.x + q.y + 5) / 96) * 100 + '%"',
      ),
    )
    .join('')
  const marker =
    scene === 'capital'
      ? '<i class="here" style="left:' +
        ((s.hero.x - s.hero.y + 48) / 96) * 100 +
        '%;top:' +
        ((s.hero.x + s.hero.y + 5) / 96) * 100 +
        '%"></i>'
      : ''
  const land = import.meta.env.BASE_URL + 'land/capital-' + season(s) + '.webp'
  return drawer(
    'district',
    '<div class="district-map" style="background-image:url(' +
      land +
      ')">' +
      dots +
      marker +
      '</div>' +
      head(place[scene], tag('Вы здесь')) +
      (scene === 'capital'
        ? nav('center', 'К правителю', 'locate', 'main')
        : nav('travel:capital', 'Вернуться в столицу', 'home', 'main')) +
      sub('Глаз открывает вид на район. Стрелка ведёт правителя туда по улицам.') +
      '<div class="rows">' +
      quarters
        .map(
          (q) =>
            '<div class="destination">' +
            icon(q.icon) +
            '<strong>' +
            q.name +
            '</strong>' +
            button('look:' + q.id, icon('eye'), 'square', 'Осмотреть · ' + q.name) +
            button('walk:' + q.id, icon('right'), 'square', 'Идти · ' + q.name) +
            '</div>',
        )
        .join('') +
      '</div>' +
      line('Во дворце') +
      row(nav('travel:hall', 'Тронный зал', 'crown'), nav('travel:archive', 'Архив', 'book')) +
      link('world', stamp('crown') + ' Отправиться за границу', 'map'),
  )
}
