import { preferences as prefs } from './settings'

type Cue = 'click' | 'coins' | 'hammer' | 'paper' | 'bell'
type Theme = 'crown' | 'embers'
const base = import.meta.env.BASE_URL + 'sound/'
class Score {
  private unlocked = false
  private theme: Theme = 'crown'
  private outside = false
  private pool = new Map<string, HTMLAudioElement>()
  private context: AudioContext | null = null
  private gains = new Map<HTMLAudioElement, GainNode>()
  private mobileBlocked = false
  private get(id: string) {
    let el = this.pool.get(id)
    if (!el) {
      el = new Audio(base + id + '.mp3')
      el.loop = ['crown', 'embers', 'court'].includes(id)
      if (this.context) {
        const gain = this.context.createGain()
        this.context.createMediaElementSource(el).connect(gain).connect(this.context.destination)
        this.gains.set(el, gain)
      }
      this.pool.set(id, el)
    }
    return el
  }
  private volume(el: HTMLAudioElement, v: number) {
    const gain = this.gains.get(el)
    if (gain && this.context) gain.gain.setTargetAtTime(v, this.context.currentTime, 0.025)
    else el.volume = v
  }
  unlock() {
    if (!prefs.sound) return
    if (!this.unlocked) {
      this.unlocked = true
      try {
        this.context = new AudioContext()
      } catch {
        /* native volume */
      }
      this.sync()
    }
    if (this.context?.state === 'suspended') this.context.resume().catch(() => {})
    if (this.mobileBlocked) {
      this.mobileBlocked = false
      this.sync()
    }
  }
  private play(el: HTMLAudioElement) {
    if (!el.paused) return
    el.play().catch((err) => {
      if (err?.name === 'NotAllowedError') this.mobileBlocked = true
    })
  }
  scene(theme: Theme, outside: boolean) {
    if (theme === this.theme && this.outside === outside) return
    this.theme = theme
    this.outside = outside
    this.sync()
  }
  sync() {
    if (!this.unlocked || !prefs.sound || document.hidden) {
      for (const el of this.pool.values()) el.pause()
      return
    }
    for (const [id, el] of this.pool) if (el.loop && id !== this.theme && id !== 'court') el.pause()
    const music = this.get(this.theme)
    this.volume(music, prefs.music / 100)
    if (prefs.music) this.play(music)
    else music.pause()
    if (this.outside && prefs.ambience) {
      const outside = this.get('court')
      this.volume(outside, prefs.ambience / 100)
      this.play(outside)
    } else this.pool.get('court')?.pause()
  }
  cue(c: Cue) {
    if (!this.unlocked || !prefs.sound || !prefs.effects || document.hidden) return
    const audio = this.get(c)
    this.volume(
      audio,
      (prefs.effects / 100) * { click: 0.68, coins: 0.75, paper: 0.64, hammer: 0.29, bell: 0.43 }[c],
    )
    audio.currentTime = 0
    this.play(audio)
  }
}
export const score = new Score()
