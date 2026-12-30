// What ubc-timer says to a screen reader, and when: a warning, a pause, more time, the end. "1 minute added" shows beside the figures too.
import { makeVoice } from '../announce.ts'
import { warningsFor } from '../clock.ts'
import type { Words } from '../language.ts'
import type { Change, Desk, News } from './desk.ts'
import { addedOf, leftOf, warningOf } from './words.ts'

type Needs = Pick<Desk, 'host' | 'time' | 'place'>

/** How long "1 minute added" shows, in ms. */
const shows = 4000

/** What is worth saying about a new time. Less than 5 s is a correction, and nobody hears of it. */
function newsOf(change: Change, isRunning: boolean): 'more' | 'pause' | 'left' | undefined {
  const { isFirst, isNew, before, left, added, wasRunning } = change
  const isChanged = wasRunning !== isRunning
  if (!isNew && before > 0 && added >= 5000 && !isChanged) return 'more'
  if (!isNew && before && left && isChanged) return 'pause'
  // After the end nobody can say how much was added: one server counts from the old end, and another from now.
  if ((isNew && isChanged) || ((isNew || (!isFirst && !before)) && Math.abs(left - before) >= 5000)) return 'left'
  return undefined
}

class NewsOfTimer implements News {
  #timer: HTMLElement
  #desk: Needs
  #voice = makeVoice('status')
  readonly region = this.#voice.region
  words = ''
  #wordsTimer: ReturnType<typeof setTimeout> | undefined
  /** The warnings that are still to come, in ms before the end. */
  #warnings: number[] = []
  #isUp = false
  /** The last that a screen reader heard is that the time is paused. */
  #saidPaused = false

  constructor(timer: HTMLElement, desk: Needs) {
    this.#timer = timer
    this.#desk = desk
  }

  hear(change: Change): void {
    const { isFirst, isNew, before, left, added } = change
    const { isRunning, whole } = this.#desk.time
    const news = newsOf(change, isRunning)
    if (!before || isNew) this.#saidPaused = !isRunning
    if (news === 'more') this.#tellMore(added)
    else if (news === 'pause') this.#tellPause()
    else if (news === 'left') this.#tellLeft()
    // A correction does not say a warning again, and it does not lose one that the next drawing says.
    const isSame = before && news !== 'more' && !isNew
    this.#warnings = warningsFor(whole).filter(
      (warning) => warning < (isSame ? before : left) || (isSame && this.#warnings.includes(warning)),
    )
    if (isFirst) this.#isUp = !left // the page opened after the end, so that is not news
  }

  check(left: number): boolean {
    const isNewlyUp = !left && !this.#isUp
    this.#isUp = !left
    const due = this.#warnings.filter((warning) => warning >= left)
    if (isNewlyUp) this.#voice.say(() => ['Time is up.'])
    else if (due.length && this.#desk.time.isRunning) {
      this.#warnings = this.#warnings.filter((warning) => warning < left)
      this.#voice.say(() => this.#warning(due.at(-1)!))
    }
    return isNewlyUp
  }

  stop(): void {
    clearTimeout(this.#wordsTimer)
    this.words = ''
    this.#voice.stop()
  }

  #tellMore(added: number): void {
    this.words = addedOf(added)
    this.#desk.place.markMoved() // these words can need another line
    this.#voice.say(() => [`${addedOf(added)}.`])
    clearTimeout(this.#wordsTimer)
    this.#wordsTimer = setTimeout(() => {
      this.words = ''
      this.#desk.host.changed()
    }, shows)
  }

  #tellPause(): void {
    this.words = ''
    this.#voice.say(() => {
      const { time } = this.#desk
      if (this.#saidPaused !== time.isRunning) return [] // it changed back before anyone heard it
      this.#saidPaused = !time.isRunning
      return [time.isRunning ? `The time goes on. ${leftOf(time.left())}` : 'Paused.']
    })
  }

  #tellLeft(): void {
    this.words = ''
    this.#voice.say(() => {
      const { time } = this.#desk
      return [`${time.isRunning ? '' : 'Paused. '}${leftOf(time.left())}`]
    })
  }

  /** The words are asked for when they are said. In a tab that was in the background, that can be much later. */
  #warning(due: number): Words {
    const more = this.#timer.querySelector('[data-ubc-more]')
    return warningOf(due, this.#desk.time.left(), more?.textContent.trim())
  }
}

/** Makes the news of one timer. */
export const makeNews = (timer: HTMLElement, desk: Needs): News => new NewsOfTimer(timer, desk)
