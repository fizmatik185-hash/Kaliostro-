import type { Nation, Person, Plan, State } from '../sim/model'
import { sites } from '../sim/world'
import { type BlockId } from '../content/works'
import { leads } from '../content/stories'
import { circle, conversation, district, investigation, journal, neighborhood } from './court'
import {
  calendar,
  construction,
  facilityPage,
  market,
  network,
  production,
  taxes,
  treasury,
  works,
} from './economy'
import { army, battle, nationPage, world } from './foreign'
import { council, cult, kingdom, legislature, orders, school } from './government'
import { moreMenu } from './hud'
import { ending, event, forecast, report } from './story'
import { help, pause, saves, settings } from './system'

export function windowContent(page: string, reply: string, s?: State, p?: Plan, stale = false) {
  const [name, arg] = page.split(':')
  switch (name) {
    case 'saves':
      return saves(s, stale)
    case 'help':
      return help(s)
    case 'settings':
      return settings(s)
  }
  if (!s || !p) return ''
  switch (name) {
    case 'more':
      return moreMenu(s)
    case 'pause':
      return pause(s)
    case 'kingdom':
      return kingdom(s, p)
    case 'people':
      return circle(s)
    case 'journal':
    case 'story':
    case 'history':
    case 'legacy':
      return journal(s, name)
    case 'council':
      return council(s, p)
    case 'laws':
      return legislature(s)
    case 'edict':
      return orders(s)
    case 'tech':
      return school(s)
    case 'cult':
    case 'evidence':
    case 'trial':
      return cult(s, p, name)
    case 'market':
      return market(s)
    case 'treasury':
      return treasury(s, p)
    case 'taxes':
      return taxes(s, p)
    case 'calendar':
      return calendar(s, p)
    case 'build':
      return construction(s)
    case 'production':
      return production(s, p)
    case 'works':
      return works(s, arg as BlockId | undefined)
    case 'network':
      return network(s, p, arg)
    case 'facility':
      return facilityPage(s, p, Number(arg))
    case 'world':
      return world(s)
    case 'district':
      return district(s)
    case 'nation':
      return nationPage(s, arg as Nation)
    case 'army':
    case 'borders':
      return army(s, name)
    case 'battle':
      return battle(s, arg as Nation)
    case 'conversation':
      return conversation(s, arg as Person, reply)
    case 'inspect': {
      const a = sites(s.hero.scene).find((a) => a.id === arg)
      return a ? (leads[arg] ? investigation(s, a) : neighborhood(s, a)) : ''
    }
    case 'forecast':
      return forecast(s, p)
    case 'event':
      return event(s)
    case 'report':
      return report(s, arg === 'auto')
    case 'end':
      return ending(s)
    default:
      return ''
  }
}
