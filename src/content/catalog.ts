import {
  type Kind,
  type Cost,
  type Good,
  type Faction,
  type Difficulty,
  type Law,
  type Tech,
  type Nation,
  type Person,
  type Scene,
  type Tactic,
} from '../sim/model'

export const resource: Record<Good, string> = {
  gold: 'Казна',
  food: 'Зерно',
  wood: 'Дерево',
  ore: 'Руда',
  coal: 'Уголь',
  steel: 'Сталь',
  rifles: 'Ружья',
  cannons: 'Пушки',
}
export const faction: Record<Faction, string> = { folk: 'Горожане', guild: 'Цеха', nobles: 'Знать' }
export const difficulty: Record<Difficulty, { name: string; desc: string }> = {
  story: { name: 'Хроника', desc: 'Богатая казна, слабые соседи, четыре печати в неделю.' },
  normal: { name: 'Корона', desc: 'Три печати в неделю. На первую зиму придётся отложить зерно и уголь.' },
  hard: { name: 'Железо', desc: 'Меньше припасов, сильные враги и растущее влияние Братства.' },
}
export const seasonNames = ['Весна', 'Лето', 'Осень', 'Зима']
export const seasonText = [
  'Посевная. Поля дают первый урожай. Цены на зерно идут вниз.',
  'Длинный день. Урожай растёт, лесопилки заготавливают больше дерева.',
  'Жатва. Самое дешёвое зерно. До холодов стоит запасти уголь.',
  'Поля под снегом. Город тратит уголь на тепло, а войско берёт двойной паёк в поход.',
]
export const building: Record<
  Kind,
  { name: string; art: string; cost: Cost; size: number; upkeep: number; desc: string }
> = {
  coal: {
    name: 'Угольная шахта',
    art: 'coal',
    cost: { gold: 42, wood: 7 },
    size: 2,
    upkeep: 2,
    desc: 'Ставится на угольный пласт. Добывает 5 угля за неделю. Уголь нужен домнам и жилым домам зимой.',
  },
  ore: {
    name: 'Железный бур',
    art: 'ore',
    cost: { gold: 46, wood: 6, steel: 2 },
    size: 2,
    upkeep: 2,
    desc: 'Ставится на железную жилу. Добывает 4 руды за неделю. Соедините бур и шахту с плавильней.',
  },
  smelter: {
    name: 'Плавильня',
    art: 'smelter',
    cost: { gold: 65, wood: 10, steel: 2 },
    size: 2,
    upkeep: 3,
    desc: 'Выплавляет 3 стали из 3 руды и 2 угля. Нужны пути к шахте и буру.',
  },
  arsenal: {
    name: 'Оружейная',
    art: 'arsenal',
    cost: { gold: 74, wood: 10, steel: 4 },
    size: 2,
    upkeep: 4,
    desc: 'По рельсам принимает сталь из плавильни. Из 2 стали собирает 4 ружья, из 4 стали отливает одну пушку.',
  },
  farm: {
    name: 'Ферма',
    art: 'farm',
    cost: { gold: 54, wood: 9 },
    size: 3,
    upkeep: 2,
    desc: 'Мельница с полем. Урожай за неделю по сезонам — 10, 16, 24 и 0 зерна.',
  },
  mill: {
    name: 'Лесопилка',
    art: 'mill',
    cost: { gold: 45, wood: 5, steel: 2 },
    size: 2,
    upkeep: 2,
    desc: 'Заготавливает 6 дерева за неделю, летом 8. Лесные делянки есть у западной опушки.',
  },
  barn: {
    name: 'Амбар',
    art: 'barn',
    cost: { gold: 55, wood: 12, steel: 2 },
    size: 2,
    upkeep: 1,
    desc: 'Хранит до 100 зерна сверх обычного запаса. Сушильня даёт 3 зерна зимой.',
  },
  fort: {
    name: 'Сторожевая башня',
    art: 'fort',
    cost: { gold: 90, wood: 12, steel: 6 },
    size: 2,
    upkeep: 4,
    desc: 'Укрепляет оборону всех владений на 14 силы. Сдерживает захватчиков.',
  },
}
export const law: Record<
  Law,
  { name: string; desc: string; cost: Cost; need: [number, number, number]; effect: string }
> = {
  bread: {
    name: 'Хлебные дворы',
    desc: 'Открыть общие пекарни и лишить Братство монополии на хлеб.',
    cost: { gold: 25, food: 6 },
    need: [32, 50, 66],
    effect: '−3 зерна, +1 к поддержке горожан и −1 к влиянию культа в сытую неделю.',
  },
  freeguild: {
    name: 'Грамота цехов',
    desc: 'Разрешить мастерам брать учеников без согласия землевладельцев.',
    cost: { gold: 40 },
    need: [47, 35, 70],
    effect: '+1 сталь с каждой плавки. Знать теряет 8 поддержки.',
  },
  service: {
    name: 'Земское ополчение',
    desc: 'Вместо постоя в домах каждый уезд выставит караул.',
    cost: { gold: 30, rifles: 4 },
    need: [55, 48, 35],
    effect: '+12 к обороне и −4 монеты расходов на войско каждую неделю.',
  },
  assembly: {
    name: 'Выборная палата',
    desc: 'Передать городам право рассматривать часть прошений.',
    cost: { gold: 80 },
    need: [50, 56, 82],
    effect: '+1 печать в неделю. Содержание палаты стоит 8 монет в неделю.',
  },
  freedom: {
    name: 'Гарантия веры',
    desc: 'Отделить верующих от заговорщиков и дать свидетелям защиту.',
    cost: { gold: 45 },
    need: [54, 51, 54],
    effect: '+2 улики. Открывает помилование на суде. Влияние культа сразу снижается на 8.',
  },
  tariff: {
    name: 'Портовые сборы',
    desc: 'Взимать пошлину с судов под иностранным флагом.',
    cost: { gold: 35 },
    need: [48, 68, 38],
    effect: '+12 монет каждую неделю. Соседи теряют по 8 расположения.',
  },
}
export const technology: Record<Tech, { name: string; desc: string; cost: Cost; after?: Tech }> = {
  crop: { name: 'Севооборот', desc: 'Фермы дают на 25% больше зерна.', cost: { gold: 45, wood: 6 } },
  pump: {
    name: 'Паровой насос',
    desc: 'Шахты и буры дают по 2 единицы сырья сверх нормы за каждый уровень.',
    cost: { gold: 50, steel: 4 },
  },
  lathe: {
    name: 'Токарный станок',
    desc: 'За ту же сталь оружейная собирает 6 ружей вместо 4.',
    cost: { gold: 70, steel: 6 },
    after: 'pump',
  },
  rifling: {
    name: 'Нарезной ствол',
    desc: 'Вооружённые солдаты наносят больше урона. Каждые 4 бойца с ружьями дают ещё 3 силы.',
    cost: { gold: 90, steel: 6, rifles: 4 },
    after: 'lathe',
  },
  supply: {
    name: 'Обозная служба',
    desc: 'Затраты зерна в походах и на содержание гарнизона снижаются.',
    cost: { gold: 55, wood: 8 },
    after: 'crop',
  },
  press: {
    name: 'Печатный двор',
    desc: 'У публичного расследования удваивается эффект, переговоры приносят больше расположения.',
    cost: { gold: 55, wood: 6, steel: 2 },
  },
}
export const country: Record<
  Nation,
  {
    name: string
    citadel: string
    land: string
    perk: string
    start: number
    power: number
    resident: string
    color: string
  }
> = {
  north: {
    name: 'Нордхольм',
    citadel: 'Белая крепость',
    land: 'Рудный перевал',
    perk: 'Укрепляет оборону на 10',
    start: 24,
    power: 64,
    resident: 'воевода',
    color: '#92b5ca',
  },
  east: {
    name: 'Миран',
    citadel: 'Двор гранатов',
    land: 'Южные сады',
    perk: 'Поставляет 5 зерна в неделю',
    start: 42,
    power: 50,
    resident: 'визирь',
    color: '#ddb676',
  },
  coast: {
    name: 'Вельмар',
    citadel: 'Соляная гавань',
    land: 'Янтарная бухта',
    perk: 'Приносит 12 монет в неделю',
    start: 32,
    power: 56,
    resident: 'адмирал',
    color: '#78b7a5',
  },
}
export const place: Record<Scene, string> = {
  capital: 'Калиостро',
  hall: 'Тронный зал',
  archive: 'Королевский архив',
  north: country.north.citadel,
  east: country.east.citadel,
  coast: country.coast.citadel,
}
export const tactics: Record<Tactic, { name: string; desc: string }> = {
  charge: { name: 'Натиск', desc: 'Пехота идёт первой. Большой отряд получает преимущество, потери выше.' },
  siege: { name: 'Осада', desc: 'Пушки бьют по стенам. Нужно больше зерна, потери ниже.' },
  flank: {
    name: 'Обход',
    desc: 'Дороги покажет перебежчик или верный лесничий. Без проводника манёвр рискован.',
  },
}
export const person: Record<Person, { name: string; role: string; portrait: number; benefit: string }> = {
  lida: {
    name: 'Лида',
    role: 'Камеристка',
    portrait: 2,
    benefit: 'Лида открывает тайник в архиве и помогает найти улики.',
  },
  general: {
    name: 'Северин',
    role: 'Генерал',
    portrait: 3,
    benefit: 'Опытные офицеры дают +8 к силе войска.',
  },
  countess: {
    name: 'Адела Радович',
    role: 'Глава знати',
    portrait: 4,
    benefit: 'Снижает порог голосования знати на 10.',
  },
  smith: {
    name: 'Брон',
    role: 'Старший литейщик',
    portrait: 5,
    benefit: 'На каждую плавку уходит на 1 руду меньше.',
  },
  baker: {
    name: 'Марта',
    role: 'Староста пекарей',
    portrait: 6,
    benefit: 'Пекари экономят 2 зерна в неделю.',
  },
  scribe: {
    name: 'Остен',
    role: 'Архивариус',
    portrait: 7,
    benefit: 'Помогает разоблачить Братство, даёт 2 улики.',
  },
  ranger: {
    name: 'Ян',
    role: 'Лесничий',
    portrait: 8,
    benefit: 'Даёт проводников отрядам на обходном манёвре.',
  },
  north: {
    name: 'Руна',
    role: 'Воевода Нордхольма',
    portrait: 9,
    benefit: 'Служба воеводы даёт +10 к силе войска.',
  },
  east: {
    name: 'Самир',
    role: 'Визирь Мирана',
    portrait: 10,
    benefit: 'Визирь на вашей службе приносит ещё 9 монет в неделю.',
  },
  coast: {
    name: 'Инеза',
    role: 'Адмирал Вельмара',
    portrait: 11,
    benefit: 'Под вашим флагом снижает силу противника в походах на 10.',
  },
}
