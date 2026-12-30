import './base.css'
import './ui/common.css'
import './ui/hud.css'
import { initOffline, prepareOffline } from './offline'
import { score } from './audio'
import { building, place } from './content/catalog'
import { isDistrict, restoration } from './content/works'
import { leads } from './content/stories'
import { eventById } from './content/events'
import { preferences as prefs, syncSettings, type Preferences } from './settings'
import { execute } from './sim/actions'
import { goodsText, newGame, safeName, wars } from './sim/core'
import { plan } from './sim/economy'
import {
  nations,
  people,
  type Difficulty,
  type Kind,
  type Move,
  type Nation,
  type Person,
  type Plan,
  type Point,
  type Scene,
  type Sex,
  type Site,
  type State,
} from './sim/model'
import {
  AutoSaveSession,
  decode,
  encode,
  keyFor,
  MAX_SAVE_BYTES,
  readSlot,
  writeSlot,
  type Slot,
} from './sim/save'
import {
  areaFor,
  arrivals,
  buildingAt,
  center,
  deposits,
  distance,
  grid,
  inside,
  outdoor,
  perimeter,
  point,
  quarters,
  siteAt,
  sites,
  suggest,
  whereabouts,
} from './sim/world'
import { hud } from './ui/hud'
import { confirmMove, eventReply, loading, notice } from './ui/story'
import { confirmDialog, slotLabel } from './ui/system'
import { createScreen, initialChoice, titleScreen, type Creation } from './ui/title'
import { windowContent } from './ui/windows'
import { groundId, images, type Textures } from './view/assets'
import { MapView } from './view/map'

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const stage = el('stage'),
  front = el('front'),
  panel = el('panel'),
  modal = el('modal')
const canvas = el<HTMLCanvasElement>('game')
let state: State | undefined
let preview: Plan | undefined
let texture: Textures | undefined
let sceneAsset = ''
let choice: Creation | undefined
let page = '',
  reply = '',
  overlay = '',
  pending: State | undefined
let busy = false,
  folded = false,
  storageWarning = false
let autosave = new AutoSaveSession(),
  stale = false
let lastFocus: HTMLElement | null = null
let previousPage = ''
let fileInput: HTMLInputElement | undefined

const map = new MapView(canvas, {
  click: (target, p) => {
    if (!state || page || overlay || busy) return
    if (map.tool) {
      aimTool(p)
      return
    }
    if (target === 'hero') {
      show('kingdom')
      return
    }
    if (target) {
      void handle(target)
      return
    }
    const npc = people.find((id) => {
      const l = whereabouts(state!, id)
      return l.scene === state!.hero.scene && distance(l, p) < 0.6
    })
    if (npc) {
      void meet(npc)
      return
    }
    const site = siteAt(state.hero.scene, p)
    if (site) {
      void approach(site)
      return
    }
    const b = state.hero.scene === 'capital' ? buildingAt(state, p) : undefined
    if (b) {
      show('facility:' + b.id)
      return
    }
    map.go([p])
  },
  moved: () => save(),
  fail: (reason) => notice(reason, true),
})
const ended = () => state && (state.mode === 'lost' || state.mode === 'won')
function warnConflict() {
  if (!stale)
    notice(
      'В другой вкладке изменилась партия. Автосохранение здесь приостановлено. Запишите игру в ручной слот.',
      true,
    )
  stale = true
}
function save(slot: Slot = 'auto', replace = false) {
  if (!state) return false
  const result =
    slot === 'auto' ? autosave.save(state, replace) : writeSlot(state, slot) ? 'ok' : 'unavailable'
  if (result === 'conflict') {
    warnConflict()
    return false
  }
  const ok = result === 'ok'
  if (!ok && (!storageWarning || slot !== 'auto')) {
    notice('Не удалось сохранить в браузере. Экспортируйте партию в файл через меню.', true)
    storageWarning = true
  }
  return ok
}
function focusFirst(root: HTMLElement) {
  const node = root.querySelector<HTMLElement>('.scroller,button:not([disabled])')
  if (node?.classList.contains('scroller')) node.tabIndex = -1
  node?.focus({ preventScroll: true })
}
function lock() {
  const covered = !!page || !!overlay || busy
  front.inert = covered
  canvas.inert = covered
  panel.inert = !!overlay || busy
  map.blockInput(covered)
}
function content(html: string, preserve = false) {
  const pos = preserve ? panel.querySelector('.scroller')?.scrollTop || 0 : 0
  const id = preserve ? (document.activeElement as HTMLElement)?.dataset?.do : ''
  panel.innerHTML = html
  lock()
  if (html) {
    if (preserve) panel.classList.add('refresh')
    else panel.classList.remove('refresh')
    const area = panel.querySelector('.scroller')
    if (area) area.scrollTop = pos
    const node =
      id &&
      Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-do]')).find(
        (a) => a.dataset.do === id && !a.disabled,
      )
    if (node) node.focus({ preventScroll: true })
    else focusFirst(panel)
  } else if (!overlay && !busy) {
    if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true })
    else if (state) canvas.focus({ preventScroll: true })
  }
}
function dialog(html: string) {
  if (html)
    el('notices')
      .querySelectorAll('.toast:not(.error)')
      .forEach((node) => node.remove())
  overlay = html
  modal.innerHTML = html
  lock()
  if (html) focusFirst(modal)
  else if (page) focusFirst(panel)
}
function show(next = '', said = '', preserve = false) {
  if (overlay) dialog('')
  if (page !== next)
    el('notices')
      .querySelectorAll('.toast:not(.error)')
      .forEach((node) => node.remove())
  if (!next && ended()) next = 'end'
  if (!page && next) lastFocus = document.activeElement as HTMLElement
  previousPage = page
  page = next
  reply = said
  const html = next ? windowContent(next, said, state, preview, stale) : ''
  if (next && !html) page = ''
  content(html, preserve)
}
function paintFront() {
  front.innerHTML =
    state && preview
      ? hud(state, preview, map.tool, folded)
      : choice
        ? createScreen(choice)
        : titleScreen(!!readSlot('auto'))
}
function title(create = false) {
  map.remove()
  state = undefined
  preview = undefined
  texture = undefined
  sceneAsset = ''
  overlay = ''
  modal.innerHTML = ''
  page = ''
  reply = ''
  folded = false
  pending = undefined
  score.scene('crown', false)
  document.body.classList.add('in-menu')
  choice = create ? initialChoice() : undefined
  paintFront()
  content('')
  el('notices').replaceChildren()
}
function syncSound() {
  const outdoors = !!state && outdoor(state.hero.scene)
  score.scene(
    state && (wars(state).length || state.cult >= 75 || state.mode === 'lost') ? 'embers' : 'crown',
    outdoors,
  )
  score.sync()
}
async function bind(next: State, reset = false) {
  const id = groundId(next) + '/' + next.hero.sex
  if (!texture || id !== sceneAsset) {
    busy = true
    lock()
    const timeout = setTimeout(() => {
      modal.innerHTML = loading()
    }, 165)
    try {
      texture = await images(next)
      sceneAsset = id
    } catch {
      notice('Не удалось открыть локацию. Проверьте сеть и повторите попытку.', true)
      return false
    } finally {
      clearTimeout(timeout)
      modal.innerHTML = overlay
      busy = false
      lock()
    }
  }
  if (reset) map.setTool(null)
  state = next
  preview = plan(next)
  map.assign(next, texture, preview, reset)
  choice = undefined
  document.body.classList.remove('in-menu')
  paintFront()
  syncSound()
  return true
}
async function launch(s: State) {
  const guard = new AutoSaveSession()
  if (!(await bind(s, true))) return
  folded = false
  map.cancel()
  autosave = guard
  stale = false
  storageWarning = false
  save('auto', true)
  paintFront()
  show(ended() ? 'end' : s.event ? 'event' : '')
  score.cue('bell')
}
async function travel(scene: Scene, announce = true) {
  const s = state
  if (!s) return false
  if (s.hero.scene === scene) {
    show()
    return true
  }
  if (nations.includes(scene as Nation) && s.nations[scene as Nation].status === 'war') {
    notice('Граница закрыта до заключения мира.', true)
    return false
  }
  const next = structuredClone(s)
  Object.assign(next.hero, arrivals[scene], { scene, dir: scene === 'capital' ? 0 : 6 })
  if (!next.visits.includes(scene)) next.visits.push(scene)
  if (!(await bind(next, true))) return false
  show()
  if (announce) notice(place[scene])
  save()
  score.cue('paper')
  return true
}
async function meet(id: Person) {
  const s = state
  if (!s) return
  const l = whereabouts(s, id)
  if (!(await travel(l.scene, false))) return
  map.setTool(null)
  const near = perimeter({ ...l, w: 1, h: 1 })
  map.go(near, () => show('conversation:' + id), l)
}
async function approach(a: Site) {
  const s = state
  if (!s) return
  show()
  const face = center(a)
  const scene = s.hero.scene
  map.go(
    a.door ? [a.door] : perimeter(a),
    () => {
      const doors: Record<string, Scene> = {
        palace: 'hall',
        upstairs: 'archive',
        downstairs: 'hall',
        exit: 'capital',
        return: 'capital',
      }
      if (doors[a.id]) {
        void travel(doors[a.id])
        return
      }
      const routes: Record<string, string> = {
        market: 'market',
        council: 'council',
        throne: 'council',
        chapel: 'cult',
        barracks: 'army',
        gate: 'world',
        fountain: 'kingdom',
        abroadMarket: 'market',
      }
      if (isDistrict(a.id) && a.id !== 'ruins') show('works:' + a.id)
      else if (routes[a.id]) show(routes[a.id])
      else if (nations.includes(scene as Nation)) show('nation:' + scene)
      else show('inspect:' + a.id)
    },
    face,
  )
}
async function goToSite(id: string) {
  const scene = leads[id]?.scene || state!.hero.scene
  if (!(await travel(scene, false))) return
  const target = sites(scene).find((a) => a.id === id)
  if (target) await approach(target)
}
function nearby() {
  if (!state) return
  const hero = state.hero
  const list = people
    .map((id) => ({ id, p: whereabouts(state!, id) }))
    .filter((a) => a.p.scene === hero.scene)
    .sort((a, b) => distance(a.p, hero) - distance(b.p, hero))
  const close = list[0]
  const places = sites(hero.scene)
    .map((a) => ({ a, d: Math.min(...perimeter(a).map((k) => distance(hero, k))) }))
    .sort((a, b) => a.d - b.d)
  if (close && distance(close.p, hero) < 2.5) void meet(close.id)
  else if (places.length && places[0].d < 2.7) void approach(places[0].a)
  else if (close) void meet(close.id)
  else show('district')
}
async function placeBuilding(k: Kind | 'track', at?: Point) {
  if (!state) return
  const p = at || (k === 'track' ? point(33, 16) : suggest(state, k))
  if (!p) {
    notice('Свободный участок не найден.', true)
    return
  }
  if (!(await travel('capital', false))) return
  map.setTool({ kind: k, pos: grid(p) })
  map.look(k === 'track' ? p : center(areaFor(k, p)), -40, k === 'track' ? 0.93 : 0.82)
  paintFront()
  if (k !== 'track') notice(building[k].desc)
}
function aimTool(p: Point) {
  const tool = map.tool
  if (!tool) return
  const k = tool.kind
  let loc = p
  if (k === 'coal' || k === 'ore') loc = deposits.find((d) => inside(d, p)) || p
  else if (k !== 'track') {
    const size = building[k].size
    const half = Math.floor((size - 1) / 2)
    loc = point(p.x - half, p.y - half)
  }
  map.setTool({ kind: k, pos: grid(loc) })
  paintFront()
}
async function quarter(id: string, walk: boolean) {
  const district = quarters.find((d) => d.id === id)
  if (!district || !(await travel('capital', false))) return
  if (!walk) {
    map.look(district, -80, district.id === 'royal' ? 0.75 : 0.62)
    return
  }
  const options = [point(district.x, district.y), ...perimeter({ ...district, w: 1, h: 1 })]
  map.go(options, () => notice(district.name))
}

async function move(m: Move) {
  if (!state) return
  const before = state
  const previous = page
  const result = execute(before, m)
  if (!result.ok) {
    notice(result.reason, true)
    return
  }
  if (!(await bind(result.state))) return
  el('notices')
    .querySelectorAll('.toast:not(.error)')
    .forEach((node) => node.remove())
  if (overlay) dialog('')
  const s = result.state
  save()
  if (ended()) {
    score.cue('bell')
    show('end')
    return
  }
  const msg = result.message
  if (m.type === 'next') {
    score.cue(s.week % 4 === 0 ? 'bell' : 'paper')
    if (s.report?.message.length) show('report:auto')
    else if (s.event) show('event')
    else {
      show()
      notice(dateMessage(s))
    }
    return
  }
  if (m.type === 'decision') {
    const e = eventById(before.event!.id)!
    const selected = e.choices[m.option]
    show()
    dialog(eventReply(e.title, selected.result, goodsText(selected.effect), e.scene))
    score.cue('paper')
    return
  }
  if (m.type === 'battle') {
    show()
    dialog(eventReply(s.progress.victories > before.progress.victories ? 'Победа' : 'Поражение', msg, '', 5))
    score.cue('bell')
    return
  }
  if (m.type === 'restore') {
    const project = restoration[m.project]
    const lot = sites('capital').find((a) => a.id === project.site)!
    score.cue('hammer')
    if (s.hero.scene === 'capital') {
      show()
      map.look(center(lot), -78, 0.87, 'site:' + lot.id)
    } else show('works:' + lot.id)
    notice(msg)
    return
  }
  if (m.type === 'build') {
    map.setTool(null)
    paintFront()
    show()
    score.cue('hammer')
    notice(msg)
    return
  }
  if (m.type === 'track') {
    score.cue('hammer')
    notice(result.description)
    return
  }
  if (m.type === 'search') {
    show(page)
    score.cue('paper')
    return
  }
  if (
    m.type === 'visit' ||
    m.type === 'quest' ||
    m.type === 'finish' ||
    m.type === 'gift' ||
    m.type === 'hear' ||
    m.type === 'resolve'
  ) {
    const said =
      m.type === 'visit' || m.type === 'finish' || m.type === 'resolve'
        ? msg.slice(msg.indexOf(' · ') + 3)
        : m.type === 'gift'
          ? reply
          : ''
    show('conversation:' + m.person, said)
    if (m.type === 'gift' || m.type === 'quest' || m.type === 'hear') {
      const response = document.createElement('small')
      response.setAttribute('role', 'status')
      response.className = 'dialogue-note'
      response.textContent = m.type === 'gift' ? 'Подарок вручён' : msg
      panel.querySelector('.dialogue-profile>div')?.append(response)
    }
    score.cue(m.type === 'gift' ? 'coins' : 'paper')
    return
  }
  if (m.type === 'continue') {
    show()
    return
  }
  if (m.type === 'guide') folded = false
  if (m.type === 'trade') score.cue('coins')
  else if (m.type === 'rail' || m.type === 'upgrade' || m.type === 'demolish') score.cue('hammer')
  else score.cue('paper')
  if (m.type === 'demolish') show('production')
  else if (m.type === 'diplomacy' && m.action === 'defect') show('people')
  else if (m.type === 'diplomacy' && m.action === 'declare') show('nation:' + m.nation)
  else if (m.type === 'trial') {
    show()
    dialog(eventReply(result.title, msg, '', 3))
  } else if (m.type === 'tax') show('taxes', '', true)
  else show(previous, '', true)
  if (m.type !== 'trial') notice(msg)
}
function dateMessage(s: State) {
  const r = s.report
  if (!r) return 'Неделя завершена'
  return 'Неделя завершена · ' + goodsText({ gold: r.net.gold, food: r.net.food, steel: r.net.steel })
}
function nextWeek() {
  if (state?.event) {
    show('event')
    return
  }
  if (prefs.confirmWeek || (preview && Object.keys(preview.deficits).length)) show('forecast')
  else void move({ type: 'next' })
}
function exportGame() {
  const s = state || readSlot('auto')?.state
  if (!s) {
    notice('Сначала начните партию.', true)
    return
  }
  const url = URL.createObjectURL(new Blob([encode(s)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'Kaliostro-' + (s.week + 1) + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 20000)
}
function importGame() {
  if (!fileInput) {
    fileInput = document.createElement('input')
    fileInput.type = 'file'
    fileInput.accept = '.json,application/json'
    fileInput.onchange = async () => {
      const file = fileInput?.files?.[0]
      if (!file) return
      try {
        if (file.size > MAX_SAVE_BYTES) throw new Error('Размер файла превышает 1 МБ.')
        const snapshot = decode(await file.text())
        pending = snapshot.state
        dialog(
          confirmDialog(
            'Открыть сохранение?',
            safeName(pending.hero.name) +
              ' · неделя ' +
              (pending.week + 1) +
              '. Текущее автосохранение будет заменено.',
            'openFile',
            'Загрузить',
          ),
        )
      } catch (e) {
        notice(e instanceof Error ? e.message : 'Файл не удалось прочитать.', true)
      }
    }
  }
  fileInput.value = ''
  fileInput.click()
}
function startNew() {
  const c = choice || initialChoice()
  const seed = crypto.getRandomValues(new Uint32Array(1))[0]
  return launch(newGame(c.sex, c.name, c.difficulty, seed, c.guide))
}
function escaped() {
  if (overlay) {
    pending = undefined
    dialog('')
    return
  }
  if (page) {
    if (page === 'end') return
    if (ended()) {
      show('end')
      return
    }
    if (['saves', 'settings', 'help'].includes(page) && state && previousPage === 'pause') show('pause')
    else show()
  } else if (state) {
    if (map.tool) {
      map.setTool(null)
      paintFront()
    } else show('pause')
  } else if (choice) title()
}
function storeChoice() {
  if (!choice) return
  const field = el<HTMLInputElement>('ruler-name')
  if (field) choice.name = field.value
  const toggle = el<HTMLInputElement>('guide-choice')
  if (toggle) choice.guide = toggle.checked
}
function settingChange(key: keyof Preferences, value: boolean | number | string) {
  Object.assign(prefs, { [key]: value })
  syncSettings()
  score.unlock()
  syncSound()
  if (['quality', 'motion', 'names', 'large'].includes(key)) map.resize()
}
async function handle(command: string) {
  if (busy) return
  if (command.startsWith('act|') || command.startsWith('ask|')) {
    if (!state) return
    const m = JSON.parse(command.slice(4)) as Move
    if (command.startsWith('ask|')) dialog(confirmMove(state, m))
    else await move(m)
    return
  }
  const [type, arg] = command.split(':')
  switch (type) {
    case 'title':
      title()
      return
    case 'new':
      title(true)
      return
    case 'sex':
    case 'difficulty':
      storeChoice()
      if (!choice) return
      if (type === 'sex') choice.sex = arg as Sex
      else choice.difficulty = arg as Difficulty
      {
        const top = front.querySelector('.choice-sheet')?.scrollTop || 0
        paintFront()
        const sheet = front.querySelector('.choice-sheet')
        if (sheet) sheet.scrollTop = top
        front.querySelector<HTMLElement>('[data-do="' + command + '"]')?.focus({ preventScroll: true })
      }
      return
    case 'start':
      storeChoice()
      if (readSlot('auto'))
        dialog(
          confirmDialog(
            'Начать новое правление?',
            'Новая партия заменит автосохранение. Ручные слоты останутся на месте.',
            'begin',
            'Начать',
          ),
        )
      else await startNew()
      return
    case 'begin':
      await startNew()
      return
    case 'resume':
    case 'load':
    case 'restore': {
      const slot = (arg || 'auto') as Slot
      const snapshot = readSlot(slot)
      if (!snapshot) {
        notice('Нет доступной копии. Попробуйте другой слот.', true)
        return
      }
      if (type === 'load' && (state || (slot !== 'auto' && readSlot('auto')))) {
        dialog(
          confirmDialog(
            'Загрузить партию?',
            slotLabel(slot) + ' · ' + snapshot.state.hero.name + '. Текущая партия будет заменена.',
            'restore:' + slot,
            'Загрузить',
          ),
        )
        return
      }
      await launch(snapshot.state)
      return
    }
    case 'save':
    case 'overwrite': {
      const slot = arg as Slot
      if (type === 'save' && readSlot(slot)) {
        dialog(
          confirmDialog(
            'Заменить запись?',
            slotLabel(slot) + ' уже занят. Записанная в нём партия будет заменена.',
            'overwrite:' + slot,
            'Записать',
            true,
          ),
        )
        return
      }
      if (save(slot)) {
        show('saves', '', true)
        notice('Партия сохранена · ' + slotLabel(slot))
      }
      return
    }
    case 'import':
      importGame()
      return
    case 'export':
      exportGame()
      return
    case 'openFile':
      if (pending) {
        await launch(pending)
        pending = undefined
      }
      return
    case 'offline':
      await prepareOffline()
      return
    case 'quality':
      settingChange('quality', arg)
      show('settings', '', true)
      return
    case 'mute':
      settingChange('sound', !prefs.sound)
      paintFront()
      if (page) show(page, reply, true)
      return
    case 'full':
      try {
        if (document.fullscreenElement) await document.exitFullscreen()
        else await document.documentElement.requestFullscreen()
        if (page === 'settings') show(page, '', true)
      } catch {
        notice('Браузер не поддерживает этот режим.', true)
      }
      return
    case 'settings':
    case 'saves':
    case 'help':
      show(type)
      return
    case 'close-modal':
      pending = undefined
      dialog('')
      return
    case 'dismiss':
      if (overlay) dialog('')
      else show()
      return
    case 'leave':
      if (save()) title()
      else
        dialog(
          confirmDialog(
            'Выйти без сохранения?',
            stale
              ? 'Автосохранение изменилось в другой вкладке. Запишите местную партию в свободный ручной слот или экспортируйте её.'
              : 'Браузер не смог записать партию. Сохраните файл через «Экспорт».',
            'title',
            'Выйти',
            true,
          ),
        )
      return
  }
  if (!state) return
  if (ended()) {
    show('end')
    return
  }
  switch (type) {
    case 'cancel':
      map.setTool(null)
      paintFront()
      return
    case 'center':
      show()
      map.center()
      return
    case 'zoomIn':
      map.zoom(1.23)
      return
    case 'zoomOut':
      map.zoom(1 / 1.23)
      return
    case 'hint':
      folded = !folded
      paintFront()
      return
    case 'talk':
      await meet(arg as Person)
      return
    case 'lead':
    case 'site':
      await goToSite(arg)
      return
    case 'travel':
      await travel(arg as Scene)
      return
    case 'return':
      await travel(state.hero.scene === 'archive' ? 'hall' : 'capital')
      return
    case 'look':
    case 'walk':
      await quarter(arg, type === 'walk')
      return
    case 'deposit': {
      const d = deposits[Number(arg)]
      await placeBuilding(d.kind, d)
      return
    }
    case 'place':
      await placeBuilding(arg as Kind | 'track')
      return
    case 'suggest':
      if (map.tool) await placeBuilding(map.tool.kind)
      return
    case 'zoomSite': {
      const location = sites('capital').find((a) => a.id === arg)
      if (location && (await travel('capital', false))) map.look(center(location), -78, 0.87, 'site:' + arg)
      return
    }
    case 'show': {
      const b = state.buildings.find((b) => b.id === Number(arg))
      if (b && (await travel('capital', false))) map.look(center(b), -54, 0.85, 'facility:' + b.id)
      return
    }
    case 'next':
      nextWeek()
      return
    default:
      show(command)
  }
}
function respond(id: string) {
  handle(id).catch((error) => {
    console.error('Не удалось выполнить действие', error)
    notice('Действие не выполнено. Повторите попытку.', true)
  })
}

stage.addEventListener('click', (e) => {
  const target = (e.target as Element).closest<HTMLElement>('[data-do]')
  if (!target || target.hasAttribute('disabled') || busy) return
  const id = target.dataset.do!
  score.unlock()
  if (!id.startsWith('act|') && id !== 'mute') score.cue('click')
  respond(id)
})
stage.addEventListener('input', (e) => {
  const node = e.target as HTMLInputElement
  const k = node.dataset.setting as keyof Preferences
  if (k) {
    if (node.type === 'range') {
      const val = Number(node.value)
      node.nextElementSibling!.textContent = val + '%'
      settingChange(k, val)
    } else settingChange(k, node.checked)
  } else storeChoice()
})
window.addEventListener('keydown', (e) => {
  if (busy || e.metaKey || e.ctrlKey || e.altKey) return
  if (!e.repeat) score.unlock()
  if (e.code === 'Escape') {
    e.preventDefault()
    if (!e.repeat) escaped()
    return
  }
  if (e.code === 'Tab' && (page || overlay)) {
    const root = overlay ? modal : panel
    const items = Array.from(
      root.querySelectorAll<HTMLElement>('button:not(:disabled),input,summary'),
    ).filter((x) => x.getClientRects().length)
    if (!items.length) {
      e.preventDefault()
      return
    }
    const current = items.indexOf(document.activeElement as HTMLElement)
    if (e.shiftKey && current <= 0) {
      items[items.length - 1].focus()
      e.preventDefault()
    } else if (!e.shiftKey && current === items.length - 1) {
      items[0].focus()
      e.preventDefault()
    }
    return
  }
  if ((e.target as HTMLElement).tagName === 'INPUT') {
    if (choice && e.code === 'Enter') respond('start')
    return
  }
  if (!state || page || overlay) return
  if (map.key(e.code, true)) {
    e.preventDefault()
    return
  }
  if (['Equal', 'NumpadAdd', 'Minus', 'NumpadSubtract'].includes(e.code)) {
    e.preventDefault()
    map.zoom(['Equal', 'NumpadAdd'].includes(e.code) ? 1.17 : 1 / 1.17)
    return
  }
  if (e.repeat || map.tool) return
  if (e.code === 'Space' && (e.target as HTMLElement).closest('button:focus-visible')) return
  const shortcut: Record<string, string> = {
    KeyC: 'center',
    KeyB: 'build',
    KeyJ: 'journal',
    KeyM: 'world',
    Space: 'next',
  }
  if (shortcut[e.code]) {
    e.preventDefault()
    respond(shortcut[e.code])
  } else if (e.code === 'KeyE') {
    e.preventDefault()
    nearby()
  }
})
window.addEventListener('keyup', (e) => map.key(e.code, false))
document.addEventListener('pointerdown', () => score.unlock(), { passive: true })
document.addEventListener('visibilitychange', () => {
  syncSound()
  if (document.hidden && state) save()
})
window.addEventListener('storage', (e) => {
  if (e.key !== null && e.key !== keyFor('auto')) return
  if (state && autosave.diverged()) {
    warnConflict()
    if (page === 'saves' && !overlay) show('saves', '', true)
  }
  if (!state && !choice && !page) paintFront()
})
window.addEventListener('pagehide', () => {
  if (state) save()
})

syncSettings()
el('boot').remove()
stage.hidden = false
title()
initOffline()
