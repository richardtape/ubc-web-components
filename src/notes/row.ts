// The row above the text: "Add a note", the buttons of a layout, and how many notes there are.
import { setWords } from '../language.ts'
import type { Desk, Row } from './desk.ts'
import { make, makeButton, makeOurs } from './make.ts'

/** The parts that the row talks to. */
type Needs = Pick<Desk, 'around' | 'writer' | 'sentences' | 'form'>

class RowOfNotes implements Row {
  #desk: Needs
  readonly part = makeOurs('div', 'ubc-notes-bar')
  readonly bar = make('span')
  readonly add = makeButton(() => {
    const { writer } = this.#desk
    if (writer.anchor) writer.open()
    else writer.choose()
  })
  #count = make('span')

  constructor(desk: Needs) {
    this.#desk = desk
  }

  put(): void {
    const { writer, sentences, form } = this.#desk
    if (writer.text.previousElementSibling !== this.part) writer.text.before(this.part)
    if (!this.part.firstChild) this.part.append(this.bar, this.#count)
    if (!form.part) {
      for (const part of [this.add, ...sentences.parts]) part.remove()
      return
    }
    if (this.add.isConnected) return
    this.part.prepend(this.add)
    this.part.append(...sentences.parts)
  }

  draw(count: number): void {
    const { around, writer, form } = this.#desk
    const { mode, anchor } = writer
    setWords(this.#count, [count ? around.word('count', { count }, count === 1) : around.word('none')])
    around.element.toggleAttribute('data-ubc-choosing', mode === 'choose')
    for (const part of [this.add, this.bar, this.#count])
      part.hidden = mode === 'choose' || (part === this.add && mode === 'write')
    if (form.part) setWords(this.add, [around.word(anchor ? 'goOn' : 'add')])
  }
}

/** Makes the row of one element. */
export const makeRow = (desk: Needs): Row => new RowOfNotes(desk)
