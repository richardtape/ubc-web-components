// The number buttons in the text, each after the last word of its note.
import type { Desk, Note, Numbers, Read } from './desk.ts'
import { ours } from './find.ts'
import { make } from './make.ts'

/** The buttons that stand at one place in the text, after the node `at` or in it. */
type Group = { at: Node; offset: number; end: number; buttons: HTMLButtonElement[] }

class NumbersOfNotes implements Numbers {
  #desk: Pick<Desk, 'marks'>
  #buttons = new Map<string, HTMLButtonElement>()

  constructor(desk: Pick<Desk, 'marks'>) {
    this.#desk = desk
  }

  of(id: string): HTMLButtonElement | undefined {
    return this.#buttons.get(id)
  }

  remove(): void {
    for (const button of this.#buttons.values()) button.remove()
  }

  /** A button that is there already stays, with its focus. */
  put(text: HTMLElement, read: Read, placed: readonly Note[]): boolean {
    const { marks } = this.#desk
    this.#forgetOld(placed)
    let isMoved = false
    // From the last to the first: a cut in a piece of text changes only what is after it.
    for (const { at, offset, buttons } of this.#group(text, read, placed).sort((a, b) => b.end - a.end)) {
      const isCut = at instanceof Text && offset < at.length
      let last: Node | null = at
      if (!isCut && buttons.every((button) => (last = last!.nextSibling) === button)) continue
      if (isCut) marks.cut(at, offset)
      ;(at as ChildNode).after(...buttons)
      isMoved = true
    }
    return marks.join() || isMoved
  }

  #forgetOld(placed: readonly Note[]): void {
    for (const [id, button] of this.#buttons)
      if (!placed.some((note) => note.id === id)) {
        button.remove()
        this.#buttons.delete(id)
      }
  }

  /** Two notes that end at one place have their buttons together. */
  #group(text: HTMLElement, read: Read, placed: readonly Note[]): Group[] {
    const groups = new Map<number | Node, Group>()
    for (const { id, place } of placed) {
      const { start, end } = place!
      const button = this.#buttonOf(id)
      const { endContainer, endOffset } = read.rangeOf(start, end)
      // A button in a link would open the link, and one in a formula would break it. So it stands after the outermost of these.
      let whole: Element | undefined
      for (let part = endContainer.parentElement!; part !== text; part = part.parentElement!)
        if (isWhole(part)) whole = part
      const group = groups.get(whole ?? end) ?? {
        at: whole ?? endContainer,
        offset: whole ? 0 : endOffset,
        end,
        buttons: [],
      }
      group.buttons.push(button)
      groups.set(whole ?? end, group)
    }
    return [...groups.values()]
  }

  /** The button of this note, or a new one. */
  #buttonOf(id: string): HTMLButtonElement {
    let button = this.#buttons.get(id)
    if (!button) {
      button = Object.assign(make('button'), { type: 'button' as const, className: 'ubc-notes-number' })
      button.setAttribute(ours, '')
      this.#buttons.set(id, button)
    }
    return button
  }
}

/** A part that a number must not stand in: a control, a mark that a script can take away again, or something that draws its own content, such as a formula. An element around whole paragraphs is not one. */
const isWhole = (part: Element) =>
  part.matches('a, button, label, mark, summary, math, svg') ||
  (part.localName.includes('-') && !part.querySelector('p, li'))

/** Makes the number buttons of one element. */
export const makeNumbers = (desk: Pick<Desk, 'marks'>): Numbers => new NumbersOfNotes(desk)
