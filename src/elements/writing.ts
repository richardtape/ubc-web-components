import { UbcAnswer, describe, makeNote, setProblem, spoken } from '../answer.ts'
import { setText } from '../base.ts'
import { hour, isFresh, keyOf, moveToTab, readCopy, readDraft, removeAll, removeCopy, removeDraft, removeOldCopies, writeDraft, type Copy } from '../draft.ts'

try { removeOldCopies() } catch { /* no storage, so no copies */ }

const offers = {
  sent: ['You sent this a short time ago. If it did not arrive, put your words back.', 'Put back the words you sent'],
  older: ['This browser has an earlier draft of this answer, which was not sent.', 'Put back the earlier draft'],
  replaced: ['The words that were in the box before are still here.', 'Put back the words that were here'],
} as const
type Offer = { kind: keyof typeof offers; text: string }

const both = (first: string, second: string | undefined) => (second && second !== first ? `${first}\n\n${second}` : first)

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
 * **The draft.** Each key press saves it in `localStorage`, for this address without its hash, this `keep` and this
 * `name`. The query is a part of the address, so `/quiz?id=1` and `/quiz?id=2` do not mix.
 * - It stays when the browser or a script stops the form. A script that sends the words itself calls `clear()` after its
 *   server has them. `form.submit()` sends no event, so use `requestSubmit()`.
 * - It leaves `localStorage` when the page closes after the form is sent. A browser does not tell if the words arrived.
 *   So this tab keeps a copy for one hour. If the box then opens with other words, a button offers to put the copy back.
 *   The words do not show before the person presses it. New words, a reset, `clear()` and the hour remove the copy.
 * - Words that are already in the box stay, from the person or newer ones from the server. The draft is then offered with
 *   a button. It goes when the person sends the form.
 * - When `keep`, `name` or the address changes, the draft moves with the words that are in the box. If the app put other
 *   words in the box, the draft stays with its own question.
 *
 * **A computer that people share.** Put the person in `keep`, such as `keep="week-3-4711"`. When the person signs out,
 * wait for the element, then clear:
 * `customElements.whenDefined('ubc-writing').then(() => box.clear())`. Before that, the element has no `clear`.
 * On a page with no box, remove the keys that begin with `ubc-writing ` from `localStorage` and `sessionStorage`.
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
    .offer { margin-block: var(--ubc-space-2) 0 }
    .offer p { margin: 0 0 var(--ubc-space-2) }
    button {
      max-inline-size: 100%;
      min-block-size: var(--ubc-control-height, 3rem);
      padding: var(--ubc-space-2) 1.375rem;
      border: var(--ubc-control-edge-width, 2px) solid var(--ubc-control-edge, var(--ubc-color-control));
      border-radius: var(--ubc-control-radius, var(--ubc-radius));
      background: transparent;
      color: var(--ubc-button-quiet-text, var(--ubc-color-text));
      font: inherit;
      font-weight: var(--ubc-button-weight, 700);
      line-height: 1.25;
      cursor: pointer;
    }
    ${spoken}
  `
  #count = document.createElement('p')
  #said = document.createElement('p')
  #end = document.createElement('div')
  #limit = makeNote('span')
  #waiting: ReturnType<typeof setTimeout> | undefined
  #key: string | undefined
  #opened: HTMLTextAreaElement | undefined
  /** `clear` was called before the box was ready. */
  #clearFirst = false
  /** The last time that the form was sent, until the person writes more. */
  #sent: { event: SubmitEvent; text: string } | undefined
  #copy: Copy | undefined
  #older: Offer | undefined
  #isFilling = false
  #expires: ReturnType<typeof setTimeout> | undefined
  #offer = document.createElement('div')
  #why = document.createElement('p')
  #putBack = document.createElement('button')
  #form: EventTarget | undefined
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
    this.#offer.className = 'offer'
    this.#putBack.type = 'button'
    this.#putBack.addEventListener('click', () => this.#takeOffer())
    this.#offer.append(this.#why, this.#putBack)
    this.shadowRoot.append(document.createElement('slot'), this.#count, this.#end, this.#offer, this.#said)
    this.addEventListener('input', (event) => {
      if (event.target !== this.#textarea) return
      this.#sent = undefined
      this.#open(event.isTrusted)
      if (!this.#isFilling && this.#copy && this.#textarea!.value !== this.#textarea!.defaultValue) this.#dropCopy()
      this.#save()
      this.refresh()
      this.#fit()
      if (event.isTrusted) this.#showLastLine() // a script that changes the words does not move the page
      clearTimeout(this.#waiting)
      this.#waiting = setTimeout(() => setText(this.#said, this.#isNear ? this.#count.textContent! : ''), 1000)
    })
  }

  connectedCallback(): void {
    super.connectedCallback()
    const root = this.getRootNode()
    this.#form = root === document ? window : root // first in line, so no script can hide the event from us
    this.#form.addEventListener('submit', this.#onSubmit, true)
    addEventListener('pagehide', this.#onLeave)
    this.#sizes.observe(this)
  }

  disconnectedCallback(): void {
    super.disconnectedCallback()
    this.#form?.removeEventListener('submit', this.#onSubmit, true)
    removeEventListener('pagehide', this.#onLeave)
    this.#sizes.disconnect()
    clearTimeout(this.#waiting)
    clearTimeout(this.#expires)
    this.#letGo()
  }

  /**
   * Removes the draft and the copy of sent words from this browser. The words stay in the box, and the next key press
   * keeps them again. It never puts a draft in the box, so it is safe to call before the element draws.
   */
  clear(): void {
    if (this.#opened === undefined) this.#clearFirst = this.hasAttribute('keep')
    for (const key of [this.#key, this.#findKey()]) { // the address can be new
      if (key === undefined) continue
      const keeper = keepers.get(key)
      if (!keeper?.isConnected || keeper === this) this.#store(() => removeAll(key)) // not the draft of another box
    }
    this.#forget()
  }

  get #textarea(): HTMLTextAreaElement | null { return this.querySelector('textarea') }

  protected controls(): HTMLTextAreaElement[] { return this.#textarea ? [this.#textarea] : [] }

  protected place(error: HTMLElement): void { this.append(error) }

  protected wasReset(): void {
    this.clear()
    this.refresh()
    this.#fit()
  }

  protected check(): void {
    const textarea = this.#textarea
    const max = this.#max
    this.#count.hidden = !textarea || max === undefined
    this.#showOffer()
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
    if (name && textarea.name !== name) {
      this.warn(`has a textarea with name="${textarea.name}", and changed it to name="${name}". Write that in the HTML too: without the script, the form posts what is there.`)
      textarea.name = name
    }
    if (!textarea.name) this.warn('has a textarea with no name, so the form does not post the words. Write name="…" on both.')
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

  #onSubmit = (event: Event) => {
    const textarea = this.#textarea
    if (!textarea || event.target !== textarea.form) return
    const { submitter } = event as SubmitEvent
    const method = submitter?.getAttribute('formmethod') ?? textarea.form!.getAttribute('method')
    const posts = !textarea.matches(':disabled') && textarea.name !== '' && method?.toLowerCase() !== 'dialog'
    this.#sent = posts ? { event: event as SubmitEvent, text: textarea.value } : undefined
  }

  /** The page closes. If the form was sent, and no script stopped it later, the words are on their way. */
  #onLeave = () => {
    const sent = this.#sent
    this.#sent = undefined
    if (!sent || sent.event.defaultPrevented) return
    this.#open()
    const key = this.#key
    if (key === undefined || !sent.text.trim() || sent.text === this.#opened!.defaultValue) return
    const copy = this.#store(() => moveToTab(key, sent.text))
    if (!copy) return
    this.#older = undefined
    this.#keepCopy(copy)
  }

  #findKey(): string | undefined {
    const keep = this.getAttribute('keep')
    const name = this.getAttribute('name') || this.#textarea?.name
    return keep === null || name === undefined ? undefined : keyOf(keep, name)
  }

  #letGo(): void {
    if (this.#key !== undefined && keepers.get(this.#key) === this) keepers.delete(this.#key)
    this.#key = this.#opened = undefined
    this.#forget()
  }

  #forget(): void {
    clearTimeout(this.#expires)
    this.#copy = this.#older = undefined
    this.#showOffer()
  }

  /** Finds what this browser keeps for this box, and puts it in the box or offers it. `isEdit`: a person just changed the words. */
  #open(isEdit = false): void {
    const textarea = this.#textarea
    const key = textarea ? this.#findKey() : undefined
    if (key === this.#key && (key === undefined || textarea === this.#opened)) return
    const before = textarea === this.#opened ? this.#key : undefined
    this.#letGo()
    if (!textarea) return
    const { value, defaultValue } = textarea
    const keeper = key === undefined ? undefined : keepers.get(key)
    if (keeper?.isConnected) return this.warn(`has the same name and the same keep="${this.getAttribute('keep')}" as another one on this page, so it keeps no draft. Give each its own keep.`)

    // The draft moves with its words.
    const moved = before === undefined ? undefined : this.#store(() => readDraft(before))
    const follows = moved !== undefined && (isEdit || moved.text === value)
    if (follows) this.#store(() => removeDraft(before!))
    if (key === undefined) return
    keepers.set(key, this)
    this.#key = key
    this.#opened = textarea
    if (this.#clearFirst) {
      this.#clearFirst = false
      this.#store(() => removeAll(key))
    }

    const draft = this.#store(() => readDraft(key))
    if (draft && draft.from === defaultValue && value === defaultValue) {
      this.#offerOlder(draft.older)
      if (draft.text !== value) this.#fill(draft.text)
    } else if (draft) this.#offerOlder(draft.text === draft.from ? draft.older : both(draft.text, draft.older))
    if (follows) this.#offerOlder(both(this.#older?.text ?? '', moved.older).trim())
    if (draft || follows) this.#save()

    const copy = this.#store(() => readCopy(key))
    if (copy) this.#keepCopy(copy)
  }

  #offerOlder(text: string | undefined, kind: 'older' | 'replaced' = 'older'): void {
    this.#older = text?.trim() ? { kind, text } : undefined
  }

  #keepCopy(copy: Copy): void {
    this.#copy = copy
    clearTimeout(this.#expires)
    this.#expires = setTimeout(() => { this.#dropCopy(); this.#showOffer() }, copy.at + hour - Date.now())
  }

  #dropCopy(): void {
    clearTimeout(this.#expires)
    this.#copy = undefined
    const key = this.#key
    if (key !== undefined) this.#store(() => removeCopy(key))
  }

  /** What the person can put back now. Words that are already in the box are not offered. */
  get #offered(): Offer | undefined {
    const textarea = this.#textarea
    if (!textarea || textarea.matches(':disabled, :read-only')) return undefined
    if (this.#copy && isFresh(this.#copy) && this.#copy.text !== textarea.value) return { kind: 'sent', text: this.#copy.text }
    return this.#older?.text === textarea.value ? undefined : this.#older
  }

  #showOffer(): void {
    const offer = this.#offered
    this.#offer.hidden = !offer
    if (!offer) return
    const [why, button] = offers[offer.kind]
    setText(this.#why, why)
    setText(this.#putBack, button)
  }

  /** Puts the words back. The words that were in the box are offered next, so nothing is lost. */
  #takeOffer(): void {
    const textarea = this.#textarea
    const offer = this.#offered
    if (!textarea || !offer) return
    const { value } = textarea
    if (offer.kind === 'sent') this.#dropCopy()
    else this.#older = undefined
    if (value.trim()) this.#offerOlder(both(value, this.#older?.text), 'replaced')
    this.#fill(offer.text)
    textarea.focus()
    textarea.setSelectionRange(offer.text.length, offer.text.length)
    this.#showLastLine()
    setText(this.#said, 'The words are back in the box.')
  }

  #fill(text: string): void {
    this.#isFilling = true
    this.#textarea!.value = text
    this.#textarea!.dispatchEvent(new Event('input', { bubbles: true })) // as when a person writes: an app can listen
    this.#isFilling = false
  }

  #save(): void {
    const key = this.#key
    if (key === undefined || this.#textarea !== this.#opened) return
    const { value: text, defaultValue: from } = this.#opened!
    const older = this.#older && this.#older.text !== from && this.#older.text !== text ? { older: this.#older.text } : {}
    this.#store(() => writeDraft(key, { text, from, ...older }))
  }

  /** Storage can be full, blocked or absent. Then there is no draft, and all else works. */
  #store<T>(use: () => T): T | undefined {
    try {
      return use()
    } catch {
      this.warn('cannot keep a draft: the storage of this browser is full or blocked.')
      return undefined
    }
  }
}
