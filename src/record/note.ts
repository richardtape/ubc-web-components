// The words of one ubc-record: ours or those of the app, and the line below that says what goes on.
import { setWords, type Theirs } from '../language.ts'
import { make } from './file.ts'
import type { Note, Parts } from './parts.ts'
import { clock, defaults, spoken, type RecordWords, type WordName } from './words.ts'

class NoteOfRecord implements Note {
  #parts: Parts
  words: RecordWords = {}
  /** What is said below: names of words, and the time or the number in them. */
  #said: readonly WordName[] = []
  #time = 0
  /** The number of the take that is chosen now, for the words. */
  #pick = 0
  /** What the button says, for the words that name it. */
  #press = ''
  #what = make('b')
  #help = make('span')
  readonly part = Object.assign(make('p', 'note', this.#what, document.createTextNode(' '), this.#help), {
    role: 'status',
  })

  constructor(parts: Parts) {
    this.#parts = parts
  }

  get said(): readonly WordName[] {
    return this.#said
  }

  word(name: WordName, amount = 0): string | Theirs {
    const own = this.words[name]
    const text = (own ?? defaults[name])
      .replace('{time}', () => (own === undefined && name !== 'of' ? spoken(amount) : clock(amount)))
      .replace('{number}', String(amount))
      .replace('{button}', () => this.#press)
    return own === undefined ? text : { theirs: text }
  }

  write = (part: HTMLElement, name: WordName | '', amount?: number): void =>
    setWords(part, name ? [this.word(name, amount)] : [])

  say(names: WordName[], amount = this.#time, chosen = 0): void {
    this.#said = names
    this.#time = amount
    this.#pick = chosen
    this.#parts.host.changed()
  }

  draw(press: string): void {
    const { taking, form } = this.#parts
    const { problem, isAsking } = taking
    const { isOff } = form
    this.#press = press
    const name = problem === 'none' ? 'noMicrophone' : problem
    const said = !problem ? this.#said : [`${name!}Help` as const, isOff ? ('file' as const) : ('kept' as const)]
    if (isAsking && isOff)
      this.part.style.minBlockSize ||= `${this.part.offsetHeight}px` // Try again stays in its place
    else this.part.style.minBlockSize = ''
    const isShown = form.input && !isAsking
    this.write(this.#what, problem && isShown ? name! : '')
    setWords(
      this.#help,
      isShown ? said.flatMap((each) => [this.word(each, each === 'chosen' ? this.#pick : this.#time), ' ']) : [],
    )
  }
}

/** Makes the words of one ubc-record. */
export const makeNote = (parts: Parts): Note => new NoteOfRecord(parts)
