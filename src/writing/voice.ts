// What only a screen reader hears: the count near the limit, the offer, and what a person added.
import { setText } from '../base.ts'
import type { Voice } from './desk.ts'

class VoiceOfWriting implements Voice {
  readonly region = document.createElement('p')
  #waiting: ReturnType<typeof setTimeout> | undefined

  constructor() {
    this.region.role = 'status'
    this.region.className = 'voice'
    this.region.lang = 'en'
  }

  say(words: () => string, after = 0): void {
    clearTimeout(this.#waiting)
    this.#waiting = setTimeout(() => setText(this.region, words()), after)
  }

  stop(): void {
    clearTimeout(this.#waiting)
  }
}

/** Makes the voice of one ubc-writing. */
export const makeVoice = (): Voice => new VoiceOfWriting()
