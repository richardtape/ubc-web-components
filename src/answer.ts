// What the elements that take answers share: the browser's own checks, with the message in the page too.
import { UbcElement, setText } from './base.ts'

export type Control = HTMLInputElement | HTMLTextAreaElement

let notes = 0
/** The notes that an element here made. A copy of an element, as `cloneNode` makes it, has copies of its notes, and those are not in this set. */
const made = new WeakSet<Element>()

/** A note in the page, not in the shadow root: `aria-describedby` cannot point into a shadow root. */
export function makeNote(tag: string, className = ''): HTMLElement {
  const note = document.createElement(tag)
  note.id = `ubc-note-${++notes}`
  if (className) note.className = className
  made.add(note)
  return note
}

/** Adds the note to what describes this control, or takes it away. It keeps the notes of the page. */
export function describe(control: Element, note: Element, on: boolean): void {
  const ids = (control.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id && id !== note.id)
  if (on) ids.push(note.id)
  const now = ids.join(' ')
  if (now === (control.getAttribute('aria-describedby') ?? '')) return
  if (now) control.setAttribute('aria-describedby', now)
  else control.removeAttribute('aria-describedby')
}

const ours = new WeakMap<Control, string>()

/** Sets our own message on a control. It never touches a message that the page set. */
export function setProblem(control: Control, message: string): void {
  if (control.validity.customError && control.validationMessage !== ours.get(control)) return
  if ((ours.get(control) ?? '') === message) return
  control.setCustomValidity(message)
  ours.set(control, message)
}

/**
 * The base of an element that takes an answer. The controls stay in the page, so the form posts them itself.
 *
 * The browser checks the form, stops it, moves the focus and shows its message. That message goes away by itself, so
 * this shows the same words in the page until the answer is good.
 */
export abstract class UbcAnswer extends UbcElement {
  #error = makeNote('p', 'ubc-error')
  #asked = false
  #root: Node | undefined
  /** Not for a press on a button of this element. That button looks for itself, and it must do what its words say. */
  #again = (event: Event) => {
    const [target] = event.composedPath()
    if (!(target instanceof Node && this.shadowRoot.contains(target))) this.refresh()
  }
  /** The browser empties the form after the event, if no script stopped it. */
  #afterReset = (event: Event) => {
    if (!this.controls().some((control) => control.form === event.target)) return
    setTimeout(() => {
      if (event.defaultPrevented) return
      this.#asked = false
      this.wasReset()
    })
  }

  constructor() {
    super()
    for (const name of ['input', 'change']) this.addEventListener(name, this.#again)
    this.addEventListener('invalid', (event) => {
      if (!this.controls().includes(event.target as Control)) return
      this.#asked = true
      this.refresh()
    }, true)
    new MutationObserver(() => this.changed()).observe(this, {
      subtree: true, childList: true, attributeFilter: ['name', 'type', 'value', 'disabled', 'required', 'maxlength', 'data-mark', 'data-explains'],
    })
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#removeCopies()
    this.#root = this.getRootNode()
    // A script can change an answer with no event. A press on the button comes before the browser's check.
    this.#root.addEventListener('click', this.#again, true)
    this.#root.addEventListener('reset', this.#afterReset)
    addEventListener('pageshow', this.#again) // the back button can put answers in with no event
  }

  disconnectedCallback(): void {
    this.#root?.removeEventListener('click', this.#again, true)
    this.#root?.removeEventListener('reset', this.#afterReset)
    removeEventListener('pageshow', this.#again)
  }

  /** Nothing changes the notes of another element, so an old error in a copy would stay for ever. */
  #removeCopies(): void {
    for (const note of this.querySelectorAll('[id^="ubc-note-"]')) {
      if (made.has(note)) continue
      for (const control of this.querySelectorAll('[aria-describedby]')) describe(control, note, false)
      note.remove()
    }
  }

  /** The inputs of the page that this element looks after. */
  protected abstract controls(): Control[]
  /** Sets our messages on the controls, with `setProblem`. */
  protected abstract check(): void
  /** Puts the message in the page. */
  protected abstract place(error: HTMLElement): void

  protected wasReset(): void { this.refresh() }

  protected refresh(): void {
    this.check()
    const controls = this.controls()
    const wrong = controls.filter((control) => control.willValidate && !control.validity.valid)
    if (!wrong.length) this.#asked = false
    if (this.#asked) {
      setText(this.#error, wrong[0]!.validationMessage)
      if (!this.contains(this.#error)) this.place(this.#error)
    } else this.#error.remove()
    for (const control of controls) describe(control, this.#error, this.#asked && wrong.includes(control))
  }
}
