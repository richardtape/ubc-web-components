// The note that a person writes: they choose words, and then they write in the form of the app. This part keeps the words, their
// place and the mode. It also has the steps of a drawing, for all the parts that a person writes with.
import { languageOf, type Words } from '../language.ts'
import type { Desk, Mode, Read, Writer, Written } from './desk.ts'
import { isTypedIn } from './fields.ts'
import { anchorFor, find, type Anchor, type Place } from './find.ts'
import { wordsOf } from './split.ts'

/** The parts that the writer talks to. */
type Needs = Pick<Desk, 'around' | 'open' | 'row' | 'sentences' | 'selected' | 'form'>

class WriterOfNote implements Writer {
  #desk: Needs
  #text!: HTMLElement
  #read: Read | undefined
  #mode: Mode = 'rest'
  #anchor: Anchor | undefined
  /** Where the words stand in the text `#known`. */
  #place: Place | undefined
  #known: string | undefined
  /** What gets the focus after the next drawing. `stays`: the page does not move for it. */
  #next: { part(): HTMLElement | undefined; stays?: boolean } | undefined
  /** The person started from a selection, and the row can be far away. */
  #isFar = false
  #isUnfinished = false

  constructor(desk: Needs) {
    this.#desk = desk
  }

  get mode(): Mode {
    return this.#mode
  }

  get anchor(): Anchor | undefined {
    return this.#anchor
  }

  get place(): Place | undefined {
    return this.#place
  }

  get isUnfinished(): boolean {
    return this.#isUnfinished
  }

  get text(): HTMLElement {
    return this.#text
  }

  get read(): Read | undefined {
    return this.#read
  }

  // ---- The steps of a drawing ----

  prepare(text: HTMLElement): void {
    const { row, selected, form } = this.#desk
    this.#text = text
    form.find()
    row.put()
    selected.put()
    form.put()
  }

  draw(read: Read, count: number): Written {
    const { row, sentences, selected, form } = this.#desk
    this.#read = read
    row.draw(count)
    if (!form.part) return { at: 0 }

    this.#findAgain(read)
    selected.draw()
    form.drawWords()
    const lit = sentences.draw()
    if (this.#mode === 'choose') return { at: 0, lit }

    form.fill()
    if (this.#mode !== 'write') return { at: 0 }

    form.drawNote()
    return this.#show(read, form.part)
  }

  finish(): void {
    const { sentences, selected, form } = this.#desk
    if (this.#mode !== 'write') form.putBack()
    form.learnHome()
    sentences.finish()
    const { part, stays = false } = this.#next ?? {}
    this.#next = undefined
    part?.()?.focus({ preventScroll: stays })
    selected.look()
  }

  /** When the text is another one, the words can have another place, or none. */
  #findAgain(read: Read): void {
    const { around } = this.#desk
    if (!this.#anchor || this.#known === read.text) return
    const was = this.#place
    this.#place = find(read.text, this.#anchor)
    if (this.#place) this.#setPlace(this.#place)
    else if (was && this.#mode === 'write') around.say([around.word('notThere')])
    this.#known = read.text
  }

  /** The form at its words, for the layout. When the words are gone, the form stands at the end. */
  #show(read: Read, form: HTMLFormElement): Written {
    const size = read.text.length
    const at = this.#place ?? { start: size - 1, end: size }
    const range = document.createRange()
    if (!size) range.selectNodeContents(this.#text)
    return {
      form: {
        id: '',
        number: undefined,
        item: form,
        button: undefined,
        isOpen: true,
        range: size ? read.rangeOf(at.start, at.end) : range,
      },
      at: at.start,
      lit: this.#place && read.rangeOf(at.start, at.end),
    }
  }

  // ---- What a person does ----

  choose(): void {
    const { open, sentences } = this.#desk
    open.giveWay()
    this.#mode = 'choose'
    this.#isFar = false
    this.#next = { part: () => sentences.next, stays: true }
    sentences.start()
  }

  write(place: Place, isFromSelection: boolean): void {
    this.#desk.selected.forget()
    this.#setPlace(place)
    this.#isFar = isFromSelection
    getSelection()?.removeAllRanges()
    this.open()
  }

  writeAbout(place: Place): void {
    const { around, form } = this.#desk
    if (this.#mode === 'rest' && this.#anchor && form.isTyped()) {
      getSelection()?.removeAllRanges()
      this.open()
      this.#isUnfinished = true
      around.say([around.word('unfinished')])
    } else this.write(place, true)
  }

  open(): void {
    const { around, open, form } = this.#desk
    open.giveWay()
    this.#mode = 'write'
    this.#isUnfinished = false
    this.#next = { part: () => form.first() }
    around.changed()
  }

  rest(): void {
    this.#mode = 'rest'
    this.#toRow()
    this.#desk.around.changed()
  }

  close(): void {
    this.#anchor = this.#place = undefined
    this.rest()
  }

  closeAfterReset(hasFocus: boolean): void {
    this.#isFar = true
    this.close()
    if (!hasFocus) this.#next = undefined
  }

  pause(): void {
    this.#mode = 'rest'
  }

  escape(target: EventTarget | null): boolean {
    const { form } = this.#desk
    if (this.#mode === 'choose') this.rest()
    else if (this.#mode !== 'write' || !form.isIn(target)) return false
    // A press by habit must not take work out of sight.
    else if (isTypedIn(target) || (target as Element).matches('select')) return true
    else if (form.isTyped()) this.rest()
    else this.close()
    return true
  }

  shorten(fromStart: number, fromEnd: number): void {
    const { start, end } = this.#place!
    const words = wordsOf(this.#read!.text.slice(start, end), languageOf(this.#text))
    const last = words.at(-1 - fromEnd)!
    // At the side that stays, the signs beside the word stay too.
    this.#setPlace({
      start: fromStart ? start + words[1]!.index : start,
      end: fromEnd ? start + last.index + last.segment.length : end,
    })
    this.sayText(this.#anchor!.quote)
    this.#desk.around.changed()
  }

  restore(anchor: Anchor): void {
    this.#anchor = anchor
    this.#known = undefined
    this.#mode = 'write'
    this.#isFar = true
  }

  forget(): void {
    this.#anchor = this.#place = undefined
    this.#mode = 'rest'
  }

  sayText(words: string, ...before: Words): void {
    this.#desk.around.say([...before, { theirs: words, lang: languageOf(this.#text) }])
  }

  #setPlace(now: Place): void {
    this.#place = now
    this.#known = this.#read!.text
    this.#anchor = anchorFor(this.#known, now.start, now.end)
  }

  #toRow(): void {
    this.#next = { part: () => this.#desk.row.add, stays: this.#isFar }
  }
}

/** Makes the part that owns the note that a person writes in one element. */
export const makeWriter = (desk: Needs): Writer => new WriterOfNote(desk)
