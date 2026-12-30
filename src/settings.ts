export type Preferences = {
  sound: boolean
  music: number
  ambience: number
  effects: number
  quality: 'auto' | 'low' | 'high'
  motion: boolean
  names: boolean
  confirmWeek: boolean
  large: boolean
}
const settingsKey = 'kaliostro.preferences.1'
export const preferences: Preferences = {
  sound: true,
  music: 35,
  ambience: 18,
  effects: 48,
  quality: 'auto',
  motion: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  names: false,
  confirmWeek: true,
  large: false,
}
try {
  const value = JSON.parse(localStorage.getItem(settingsKey) || '{}')
  for (const key of Object.keys(preferences) as (keyof Preferences)[]) {
    if (
      typeof preferences[key] === typeof value[key] &&
      (typeof value[key] !== 'number' || (value[key] >= 0 && value[key] <= 100))
    ) {
      if (key === 'quality' && !['auto', 'low', 'high'].includes(value[key])) continue
      Object.assign(preferences, { [key]: value[key] })
    }
  }
} catch {
  /* Storage may be disabled. The controller warns when a save is attempted. */
}
export function syncSettings() {
  document.documentElement.classList.toggle('static', !preferences.motion)
  document.documentElement.classList.toggle('large', preferences.large)
  try {
    localStorage.setItem(settingsKey, JSON.stringify(preferences))
  } catch {
    /* optional preferences */
  }
}
