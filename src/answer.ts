// What the elements that take answers share: the browser's own checks, with the message in the page too.
import { UbcElement, setText } from './base.ts'
import { setLanguage } from './language.ts'

export type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

/** The first control of the form that the browser refuses. It moves the focus to this one. It skips a control that nobody sees. */
const firstWrong = (form: HTMLFormElement | null) =>
  ([...(form?.elements ?? [])] as HTMLInputElement[]).find(
    (each) => each.willValidate && !each.validity.valid && each.checkVisibility(),
  )

/** How far a header that stays in place covers the top of a part, in px. */
export function coverOf(part: Element): number {
  const { left, top, width } = part.getBoundingClientRect()
  const place = [left + width / 2, top + 1] as const
  let cover = document.elementFromPoint(...place)
  for (;;) {
    // the header can be inside an element, as in ubc-app
    const inside = cover?.shadowRoot?.elementFromPoint(...place)
    if (!inside || !cover!.shadowRoot!.contains(inside)) break
    cover = inside
  }
  for (
    ;
    cover && !cover.contains(part);
    cover = cover.assignedSlot ?? cover.parentElement ?? (cover.getRootNode() as ShadowRoot).host ?? null
  )
    if (/fixed|sticky/.test(getComputedStyle(cover).position)) return cover.getBoundingClientRect().bottom - top
  return 0
}

// An extra has its own copy of this file, in the same page. So each copy gives ids of its own, and all copies share one list of notes.
const own = Math.random().toString(36).slice(2, 8)
let notes = 0
/** The notes that our elements made. A copy of an element, as `cloneNode` makes it, has copies of its notes, and those are not in this set. */
const made: WeakSet<Element> = ((globalThis as unknown as Record<symbol, WeakSet<Element>>)[Symbol.for('ubc-notes')] ??=
  new WeakSet())

/** A note in the page, not in the shadow root: `aria-describedby` cannot point into a shadow root. */
export function makeNote(tag: string, className = ''): HTMLElement {
  const note = document.createElement(tag)
  note.id = `ubc-note-${own}-${++notes}`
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
  /** The error shows now. `check` can set it, to show an error before the person sends the form. */
  protected asked = false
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
      this.asked = false
      this.wasReset()
    })
  }

  constructor() {
    super()
    for (const name of ['input', 'change']) this.addEventListener(name, this.#again)
    this.addEventListener(
      'invalid',
      (event) => {
        const control = event.target as Control
        if (!this.controls().includes(control)) return
        // A script can check the form at each key too. Then the person is in this control already, and the page must not move.
        const isNews = !this.asked || this.focused !== control
        this.asked = true
        this.refresh()
        // In the next frame, because ubc-choice can open a closed day for this event.
        if (isNews)
          requestAnimationFrame(() => {
            if (control === firstWrong(control.form)) this.bringIntoView(control)
          })
      },
      true,
    )
    new MutationObserver(() => this.changed()).observe(this, {
      subtree: true,
      childList: true,
      attributeFilter: ['name', 'type', 'value', 'disabled', 'required', 'maxlength', 'data-mark', 'data-explains'],
    })
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#removeCopies()
    this.#root = this.getRootNode()
    this.#listen('addEventListener')
  }

  disconnectedCallback(): void {
    this.#listen('removeEventListener')
  }

  #listen(how: 'addEventListener' | 'removeEventListener'): void {
    // A script can change an answer with no event. A press on the button comes before the browser's check.
    // A key can move the focus, and ubc-choice waits for that.
    for (const name of ['click', 'keyup']) this.#root?.[how](name, this.#again, true)
    this.#root?.[how]('reset', this.#afterReset)
    window[how]('pageshow', this.#again) // the back button can put answers in with no event
  }

  protected get focused(): Element | null {
    return (this.getRootNode() as Document | ShadowRoot).activeElement
  }

  /**
   * Brings the question, its error and its control into view. The browser scrolls to the control alone, and then the words
   * of the errors move the page. All the errors are in their place now.
   */
  protected bringIntoView(control: HTMLElement): void {
    if (this.focused !== control) return // a script checked the form, and the person is somewhere else
    this.scrollIntoView({ behavior: 'instant' })
    const cover = coverOf(this)
    if (cover <= 0) return
    this.style.scrollMarginBlockStart = `calc(${cover}px + ${getComputedStyle(this).scrollMarginBlockStart})`
    this.scrollIntoView({ behavior: 'instant' })
    this.style.scrollMarginBlockStart = ''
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

  protected wasReset(): void {
    this.refresh()
  }

  protected refresh(): void {
    this.check()
    const controls = this.controls()
    const wrong = controls.filter((control) => control.willValidate && !control.validity.valid)
    if (!wrong.length) this.asked = false
    if (this.asked) {
      const [first] = wrong as [Control]
      setText(this.#error, first.validationMessage)
      // These are our words, words of the page, or words of the browser.
      setLanguage(
        this.#error,
        first.validationMessage === ours.get(first)
          ? 'en'
          : first.validity.customError
            ? undefined
            : navigator.language,
      )
      if (!this.contains(this.#error)) this.place(this.#error)
    } else this.#error.remove()
    for (const control of controls) describe(control, this.#error, this.asked && wrong.includes(control))
  }
}
