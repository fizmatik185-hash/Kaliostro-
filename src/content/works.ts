import { nations, type Cost, type Effect, type State } from '../sim/model'

export const lotsToRestore = ['home7', 'home17', 'ruins'] as const
export type BlockId = (typeof lotsToRestore)[number]
export const projects = ['bakery', 'mint', 'pier', 'foundry', 'school', 'citadel'] as const
export type Project = (typeof projects)[number]
export const derelict: Record<BlockId, { name: string; art: string; memo: string }> = {
  home7: {
    name: 'Пустошь у рынка',
    art: 'burnt',
    memo: 'После пожара на площади уцелела одна печь. Пекари просят вернуть её двору, а казначей хочет плавить в ней серебро.',
  },
  home17: {
    name: 'Старая таможня',
    art: 'oldPier',
    memo: 'Грузовой кран уцелел. Купцы просят дать им пристань, литейщики готовы поднимать им пушечные стволы.',
  },
  ruins: {
    name: 'Сгоревший монастырь',
    art: 'oldTower',
    memo: 'На холме над городом спорят о памяти погибших. Архивариус предлагает школу с обсерваторией, генерал требует укрепить западный рубеж.',
  },
}
type Work = {
  site: BlockId
  name: string
  benefit: string
  after: string
  cost: Cost
  effect: Effect
  requirement: string
  allowed: (s: State) => boolean
}
export const restoration: Record<Project, Work> = {
  bakery: {
    site: 'home7',
    name: 'Городская пекарня',
    benefit: 'На рационы уходит на 3 зерна меньше в неделю.',
    after: 'Марта сажает караваи на длинную лопату. На этот раз дверца печи не заперта.',
    cost: { gold: 54, wood: 11, steel: 2 },
    effect: { folk: 8, cult: -4 },
    requirement: 'Выполните просьбу Марты или откройте Хлебные дворы.',
    allowed: (s) => s.quests.baker === 'done' || s.laws.includes('bread'),
  },
  mint: {
    site: 'home7',
    name: 'Монетный двор',
    benefit: 'Казна получает 10 монет в неделю от чеканки.',
    after: 'Вместо хлеба утром из печи вынимают слитки. На первой новой монете выбита фамилия мастера.',
    cost: { gold: 70, wood: 7, steel: 5 },
    effect: { guild: 6, folk: -6, nobles: 4 },
    requirement: 'Нужно 50 авторитета и 45 поддержки знати.',
    allowed: (s) => s.authority >= 50 && s.factions.nobles >= 45,
  },
  pier: {
    site: 'home17',
    name: 'Торговая пристань',
    benefit: 'Каждый действующий торговый договор даёт ещё 5 монет и 1 зерно в неделю.',
    after: 'Купцы вывесили над складами флаги тех, кто открыл для нас порты.',
    cost: { gold: 68, wood: 14, steel: 3 },
    effect: { guild: 9, folk: 3 },
    requirement: 'Нужен хотя бы один торговый договор.',
    allowed: (s) => nations.some((n) => s.nations[n].trade),
  },
  foundry: {
    site: 'home17',
    name: 'Артиллерийские мастерские',
    benefit: 'Для пушки нужно 3 стали вместо 4. В каждой партии ружей на 1 ствол больше.',
    after: 'Мастера отладили единую форму. Брон на спор меняет замки у любых двух ружей.',
    cost: { gold: 68, wood: 8, steel: 6 },
    effect: { army: 3, nobles: 7, guild: -4 },
    requirement: 'Выплавьте 9 стали и постройте оружейную.',
    allowed: (s) => s.progress.steel >= 9 && s.buildings.some((b) => b.kind === 'arsenal'),
  },
  school: {
    site: 'ruins',
    name: 'Академия Солнца',
    benefit: 'Ещё одна печать с новой недели. Школы больше не требуют содержания.',
    after: 'Дети несут из дома табуреты. На первое занятие пришла половина города.',
    cost: { gold: 105, wood: 15, steel: 5 },
    effect: { authority: 7, guild: 9, nobles: -6 },
    requirement: 'Завершите суд над Братством и откройте две технологии.',
    allowed: (s) => !!s.trial && s.techs.length >= 2,
  },
  citadel: {
    site: 'ruins',
    name: 'Западная цитадель',
    benefit: 'Сила войска +8 и ещё +18 к обороне. Гарнизон потребует 4 монеты в неделю.',
    after: 'Теперь над горами зажигают сигнальные огни. На воротах крепости высекли имена погибших в пожаре.',
    cost: { gold: 94, wood: 14, steel: 9 },
    effect: { nobles: 8, folk: -5, authority: 4 },
    requirement: 'Закройте ячейку Ночной обители и наберите 24 солдата.',
    allowed: (s) => s.cells.includes('ruins') && s.army >= 24,
  },
}
export const isDistrict = (id: string): id is BlockId => lotsToRestore.includes(id as BlockId)
export const projectAt = (s: State, site: BlockId) =>
  projects.find((id) => restoration[id].site === site && s.choices['restore:' + site] === id)
export const built = (s: State, id: Project) => s.choices['restore:' + restoration[id].site] === id
export const recordWork = (s: State, id: Project) => {
  s.choices['restore:' + restoration[id].site] = id
}
