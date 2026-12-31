// The words that a person selected with the mouse, a finger or the keyboard, and the button that adds a note to them.
import { languageOf, setWords } from '../language.ts'
import type { Desk, Selected } from './desk.ts'
import { ours, type Place } from './find.ts'
import { makeButton } from './make.ts'
import { grow, hasWord } from './split.ts'

/** The parts that this one talks to. */
type Needs = Pick<Desk, 'around' | 'writer' | 'form'>

class SelectedWords implements Selected {
  #desk: Needs
  /** The words that a person selected, in the text `#pickedIn`. */
  #picked: Place | undefined
  #pickedIn: string | undefined
  /** A person moves the mouse to select. The button comes when they let go. */
  #isDragging = false
  /** The button is pressed. Safari takes the selection away before the click comes. */
  #isHeld = false
  #frame = 0
  /** The person goes on with the Tab key. Safari takes the selection away then, and the button must stay in reach. */
  #isTab = false

  #button = makeButton(() => {
    const { writer } = this.#desk
    if (this.#picked && this.#pickedIn === writer.read!.text) writer.writeAbout(this.#picked)
  }, 'ubc-notes-pick')
  #listeners = [
    ['selectionchange', () => this.#lookSoon()],
    ['keydown', (event: KeyboardEvent) => this.#onKey(event)],
    ['pointerdown', (event: PointerEvent) => this.#onDown(event)],
    ['pointerup', () => this.#onUp()],
    ['pointercancel', () => this.#onUp()],
  ] as [string, EventListener][]

  constructor(desk: Needs) {
    this.#desk = desk
    this.#button.setAttribute(ours, '')
    this.#button.hidden = true
    this.#button.addEventListener('pointerdown', () => {
      this.#isHeld = true
    })
    this.#button.addEventListener('mousedown', (event) => event.preventDefault()) // the selection stays
    this.#button.addEventListener('click', () => {
      this.#isHeld = false
    })
  }

  put(): void {
    const { writer, form } = this.#desk
    if (!form.part) this.#button.remove()
    else if (writer.text.nextElementSibling !== this.#button) writer.text.after(this.#button)
  }

  draw(): void {
    setWords(this.#button, [this.#desk.around.word('addHere')])
  }

  forget(): void {
    this.#picked = undefined
  }

  look(): void {
    const { mode, read } = this.#desk.writer
    if (this.#isHeld || !read) return
    const now = this.#find()
    if (this.#isDragging && now) return
    const isInReach = this.#isTab || this.#button.matches(':focus')
    if (!now && this.#picked && this.#pickedIn === read.text && mode !== 'write' && isInReach) return
    this.#picked = now
    this.#pickedIn = read.text
    this.#button.hidden = !now
    if (now) this.#putAt(read.rangeOf(now.start, now.end))
  }

  listen(): void {
    for (const [name, on] of this.#listeners) document.addEventListener(name, on)
  }

  stop(): void {
    for (const [name, on] of this.#listeners) document.removeEventListener(name, on)
    cancelAnimationFrame(this.#frame)
    this.#button.remove()
  }

  /** The words that are selected now, when a note can be about them. */
  #find(): Place | undefined {
    const { writer, form } = this.#desk
    const { mode, place, text } = writer
    const read = writer.read!
    const selection = getSelection()
    // While a person writes, another selection is only for copying. It must not change the words of their note.
    if (!form.part || (mode === 'write' && place) || !selection?.rangeCount || selection.isCollapsed) return
    const range = selection.getRangeAt(0)
    // "Select all" is not about words of the text.
    if (!text.contains(range.startContainer) && !text.contains(range.endContainer)) return
    const turned = this.#turn(range)
    try {
      const now = read.placeOf(turned)
      return now && hasWord(read.text.slice(now.start, now.end)) ? grow(read.text, now, languageOf(text)) : undefined
    } catch {
      return // the app changed its text, and the next drawing looks again
    }
  }

  /**
   * Chrome can end a triple click in our shadow root, after the text. A Range cannot say that: it gives the start of the element,
   * and turns around. Then its end is where the painted words begin, and they go to the end of the text.
   */
  #turn(range: Range): Range {
    const { around, writer } = this.#desk
    if (range.startContainer !== around.element || range.startOffset) return range
    const { endContainer, endOffset } = range
    const turned = document.createRange()
    turned.selectNodeContents(writer.text)
    turned.setStart(endContainer, endOffset)
    return turned
  }

  /** It never covers the words. A phone puts its own menu at the words, so there the button stands at an edge of the window. */
  #putAt(range: Range): void {
    const { element } = this.#desk.around
    const button = this.#button
    const { top, bottom } = range.getBoundingClientRect()
    const { right } = [...range.getClientRects()].at(-1)!
    const panel = element.querySelector<HTMLElement>('.ubc-notes-panel > div')?.offsetHeight ?? 0
    const isFixed = matchMedia('(pointer: coarse)').matches
    button.toggleAttribute('data-ubc-fixed', isFixed)
    const size = button.offsetHeight + (isFixed ? 24 : 10)
    const isAbove = bottom + size > innerHeight - panel && top > size
    const { style } = button
    if (isFixed) {
      style.left = ''
      style.top = isAbove ? '1rem' : 'auto'
      style.bottom = isAbove ? 'auto' : `calc(${panel}px + 1rem)`
    } else {
      const all = element.getBoundingClientRect()
      style.bottom = ''
      style.top = `${(isAbove ? top - size : bottom + 10) - all.top}px`
      style.left = `${Math.max(0, Math.min(right - all.left - button.offsetWidth / 2, all.width - button.offsetWidth))}px`
    }
  }

  #lookSoon(): void {
    cancelAnimationFrame(this.#frame)
    this.#frame = requestAnimationFrame(() => this.look())
  }

  #onDown({ pointerType, target }: PointerEvent): void {
    this.#isTab = false
    this.#isDragging = pointerType === 'mouse' && target !== this.#button
  }

  #onKey({ key }: KeyboardEvent): void {
    this.#isTab = key === 'Tab' || (this.#isTab && /^(Alt|Shift)$/.test(key))
  }

  #onUp(): void {
    this.#isDragging = false
    this.#lookSoon()
    if (this.#isHeld)
      setTimeout(() => {
        this.#isHeld = false
        this.look()
      }, 400) // the finger went away from the button, so no click comes
  }
}

/** Makes the part that knows what is selected in the text of one element. */
export const makeSelected = (desk: Needs): Selected => new SelectedWords(desk)
