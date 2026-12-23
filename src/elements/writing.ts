import { UbcAnswer, describe, makeNote, setProblem } from '../answer.ts'
import { setText } from '../base.ts'

type Draft = { text: string; from: string }

/** Which element keeps each draft. Two boxes on a page never keep the same one. */
const keepers = new Map<string, UbcWriting>()

const growsByItself = CSS.supports('field-sizing', 'content')

/**
 * An answer in a person's own words. It adds a count and a draft to the textarea inside it, which stays an ordinary
 * textarea: the form posts it, with the script and without it.
 *
 * **The count.** A character is what `maxlength` and `text.length` count, so an emoji is two or more. A form posts a
 * new line as two characters, so a server changes `\r\n` to `\n` before it counts. The element removes `maxlength`: it
 * cuts a long paste, and the person does not see that. All the words stay, and the form waits until they fit.
 *
 * **The draft.** Each key press saves it in `localStorage`, for this path, this `keep` and this `name`.
 * - It is removed when the page closes after the form is sent, when a reset button empties the box, and by `clear()`.
 * - It stays when the browser or a script stops the form, and when there is no network. A script that sends the words
 *   itself calls `clear()` after its server has them. `form.submit()` sends no event, so use `requestSubmit()`.
 * - The browser cannot tell whether the server accepted the words. A server that refuses them puts them in the next page.
 * - If the server's words in the textarea are not the words that the draft began from, they are newer: they stay, and
 *   the draft is removed. Words that a person or the browser already put in the box stay too.
 * - On a computer that people share, put the person in `keep`, such as `keep="week-3-4711"`, and call `clear()` when
 *   the person signs out.
 *
 * A script that changes the words must send an `input` event from the textarea, or the count and the draft are old.
 * @element ubc-writing
 * @attr {string} name - The name that the form posts. Give the textarea the same name. If it is different, the element changes it and warns.
 * @attr {number} max - The most characters. The person sees how many are left.
 * @attr {string} keep - Keeps a draft in this browser until the form is sent. Give each question its own `keep`.
 * @slot - A label and its textarea.
 */
export class UbcWriting extends UbcAnswer {
  static tag = 'ubc-writing'
  static observedAttributes = ['name', 'max', 'keep']
  static styles = `
    :host { display: block }
    .count { margin: 0; color: var(--ubc-color-muted); font-size: var(--ubc-text-s); font-variant-numeric: tabular-nums; text-align: end }
    .near { color: var(--ubc-color-text); font-weight: 700 }
    .over { color: var(--ubc-color-bad); font-weight: 700 }
    [role="status"] { position: absolute; inline-size: 1px; block-size: 1px; margin: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap }
  `
  #count = document.createElement('p')
  #said = document.createElement('p')
  #end = document.createElement('div')
  #limit = makeNote('span')
  #waiting: ReturnType<typeof setTimeout> | undefined
  #key: string | undefined
  #opened: HTMLTextAreaElement | undefined
  /** The last time that the form was sent, until the person writes more. */
  #sent: SubmitEvent | undefined
  #form: Node | undefined
  #width = 0
  #sizes = new ResizeObserver(([entry]) => {
    if (entry!.contentRect.width === this.#width) return
    this.#width = entry!.contentRect.width
    requestAnimationFrame(() => this.#fit())
  })

  constructor() {
    super()
    this.#count.className = 'count'
    this.#said.role = 'status'
    this.#limit.hidden = true // a description can be hidden, and a screen reader still says it
    this.shadowRoot.append(document.createElement('slot'), this.#count, this.#end, this.#said)
    this.addEventListener('input', (event) => {
      if (event.target !== this.#textarea) return
      this.#sent = undefined
      this.#save()
      this.#fit()
      if (event.isTrusted) this.#showLastLine() // a script that changes the words does not move the page
      clearTimeout(this.#waiting)
      this.#waiting = setTimeout(() => setText(this.#said, this.#isNear ? this.#count.textContent! : ''), 1000)
    })
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#form = this.getRootNode()
    this.#form.addEventListener('submit', this.#onSubmit)
    addEventListener('pagehide', this.#onLeave)
    this.#sizes.observe(this)
  }

  disconnectedCallback(): void {
    super.disconnectedCallback()
    this.#form?.removeEventListener('submit', this.#onSubmit)
    removeEventListener('pagehide', this.#onLeave)
    this.#sizes.disconnect()
    clearTimeout(this.#waiting)
    this.#letGo()
  }

  /** Removes the draft from this browser. The words stay in the box, and the next key press keeps them again. */
  clear(): void {
    this.#open()
    this.#store((storage, key) => storage.removeItem(key))
  }

  get #textarea(): HTMLTextAreaElement | null { return this.querySelector('textarea') }

  protected controls(): HTMLTextAreaElement[] { return this.#textarea ? [this.#textarea] : [] }

  protected place(error: HTMLElement): void { this.append(error) }

  protected wasReset(): void {
    this.refresh()
    this.#save()
    this.#fit()
  }

  protected check(): void {
    const textarea = this.#textarea
    const max = this.#max
    this.#count.hidden = !textarea || max === undefined
    if (!textarea) return
    if (max === undefined) return setProblem(textarea, '')
    const left = max - textarea.value.length
    const characters = Math.abs(left) === 1 ? 'character' : 'characters'
    setText(this.#count, `${Math.abs(left).toLocaleString('en')} ${characters} ${left < 0 ? 'too many' : 'left'}`)
    this.#count.className = `count ${left < 0 ? 'over' : this.#isNear ? 'near' : ''}`
    setProblem(textarea, left < 0 ? `Shorten this to ${max.toLocaleString('en')} characters or fewer.` : '')
  }

  protected render(): void {
    const textarea = this.#textarea
    if (!textarea) return this.warn('has nothing to write in. Put a <label> and a <textarea> inside it.')
    const name = this.getAttribute('name')
    if (name !== null && textarea.name !== name) {
      this.warn(`has a textarea with name="${textarea.name}", and changed it to name="${name}". Write that in the HTML too: without the script, the form posts what is there.`)
      textarea.name = name
    }
    const max = this.#max
    if (max === undefined) {
      if (this.hasAttribute('max')) this.warn(`has max="${this.getAttribute('max')}". Write a whole number, such as max="500".`)
      this.#limit.remove()
    } else {
      textarea.removeAttribute('maxlength')
      setText(this.#limit, `At most ${max.toLocaleString('en')} characters.`)
      if (!this.contains(this.#limit)) this.append(this.#limit)
    }
    describe(textarea, this.#limit, max !== undefined)
    this.#open()
    this.refresh()
    this.#fit()
  }

  get #max(): number | undefined {
    const max = Number(this.getAttribute('max'))
    return Number.isInteger(max) && max > 0 ? max : undefined
  }

  /** The last tenth, and at least the last 20 characters. */
  get #isNear(): boolean {
    const max = this.#max
    return max !== undefined && max - (this.#textarea?.value.length ?? 0) <= Math.max(20, max / 10)
  }

  /** Gives the box the height of its words, in a browser that cannot do it with `field-sizing`. */
  #fit(): void {
    const textarea = this.#textarea
    if (growsByItself || !textarea) return
    // The element keeps its height while the box is measured. So the page does not get shorter, and does not jump.
    this.style.minHeight = `${this.offsetHeight}px`
    textarea.style.height = '0'
    textarea.style.height = `${textarea.scrollHeight + textarea.offsetHeight - textarea.clientHeight}px`
    this.style.minHeight = ''
  }

  /** Not every browser scrolls to the line that a person writes when the box grows. */
  #showLastLine(): void {
    const textarea = this.#textarea!
    if (textarea.matches(':focus') && textarea.selectionEnd === textarea.value.length) this.#end.scrollIntoView({ block: 'nearest' })
  }

  #onSubmit = (event: Event) => { if (event.target === this.#textarea?.form) this.#sent = event as SubmitEvent }

  /** The page closes. If the form was sent, and no script stopped it later, the words are on their way. */
  #onLeave = () => {
    if (this.#sent && !this.#sent.defaultPrevented && navigator.onLine) this.#store((storage, key) => storage.removeItem(key))
    this.#sent = undefined
  }

  #letGo(): void {
    if (this.#key !== undefined && keepers.get(this.#key) === this) keepers.delete(this.#key)
    this.#key = this.#opened = undefined
  }

  /** Finds the draft of this box, and puts it in the box when the rule above says so. */
  #open(): void {
    const textarea = this.#textarea
    const keep = this.getAttribute('keep')
    const key = keep === null || !textarea ? undefined : `ubc-writing ${JSON.stringify([location.pathname, keep, textarea.name])}`
    if (key === this.#key && textarea === this.#opened) return
    this.#letGo()
    if (key === undefined || !textarea) return
    const keeper = keepers.get(key)
    if (keeper?.isConnected) return this.warn(`has the same name and the same keep="${keep}" as another one on this page, so it keeps no draft. Give each its own keep.`)
    keepers.set(key, this)
    this.#key = key
    this.#opened = textarea

    const draft = this.#read()
    if (!draft) return
    if (draft.from !== textarea.defaultValue) this.#store((storage) => storage.removeItem(key))
    else if (textarea.value === textarea.defaultValue) {
      textarea.value = draft.text
      textarea.dispatchEvent(new Event('input', { bubbles: true })) // as when a person writes: an app can listen
    }
  }

  #read(): Draft | undefined {
    const text = this.#store((storage, key) => storage.getItem(key))
    try {
      const draft = JSON.parse(text ?? 'null') as Draft | null
      if (typeof draft?.text === 'string' && typeof draft.from === 'string') return draft
    } catch { /* not ours */ }
    return undefined
  }

  #save(): void {
    const textarea = this.#textarea
    if (!textarea || textarea !== this.#opened) return
    const { value: text, defaultValue: from } = textarea
    if (text === from) this.#store((storage, key) => storage.removeItem(key))
    else this.#store((storage, key) => storage.setItem(key, JSON.stringify({ text, from } satisfies Draft)))
  }

  /** Storage can be full, blocked or absent. Then there is no draft, and all else works. */
  #store<T>(use: (storage: Storage, key: string) => T): T | undefined {
    if (this.#key === undefined) return undefined
    try {
      return use(localStorage, this.#key)
    } catch {
      this.warn('cannot keep a draft: the storage of this browser is full or blocked.')
      return undefined
    }
  }
}
