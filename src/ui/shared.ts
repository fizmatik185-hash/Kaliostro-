import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ArrowDown,
  ArrowUp,
  BookOpen,
  BookMarked,
  BrickWall,
  Building2,
  Backpack,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Church,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  Coins,
  Compass,
  Crown,
  Download,
  Ellipsis,
  Eye,
  Feather,
  FilePlus2,
  Flag,
  Flame,
  FolderOpen,
  Factory,
  FileDown,
  FileUp,
  Gavel,
  Gem,
  Globe2,
  Handshake,
  Hammer,
  HandCoins,
  Heart,
  Hourglass,
  House,
  Info,
  Landmark,
  Layers,
  LocateFixed,
  LockKeyhole,
  LogOut,
  Map,
  MapPin,
  Maximize,
  Menu,
  MessageCircle,
  Minus,
  Mountain,
  Moon,
  Newspaper,
  PackageOpen,
  Pause,
  Pickaxe,
  Play,
  Plus,
  Route,
  Scale,
  ScrollText,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Ship,
  ShoppingBag,
  SlidersHorizontal,
  Snowflake,
  Star,
  Sun,
  Sunrise,
  Swords,
  Target,
  Tent,
  Trash2,
  TreePine,
  Trees,
  TriangleAlert,
  Truck,
  Undo2,
  UsersRound,
  UserRound,
  UserRoundCheck,
  Volume2,
  VolumeX,
  Warehouse,
  Wheat,
  X,
  Zap,
  Leaf,
  Flower2,
  TrainFront,
  Waypoints,
  Move,
  Clock3,
  Save,
  Milestone,
  BookKey,
  PanelLeft,
  type IconNode,
} from 'lucide'
import { resource } from '../content/catalog'
import { sign } from '../sim/core'
import { goods, type Cost, type Good } from '../sim/model'
import { artUrl } from '../view/assets'
import { sprites } from '../view/sprites'
import { projectArt } from '../view/projects'

const glyphs: Record<string, IconNode> = {
  pulse: Activity,
  left: ArrowLeft,
  right: ArrowRight,
  leave: ArrowUpRight,
  down: ArrowDown,
  up: ArrowUp,
  book: BookOpen,
  journal: BookMarked,
  wall: BrickWall,
  town: Building2,
  bag: Backpack,
  chart: ChartNoAxesCombined,
  check: Check,
  expand: ChevronDown,
  fold: ChevronUp,
  back: ChevronLeft,
  next: ChevronRight,
  chapel: Church,
  alert: CircleAlert,
  done: CircleCheck,
  help: CircleHelp,
  coins: Coins,
  compass: Compass,
  crown: Crown,
  download: Download,
  more: Ellipsis,
  eye: Eye,
  feather: Feather,
  new: FilePlus2,
  flag: Flag,
  fire: Flame,
  load: FolderOpen,
  factory: Factory,
  export: FileDown,
  import: FileUp,
  law: Gavel,
  gem: Gem,
  world: Globe2,
  ally: Handshake,
  hammer: Hammer,
  tax: HandCoins,
  heart: Heart,
  time: Hourglass,
  home: House,
  info: Info,
  council: Landmark,
  layers: Layers,
  locate: LocateFixed,
  lock: LockKeyhole,
  exit: LogOut,
  map: Map,
  pin: MapPin,
  full: Maximize,
  menu: Menu,
  talk: MessageCircle,
  minus: Minus,
  mountain: Mountain,
  moon: Moon,
  news: Newspaper,
  stock: PackageOpen,
  pause: Pause,
  pick: Pickaxe,
  play: Play,
  plus: Plus,
  rail: Route,
  scales: Scale,
  scroll: ScrollText,
  search: Search,
  settings: Settings,
  shield: Shield,
  defence: ShieldCheck,
  ship: Ship,
  market: ShoppingBag,
  sliders: SlidersHorizontal,
  winter: Snowflake,
  star: Star,
  sun: Sun,
  rise: Sunrise,
  war: Swords,
  target: Target,
  tent: Tent,
  trash: Trash2,
  tree: TreePine,
  forest: Trees,
  warn: TriangleAlert,
  delivery: Truck,
  undo: Undo2,
  people: UsersRound,
  person: UserRound,
  friend: UserRoundCheck,
  sound: Volume2,
  mute: VolumeX,
  barn: Warehouse,
  wheat: Wheat,
  close: X,
  bolt: Zap,
  fall: Leaf,
  spring: Flower2,
  train: TrainFront,
  links: Waypoints,
  move: Move,
  clock: Clock3,
  save: Save,
  road: Milestone,
  hidden: BookKey,
  side: PanelLeft,
}
const icons: Record<string, string> = {}
export function icon(key: string) {
  if (icons[key]) return icons[key]
  const body = (glyphs[key] || glyphs.info)
    .map(
      ([tag, attrs]) =>
        '<' +
        tag +
        ' ' +
        Object.entries(attrs)
          .map(([k, v]) => k + '="' + v + '"')
          .join(' ') +
        '/>',
    )
    .join('')
  return (icons[key] =
    '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    body +
    '</svg>')
}
export const esc = (s: unknown): string =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  )
export const stamp = (key: string) => '<i class="item item-' + key + '" aria-hidden="true"></i>'
export const portrait = (i: number, cls = '') =>
  '<i class="portrait ' +
  cls +
  '" style="background-position:' +
  ((i % 4) * 100) / 3 +
  '% ' +
  Math.floor(i / 4) * 50 +
  '%" aria-hidden="true"></i>'
export function picture(id: string) {
  const cell = sprites[id]
  if (!cell) return '<i class="art ' + esc(id) + '"></i>'
  const [x, y, w, h] = cell
  const src = projectArt[id] ? ['works', 1008, 1008] : ['sprites', 2352, 2016]
  return (
    '<svg class="miniature" viewBox="' +
    [x, y, w, h].join(' ') +
    '" aria-hidden="true"><image width="' +
    src[1] +
    '" height="' +
    src[2] +
    '" href="' +
    artUrl(String(src[0])) +
    '"/></svg>'
  )
}
export const art = (index: number) =>
  '<div class="story-art" style="background-position:' +
  (index % 2) * 100 +
  '% ' +
  Math.floor(index / 2) * 50 +
  '%"></div>'
export function button(a: string, content: string, cls = '', label = '', disabled = false, extra = '') {
  return (
    '<button type="button" data-do="' +
    esc(a) +
    '" class="' +
    cls +
    '" ' +
    (label ? 'aria-label="' + esc(label) + '" title="' + esc(label) + '" ' : '') +
    (disabled ? 'disabled ' : '') +
    extra +
    '>' +
    content +
    '</button>'
  )
}
export const ib = (a: string, key: string, label: string, cls = '') =>
  button(a, icon(key), 'square ' + cls, label)
export const line = (text = '') =>
  '<div class="flourish"><i></i>' + (text ? '<span>' + text + '</span>' : '<b></b>') + '<i></i></div>'
export const costText = (cost: Cost, limit?: Cost) => {
  const parts = [...goods, 'seals' as const].filter((k) => cost[k])
  if (!parts.length) return ''
  return (
    '<span class="cost">' +
    parts
      .map(
        (k) =>
          '<span class="' +
          (limit && (limit[k] || 0) < cost[k]! ? 'poor' : '') +
          '" title="' +
          (k === 'seals' ? 'Печати' : resource[k]) +
          '">' +
          stamp(k) +
          Math.abs(cost[k]!) +
          '</span>',
      )
      .join('') +
    '</span>'
  )
}
export const balance = (value: number, inverse = false) =>
  '<span class="delta ' +
  ((inverse ? -value : value) < 0 ? 'red' : value === 0 ? 'muted' : 'green') +
  '">' +
  sign(value) +
  '</span>'
export const stockLine = (key: Good, v: number) =>
  '<span class="stock-pair">' + stamp(key) + resource[key] + balance(v) + '</span>'
export const meter = (v: number, tint = 'honey', max = 100) =>
  '<div class="meter ' +
  tint +
  '"><b style="width:' +
  Math.max(0, Math.min(100, (100 * v) / max)) +
  '%"></b></div>'
export const seasonIcons = ['spring', 'sun', 'fall', 'winter']
export const panels: Record<string, [string, string]> = {
  kingdom: ['Королевство', 'crown'],
  treasury: ['Казна', 'coins'],
  market: ['Рынок', 'market'],
  build: ['Строительство', 'hammer'],
  production: ['Мануфактуры', 'factory'],
  council: ['Совет', 'council'],
  tech: ['Открытия', 'book'],
  cult: ['Братство Золы', 'fire'],
  army: ['Войско', 'shield'],
  world: ['Карта держав', 'map'],
  people: ['Окружение', 'people'],
  journal: ['Журнал', 'journal'],
  story: ['Мои дела', 'scroll'],
  history: ['Летопись', 'feather'],
  edict: ['Указы', 'feather'],
  help: ['Как играть', 'help'],
  pause: ['Игра на паузе', 'pause'],
  settings: ['Настройки', 'settings'],
  saves: ['Сохранения', 'save'],
  district: ['Карта владений', 'compass'],
  diplomacy: ['Дипломатия', 'ally'],
}
export const crest = (cls = '') => {
  const rays = Array.from(
    { length: 32 },
    (_, i) =>
      '<path transform="rotate(' +
      i * 11.25 +
      ' 70 70)" d="M68 42L70 ' +
      (i % 4 === 0 ? 2 : i % 2 === 0 ? 12 : 24) +
      ' 72 42 70 46Z"/>',
  ).join('')
  return (
    '<svg viewBox="0 0 140 140" class="crest ' +
    cls +
    '" aria-hidden="true" fill="currentColor"><g>' +
    rays +
    '</g><g fill="none" stroke="currentColor"><circle cx="70" cy="70" r="26" stroke-width="1.6"/><circle cx="70" cy="70" r="29" stroke-width=".75"/><path stroke-width=".6" stroke-dasharray="1 6.7" d="M70 31 A39 39 0 1 1 69.99 31"/></g><circle cx="70" cy="70" r="22" opacity=".08"/><path d="M53 62l9 7 8-13 8 13 9-7-5 15H58z M58 79H82V82H58Z"/><circle cx="70" cy="55" r="2"/><circle cx="53" cy="62" r="1.8"/><circle cx="87" cy="62" r="1.8"/></svg>'
  )
}
