// A person chooses the sentence that their note is about: with the buttons in the row, or with a press on it.
import { languageOf, setWords, type Words } from '../language.ts'
import type { Desk, Sentences } from './desk.ts'
import { ours, type Place } from './find.ts'
import { allow, make, makeButton } from './make.ts'
import { sentencesOf } from './split.ts'

/** The parts that this one talks to. */
type Needs = Pick<Desk, 'around' | 'writer' | 'row'>

class SentencesOfText implements Sentences {
  #desk: Needs
  #sentences: Place[] = []
  #sentence = 0
  /** The person went to another sentence, so the page shows it. */
  #isNews = false

  #hint = make('p')
  #back = makeButton(() => this.#go(this.#sentence - 1))
  readonly next = makeButton(() => this.#go(this.#sentence + 1))
  #take = makeButton(() => {
    const now = this.#sentences[this.#sentence]
    if (now) this.#desk.writer.write(now, false)
  }, '')
  #end = makeButton(() => this.#desk.writer.rest())
  readonly parts = [this.#hint, this.#back, this.next, this.#take, this.#end]

  constructor(desk: Needs) {
    this.#desk = desk
    /** While a person chooses, a press on a sentence takes it, also on a link in it. */
    desk.around.element.addEventListener('click', (event) => this.#onClick(event), true)
  }

  start(): void {
    const { around, writer } = this.#desk
    const read = writer.read!
    this.#sentences = this.#readSentences()
    this.#sentence = this.#sentences.findIndex(
      ({ start, end }) => read.rangeOf(start, end).getBoundingClientRect().top >= 0,
    )
    if (this.#sentence < 0) this.#sentence = this.#sentences.length - 1
    this.#tell(around.word('choose'), ' ')
  }

  draw(): Range | undefined {
    const { around, writer } = this.#desk
    setWords(this.#hint, [around.word('choose')])
    setWords(this.#back, [around.word('sentenceBefore')])
    setWords(this.next, [around.word('nextSentence')])
    setWords(this.#take, [around.word('chooseThis')])
    setWords(this.#end, [around.word('stop')])
    for (const part of this.parts) part.hidden = writer.mode !== 'choose'
    if (writer.mode !== 'choose') return undefined
    this.#sentences = this.#readSentences()
    this.#sentence = Math.max(0, Math.min(this.#sentence, this.#sentences.length - 1))
    allow(this.#back, this.#sentence > 0)
    allow(this.next, this.#sentence < this.#sentences.length - 1)
    allow(this.#take, this.#sentences.length > 0)
    const now = this.#sentences[this.#sentence]
    return now && writer.read!.rangeOf(now.start, now.end)
  }

  finish(): void {
    const { around, writer, row } = this.#desk
    const { style } = around.element
    if (writer.mode === 'choose') {
      const size = row.part.offsetHeight
      style.setProperty('--_ubc-bar', `calc(${size}px + 1.25rem)`)
      if (this.#isNews) this.#scrollTo(size)
    } else style.removeProperty('--_ubc-bar')
    this.#isNews = false
  }

  /** The row lies over the text, so the sentence stands below it. `size` is the height of the row. */
  #scrollTo(size: number): void {
    const { writer, row } = this.#desk
    const now = this.#sentences[this.#sentence]
    if (!now) return
    const { top, bottom } = writer.read!.rangeOf(now.start, now.end).getBoundingClientRect()
    const over = row.part.getBoundingClientRect().bottom
    const air = 16
    if (top < over + air || bottom > innerHeight - air)
      scrollBy({
        top: top - size - Math.max(air, (innerHeight - size - (bottom - top)) / 3),
        behavior: 'instant',
      })
  }

  #readSentences(): Place[] {
    const { read, text } = this.#desk.writer
    return sentencesOf(read!, languageOf(text))
  }

  #go(to: number): void {
    this.#sentence = to
    this.#tell()
  }

  #tell(...before: Words): void {
    const { around, writer } = this.#desk
    this.#isNews = true
    const now = this.#sentences[this.#sentence]
    if (now) writer.sayText(writer.read!.text.slice(now.start, now.end), ...before)
    around.changed()
  }

  #onClick(event: MouseEvent): void {
    const { writer } = this.#desk
    const target = event.target as Element
    if (
      writer.mode !== 'choose' ||
      !writer.text.contains(target) ||
      target.closest(`[${ours}], button, input, select, textarea, label, summary`)
    )
      return
    if (!getSelection()?.isCollapsed) return // they select words, and that has its own button
    event.preventDefault()
    const found = this.#nearest(event)
    if (found) writer.write(found, true)
  }

  #nearest({ clientX, clientY }: MouseEvent): Place | undefined {
    let nearest = 40 // between two lines there is room that belongs to none
    let found: Place | undefined
    for (const each of this.#sentences)
      for (const { left, right, top, bottom } of this.#desk.writer
        .read!.rangeOf(each.start, each.end)
        .getClientRects()) {
        const away = Math.hypot(
          Math.max(left - clientX, 0, clientX - right),
          Math.max(top - clientY, 0, clientY - bottom),
        )
        if (away < nearest) [nearest, found] = [away, each]
      }
    return found
  }
}

/** Makes the choice of a sentence of one element. */
export const makeSentences = (desk: Needs): Sentences => new SentencesOfText(desk)
