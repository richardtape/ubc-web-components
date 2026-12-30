// What a person with a screen reader hears of ubc-pick: one sentence at a time, and always the newest.
import { makeVoice } from '../announce.ts'
import type { Words } from '../language.ts'
import type { Voices } from './desk.ts'

/** How long the person must stop typing before the count is said, in ms. */
const typingEnds = 500

class VoicesOfPick implements Voices {
  #voice = makeVoice('status')
  #soon: ReturnType<typeof setTimeout> | undefined

  get region(): HTMLElement {
    return this.#voice.region
  }

  /** The same words again are news only in an empty region. */
  say(words: () => Words): void {
    this.stop() // this is newer than "3 found"
    this.#voice.say(words)
  }

  sayLater(words: () => Words): void {
    this.forgetLater()
    this.#soon = setTimeout(() => this.say(words), typingEnds)
  }

  forgetLater(): void {
    clearTimeout(this.#soon)
  }

  stop(): void {
    this.forgetLater()
    this.#voice.stop()
  }
}

/** Makes the voice of one element. */
export const makeVoices = (): Voices => new VoicesOfPick()
