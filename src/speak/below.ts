// The line below the frame: what happens, what the person can do then, and the voice for a screen reader.
import { makeVoice } from '../announce.ts'
import { makeNote } from '../answer.ts'
import { setWords, type Words } from '../language.ts'
import type { Below, Choice, Desk } from './desk.ts'

function makeButton(words: string, act: () => void): HTMLButtonElement {
  const button = Object.assign(document.createElement('button'), { type: 'button', lang: 'en', textContent: words })
  button.addEventListener('click', act)
  return button
}

class BelowOfSpeak implements Below {
  #desk: Pick<Desk, 'recording' | 'box'>
  #voice = makeVoice('status')
  /** What the person reads below the frame. */
  #below = makeNote('div', 'ubc-spoken')
  readonly note = makeNote('span')
  #buttons: Record<Choice, HTMLButtonElement> = {
    takeOut: makeButton('Take out what I said', () => this.#desk.recording.undo()),
    tryAgain: makeButton('Try again', () => void this.#desk.recording.again()),
    forget: makeButton('Drop it', () => this.#desk.recording.dropIt()),
  }

  constructor(desk: Desk) {
    this.#desk = desk
    this.#below.slot = 'below'
  }

  get region(): HTMLElement {
    return this.#voice.region
  }

  get isSeen(): boolean {
    return this.#below.getBoundingClientRect().bottom <= innerHeight
  }

  write(words: string | Words, ...choices: Choice[]): void {
    if (!words) return this.#below.remove()
    const { recording, box } = this.#desk
    const all = typeof words === 'string' ? [words] : words
    setWords(this.note, all)
    this.#below.replaceChildren(this.note, ...choices.flatMap((each) => [' ', this.#buttons[each]]))
    if (this.#below.parentElement !== box.writing) box.writing?.append(this.#below)
    this.#voice.say(() => [recording.state === 'working' ? 'Writing it down. ' : '', ...all])
  }

  say(words: Words): void {
    this.#voice.say(() => words)
  }

  offerDrop(): void {
    this.#buttons.takeOut.replaceWith(this.#buttons.forget)
  }

  scrollTo(): void {
    this.#below.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }

  stop(): void {
    this.#below.remove()
    this.#voice.stop()
  }
}

/** Makes the line below one ubc-speak. */
export const makeBelow = (desk: Desk): Below => new BelowOfSpeak(desk)
