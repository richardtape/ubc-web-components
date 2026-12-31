// What we write on the item of a note: its number, whether it is open, and Close. Notes with no place stand in a section of ours.
import type { Shown } from '../elements/notes.ts'
import { plain, setWords } from '../language.ts'
import type { Desk, Items, Note, Read } from './desk.ts'
import { ours } from './find.ts'
import { make } from './make.ts'

/** The parts that the items talk to. */
type Needs = Pick<Desk, 'around' | 'list' | 'numbers' | 'open'>

class ItemsOfNotes implements Items {
  #desk: Needs
  #lost = make('section', make('h2'), make('p'), make('ul'))

  constructor(desk: Needs) {
    this.#desk = desk
    this.#lost.setAttribute(ours, '')
    this.#lost.lastElementChild!.role = 'list' // Safari forgets it, because the list has no marks
  }

  show(placed: readonly Note[], read: Read): Shown[] {
    const { around, list, numbers, open } = this.#desk
    return placed.map(({ id, item, quote, place }, i) => {
      const [number, isOpen, button] = [i + 1, open.isOpen(id), numbers.of(id)!]
      if (button.textContent !== `${number}`) button.textContent = `${number}`
      // No lang: most of the name is a quotation, in the language of the text.
      button.ariaLabel = plain([around.word('number', { number, quote: quote.trim().replace(/\s+/g, ' ') })])
      button.ariaExpanded = `${isOpen}`
      item.dataset.ubcNumber = `${number}`
      item.toggleAttribute('data-ubc-open', isOpen)
      this.#putClose(item, isOpen)
      if (item.parentNode === this.#lost.lastChild) list.putBack(item)
      return { id, number, item, button, range: read.rangeOf(place!.start, place!.end), isOpen }
    })
  }

  /** They always show, with their words. */
  putLost(): void {
    const { around, list } = this.#desk
    const lost = list.all.filter((note) => !note.place)
    if (!lost.length) return this.#lost.remove()
    const [title, why, lines] = this.#lost.children as unknown as HTMLElement[]
    setWords(title!, [around.word('gone')])
    setWords(why!, [around.word('whyGone')])
    for (const { item } of lost) {
      if (item.parentNode === lines) continue
      this.#reset(item)
      lines!.append(item)
    }
    if (around.element.lastElementChild !== this.#lost) around.element.append(this.#lost)
  }

  stop(): void {
    const { list } = this.#desk
    for (const item of list.items()) {
      this.#reset(item)
      list.putBack(item)
    }
    this.#lost.remove()
  }

  /** Takes away all that this element and a layout did to an item. */
  #reset(item: HTMLElement): void {
    item.hidden = false
    for (const name of ['style', 'data-ubc-number', 'data-ubc-open']) item.removeAttribute(name)
    this.#putClose(item, false)
  }

  #putClose(item: HTMLElement, isOpen: boolean): void {
    const close = item.querySelector(':scope > .ubc-notes-close')
    if (!isOpen) return close?.remove()
    if (!close) item.append(Object.assign(make('button'), { type: 'button', className: 'quiet ubc-notes-close' }))
    setWords(item.querySelector<HTMLElement>(':scope > .ubc-notes-close')!, [this.#desk.around.word('close')])
  }
}

/** Makes the part that writes on the items of one element. */
export const makeItems = (desk: Needs): Items => new ItemsOfNotes(desk)
