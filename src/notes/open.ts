// Which notes are open, and which one has the focus. It hears the presses, the keys and the moves of the focus in the element.
import type { Desk, Note, Open } from './desk.ts'
import { isTypedIn } from './fields.ts'

/** The parts that this one talks to. */
type Needs = Pick<Desk, 'around' | 'list' | 'numbers' | 'writer' | 'form'>

class OpenNotes implements Open {
  #desk: Needs
  /** The ids that are open. The last one opened last. */
  #open = new Set<string>()
  /** The note that has the focus, or gets it at the next drawing. `part` has it now. */
  #focus: { id: string; isItem: boolean; part?: EventTarget | null } | undefined

  constructor(desk: Needs) {
    this.#desk = desk
  }

  isOpen(id: string): boolean {
    return this.#open.has(id)
  }

  giveWay(): void {
    if (!this.#desk.around.isMany()) this.#open.clear()
  }

  keepLast(): void {
    this.#open = new Set([...this.#open].slice(-1))
  }

  show(id?: string, takesFocus = false): void {
    const { around, list, writer } = this.#desk
    if (id === undefined) for (const note of list.all) this.#open.add(note.id)
    else {
      writer.pause()
      const isNew = !this.#open.has(id)
      this.giveWay()
      this.#open.delete(id)
      this.#open.add(id)
      if (takesFocus) this.#focus = { id, isItem: true }
      if (isNew) around.tellOpen(id)
    }
    around.changed()
  }

  hide(id?: string): void {
    if (id === undefined) this.#open.clear()
    else {
      this.#open.delete(id)
      this.#focus = { id, isItem: false }
    }
    this.#desk.around.changed()
  }

  giveFocus(): void {
    const { around, list, numbers } = this.#desk
    const { id, isItem, part } = this.#focus ?? {}
    const focused = around.focused()
    if (id === undefined || (part && focused && focused !== document.body)) return
    // A part that only moved gets it back. It can be a field of the app in a note.
    let target: HTMLElement | undefined
    if (around.element.contains(part as Node)) target = part as HTMLElement
    else if (isItem) target = list.all.find((note) => note.id === id)?.item
    else target = numbers.of(id)
    // Only a person who closes a note goes back to its number. Else the page stays where it is.
    target?.focus({ preventScroll: isItem || !!part })
    if (!target || !this.#focus?.part) this.#focus = undefined // it took no focus, and it must not take it later
  }

  onFocusIn(target: EventTarget | null): void {
    const { numbers, form } = this.#desk
    const note = form.isIn(target) ? { id: '' } : this.#noteOf(target)
    this.#focus = note && { id: note.id, isItem: numbers.of(note.id) !== target, part: target }
  }

  /** The app can take away the part that has the focus, to draw it again. Then the note keeps the focus. A person who goes away takes it along. */
  onFocusOut(target: EventTarget | null): void {
    queueMicrotask(() => {
      if (this.#focus?.part === target && (target as Node).isConnected && this.#desk.around.focused() !== target)
        this.#focus = undefined
    })
  }

  onClick(target: EventTarget | null): void {
    const note = (target as Element).matches('.ubc-notes-number, .ubc-notes-close') && this.#noteOf(target)
    if (!note) return
    if (this.#open.has(note.id)) this.hide(note.id)
    else this.show(note.id, true)
  }

  onKey(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
    // Not for a dialog of the app around it.
    const stop = () => {
      event.preventDefault()
      event.stopPropagation()
    }
    if (this.#desk.writer.escape(event.target)) return stop()
    if (isTypedIn(event.target) && this.#noteOf(event.target)) return stop() // a reply in a field of the app
    const id = this.#lastOpen()
    if (id === undefined) return
    stop()
    this.hide(id)
  }

  /** The open note that has the focus, or else the one that opened last. A lost note is not one. */
  #lastOpen(): string | undefined {
    const open = this.#desk.list.all.filter(({ id, place }) => place && this.#open.has(id)).map(({ id }) => id)
    return open.find((id) => id === this.#focus?.id) ?? [...this.#open].findLast((id) => open.includes(id))
  }

  /** The note of a number, or of something in an item. */
  #noteOf(part: EventTarget | null): Note | undefined {
    const { list, numbers } = this.#desk
    return list.all.find(({ id, item }) => item.contains(part as Node) || numbers.of(id) === part)
  }
}

/** Makes the part that knows which notes of one element are open. */
export const makeOpen = (desk: Needs): Open => new OpenNotes(desk)
