// Who searches, the page or the app. This asks the app, and an old answer never takes the place of a newer one.
import type { Choice, FoundChoice } from '../elements/pick.ts'
import type { Words } from '../language.ts'
import type { Asking, Desk, State } from './desk.ts'
import { matches } from './search.ts'

type Needs = Pick<Desk, 'host' | 'choices' | 'made' | 'finding' | 'voice'>

/** How long after the last key the app is asked, in ms. */
const pause = 250
/** A fast answer comes before this, so the page does not flash. In ms. */
const slowAfter = 200
/** With no answer after this time, the search failed. In ms. */
const longestWait = 15_000

/** What a screen reader says of a search. */
function newsOf(state: State, count: number): Words {
  if (state === 'slow') return ['Searching…']
  if (state) return ['The search did not work.']
  return [count ? `${count} found` : 'Nothing found']
}

class AskingOfPick implements Asking {
  #pick: HTMLElement
  #desk: Needs
  /** Whether the app searches. Until the first question, only the HTML can tell. */
  #serves: boolean | undefined
  /** The last answer of the app: what the person typed for it, the values, and the boxes that were in the page then. */
  #answer: { words: string; values: Set<string>; there: Set<HTMLInputElement> } | undefined
  /** The element asked again by itself for these words. It does so once, or an app that writes its boxes after each answer would go on for ever. */
  #isAgain = false
  #state: State = ''
  #asking: AbortController | undefined
  #waits: ReturnType<typeof setTimeout>[] = []

  constructor(pick: HTMLElement, desk: Needs) {
    this.#pick = pick
    this.#desk = desk
  }

  get state(): State {
    return this.#state
  }

  get isLong(): boolean {
    return this.#serves ?? !!this.#pick.querySelector('[slot="find"]')
  }

  // Before the first question, nobody knows who searches. On a server, only an answer can say that there is nothing.
  get isUnsure(): boolean {
    return this.isLong ? !this.#answer : this.#serves === undefined
  }

  get answered(): string | undefined {
    return this.#answer?.words
  }

  found(): Choice[] {
    const { typed } = this.#desk.finding,
      all = this.#desk.choices.all()
    if (!typed || !this.isLong) return all.filter((choice) => matches(typed, choice))
    return this.#state ? [] : all.filter(({ input }) => this.#answer?.values.has(input.value) ?? true)
  }

  askSoon(): void {
    this.#isAgain = false
    this.look()
  }

  look(): void {
    const { finding, made } = this.#desk
    this.stop()
    if (finding.typed) this.#waits = [setTimeout(() => this.ask(), pause)]
    else {
      this.#answer = undefined
      this.#state = ''
      made.clear()
    }
    finding.show()
  }

  stop(): void {
    this.#asking?.abort()
    this.#endWaits()
  }

  #endWaits(): void {
    this.#waits.forEach(clearTimeout)
  }

  ask(): void {
    const { host, finding, voice } = this.#desk
    this.stop()
    const words = finding.typed,
      asking = (this.#asking = new AbortController()),
      { signal } = asking
    const choices = this.#tell(words, signal)
    if (!choices && this.isLong)
      host.warn('sent ubc-pick-find, and no listener called answer. So it searches only the boxes in the page.')
    this.#serves = !!choices
    if (!choices) {
      this.#state = ''
      return finding.show()
    }
    voice.forgetLater()
    const fail = () => {
      this.#turn('failed')
      asking.abort()
    }
    this.#waits = [setTimeout(() => this.#turn('slow'), slowAfter), setTimeout(fail, longestWait)]
    choices
      .then((list) => {
        if (signal.aborted) return
        this.#take(words, list)
        this.#turn('')
      })
      .catch((error: unknown) => {
        if (signal.aborted) return
        host.warn(`could not search: ${error}`)
        fail()
      })
  }

  /** Gives the question to the app. It returns what the app gave to `answer`, or nothing. */
  #tell(words: string, signal: AbortSignal): Promise<readonly FoundChoice[]> | undefined {
    const { host } = this.#desk
    let isLate = false
    let choices: Promise<readonly FoundChoice[]> | undefined
    host.tellFind({
      words,
      signal,
      answer: (value) => {
        if (isLate)
          host.warn(
            'answer was called too late, so the element searched the page. Call it in the listener, before any await.',
          )
        else choices = Promise.resolve(value)
      },
    })
    isLate = true
    return choices
  }

  /** The search is slow, failed or has its answer. The page shows it, and a screen reader says it. */
  #turn(state: State): void {
    if (state !== 'slow') this.#endWaits()
    this.#state = state
    this.#desk.finding.show()
    const { length } = this.found()
    this.#desk.voice.say(() => newsOf(state, length))
  }

  #take(words: string, list: readonly FoundChoice[]): void {
    const { host, choices, made } = this.#desk
    made.clear()
    const values = made.add(list)
    this.#answer = { words, values, there: new Set(choices.boxes) }
    host.agree()
    host.refresh()
  }

  // The app wrote its boxes again while a search is there. The old answer does not know them, so they show until the next one.
  compare(): void {
    const { there } = this.#answer ?? {}
    if (!there || !this.#desk.choices.boxes.some((input) => !there.has(input))) return
    this.#answer = undefined
    if (!this.#isAgain) this.ask()
    this.#isAgain = true
  }
}

/** Makes the asker of one element. */
export const makeAsking = (pick: HTMLElement, desk: Needs): Asking => new AskingOfPick(pick, desk)
