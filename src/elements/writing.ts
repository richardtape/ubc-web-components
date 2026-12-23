import { UbcAnswer, describe, makeNote, setProblem, spoken } from '../answer.ts'
import { setText } from '../base.ts'
import { currentToken, hour, keyOf, readCopy, readDraft, removeCopy, removeDraft, removeEverything, removeOldCopies, writeCopy, writeDraft, type Copy } from '../draft.ts'

try { removeOldCopies() } catch { /* no storage, so no copies */ }

const offers = {
  sent: ['You sent words from this box a short time ago. If they did not arrive, put them back with the button after the box.', 'Put back the words you sent', 'Remove the words you sent'],
  draft: ['This browser has an earlier draft of this answer, which was not sent. Put it back with the button after the box.', 'Put back the earlier draft', 'Remove the earlier draft'],
} as const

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
 * **The draft.** `keep` keeps two things, for this address with its query, this `keep` and this `name`:
 * - the *draft*, in this browser: words that were not sent;
 * - one *copy*, in this tab, for one hour: the words that were sent, or an earlier draft. A newer copy replaces it.
 *   While the box has other words, two buttons offer to put the copy back or to remove it. The offer does not show the words.
 *
 * | When | The box | The draft | The copy |
 * |---|---|---|---|
 * | a person writes | | is saved | stays |
 * | a person puts the copy back | gets the copy | is the copy | is the words that were in the box |
 * | the form is sent, and the page closes | | is removed | is the sent words |
 * | a script or the browser stops the form | | stays | stays |
 * | the page opens again | gets the draft | stays | is offered |
 * | the server sends newer words, or a person writes before the script loads | stays | is removed, or is the words in the box | is the old draft |
 * | `clear()` | stays | is removed | is removed |
 * | the form is reset | gets the server's words | is removed | is removed |
 * | `keep`, `name` or the address changes | gets the other draft, if it is empty | stays with its own key | stays with its own key |
 * | the back button shows the page after sign-out | gets the server's words | | |
 *
 * - A browser does not tell if sent words arrived. So the copy is offered after a good send too, if the box is empty.
 *   Show the words that the server has, and there is no offer.
 * - The sent words are worth more than an earlier draft, because the person chose to send them.
 * - A script that sends the words itself calls `clear()` after its server has them. `form.submit()` sends no event, so
 *   use `requestSubmit()`.
 *
 * **Sign-out on a computer that people share.** Write `autocomplete="off"` on the textarea, or the browser puts the
 * words back by itself when a person goes back. Load ubc.js on the page that the person sees after sign-out, and this
 * script. It removes every draft and copy of this site, and the page needs no box:
 * `customElements.whenDefined('ubc-writing').then((writing) => writing.clearAll())`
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
    .offer button { margin-block-end: var(--ubc-space-2); margin-inline-end: var(--ubc-space-2) }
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
  /** The form was sent, and the page is still open. */
  #sent: { event: SubmitEvent; text: string; token: string | undefined } | undefined
  /** This browser kept the words, or `clear` removed them. So if storage is empty later, somebody cleared it. */
  #isKept = false
  #expires: ReturnType<typeof setTimeout> | undefined
  #offer = document.createElement('div')
  #why = document.createElement('p')
  #putBack = document.createElement('button')
  #remove = document.createElement('button')
  #offerNote = makeNote('span')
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
    this.#offer.hidden = this.#offerNote.hidden = true
    this.#putBack.type = this.#remove.type = 'button'
    this.#putBack.addEventListener('click', () => this.#takeOffer())
    this.#remove.addEventListener('click', () => this.#removeOffer())
    this.#offer.append(this.#why, this.#putBack, this.#remove)
    this.shadowRoot.append(document.createElement('slot'), this.#count, this.#end, this.#offer, this.#said)
    this.addEventListener('input', (event) => {
      if (event.target !== this.#textarea) return
      this.#sent = undefined
      this.#open()
      this.#save()
      this.refresh()
      this.#fit()
      if (event.isTrusted) this.#showLastLine() // a script that changes the words does not move the page
      this.#say(() => (this.#isNear ? this.#count.textContent! : ''), 1000)
    })
  }

  connectedCallback(): void {
    super.connectedCallback()
    const root = this.getRootNode()
    this.#form = root === document ? window : root // first in line, so no script can hide the event from us
    this.#form.addEventListener('submit', this.#onSubmit, true)
    addEventListener('pagehide', this.#onLeave)
    addEventListener('pageshow', this.#onReturn)
    this.#sizes.observe(this)
  }

  disconnectedCallback(): void {
    super.disconnectedCallback()
    this.#form?.removeEventListener('submit', this.#onSubmit, true)
    removeEventListener('pagehide', this.#onLeave)
    removeEventListener('pageshow', this.#onReturn)
    this.#sizes.disconnect()
    clearTimeout(this.#waiting)
    clearTimeout(this.#expires)
    this.#letGo()
  }

  /**
   * Removes the draft and the copy of this box, in this tab. The words stay in the box, and the next key press saves
   * them again. It never puts words in the box, so it is safe before the element draws. For sign-out, use `clearAll`.
   */
  clear(): void {
    this.#sent = undefined // words on their way are not kept either
    const key = this.#findKey()
    this.#clearFirst = key === undefined && this.hasAttribute('keep')
    for (const each of new Set([key, this.#key])) if (each !== undefined) this.#store(() => { removeDraft(each); removeCopy(each) })
    this.#isKept = true
    this.refresh()
  }

  /** Removes every draft and every copy of this site from this browser. Call it when a person signs out, on any page. */
  static clearAll(): void {
    for (const writing of keepers.values()) writing.clear()
    try { removeEverything() } catch { /* no storage, so no drafts */ }
  }

  get #textarea(): HTMLTextAreaElement | null { return this.querySelector('textarea') }

  protected controls(): HTMLTextAreaElement[] { return this.#textarea ? [this.#textarea] : [] }

  protected place(error: HTMLElement): void { this.append(error) }

  protected wasReset(): void {
    this.clear()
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
    if (this.hasAttribute('keep') && !textarea.hasAttribute('autocomplete')) {
      this.warn('has keep, so write autocomplete="off" on its textarea. Without it, the back button can show the words after a person signs out.')
      textarea.autocomplete = 'off'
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

  #onSubmit = (event: Event) => {
    const textarea = this.#textarea
    if (!textarea || this.#key === undefined || event.target !== textarea.form) return
    const { submitter } = event as SubmitEvent
    const method = submitter?.getAttribute('formmethod') ?? textarea.form!.getAttribute('method')
    const posts = !textarea.matches(':disabled') && textarea.name !== '' && method?.toLowerCase() !== 'dialog'
    this.#sent = posts ? { event: event as SubmitEvent, text: textarea.value, token: this.#store(currentToken) } : undefined
  }

  /** The page closes. If the form was sent, and no script stopped it later, the words are on their way. */
  #onLeave = () => {
    const sent = this.#sent
    const key = this.#key
    this.#sent = undefined
    if (!sent || sent.event.defaultPrevented || key === undefined) return
    const { text, token } = sent
    this.#store(() => { // the copy comes first: if it fails, the draft stays
      if (text.trim() && text !== this.#opened!.defaultValue) writeCopy(key, { kind: 'sent', text, at: Date.now() }, token)
      else removeCopy(key)
      removeDraft(key)
    })
  }

  /** The page comes back from the page cache with its old words. If storage was cleared, they belong to nobody now. */
  #onReturn = ({ persisted }: PageTransitionEvent) => {
    const key = this.#key
    if (!persisted || key === undefined || !this.#isKept) return
    if (this.#store(() => !readDraft(key) && !readCopy(key))) this.#fill(this.#opened!.defaultValue)
  }

  #findKey(): string | undefined {
    const keep = this.getAttribute('keep')
    const name = this.getAttribute('name') || this.#textarea?.name
    return keep === null || name === undefined ? undefined : keyOf(keep, name)
  }

  #letGo(): void {
    if (this.#key !== undefined && keepers.get(this.#key) === this) keepers.delete(this.#key)
    this.#key = this.#opened = undefined
  }

  /** Finds the draft of this box. It goes in the box, or it is the copy when the box has other words. */
  #open(): void {
    const textarea = this.#textarea
    const key = textarea ? this.#findKey() : undefined
    if (key === this.#key && (key === undefined || textarea === this.#opened)) return
    const isFirst = this.#key === undefined
    this.#letGo()
    if (!textarea || key === undefined) return
    if (keepers.get(key)?.isConnected) return this.warn(`has the same name and the same keep="${this.getAttribute('keep')}" as another one on this page, so it keeps no draft. Give each its own keep.`)
    keepers.set(key, this)
    this.#key = key
    this.#opened = textarea
    if (this.#clearFirst) return this.clear()

    const draft = this.#store(() => readDraft(key))
    if (!draft) return
    if (textarea.value === textarea.defaultValue && draft.from === textarea.defaultValue) {
      if (draft.text !== textarea.value) this.#fill(draft.text)
      return
    }
    this.#keepAsCopy('draft', draft.text)
    // When the key changed, the words in the box can belong to the old key. They are saved when the person writes more.
    if (isFirst) this.#save()
  }

  #keepAsCopy(kind: Copy['kind'], text: string): void {
    const key = this.#key!
    if (this.#isNew(text)) this.#store(() => writeCopy(key, { kind, text, at: Date.now() }))
  }

  /** Whether a person can lose these words: the box does not have them, and does not begin with them. */
  #isNew(text: string): boolean { return !this.#textarea!.value.startsWith(text.trim()) }

  /** What the person can put back now. It is read from storage each time, so it is never older than storage. */
  get #offered(): Copy | undefined {
    const key = this.#key
    if (key === undefined || this.#textarea !== this.#opened || this.#opened!.matches(':disabled, :read-only')) return undefined
    const copy = this.#store(() => readCopy(key))
    return copy && this.#isNew(copy.text) ? copy : undefined
  }

  #showOffer(): void {
    const copy = this.#offered
    const wasHidden = this.#offer.hidden
    this.#offer.hidden = !copy
    clearTimeout(this.#expires)
    if (copy) {
      const [why, putBack, remove] = offers[copy.kind]
      for (const part of [this.#why, this.#offerNote]) setText(part, why)
      setText(this.#putBack, putBack)
      setText(this.#remove, remove)
      if (!this.contains(this.#offerNote)) this.append(this.#offerNote)
      if (wasHidden) this.#say(() => why, 100) // a new live region needs a moment before it speaks
      this.#expires = setTimeout(() => this.#showOffer(), copy.at + hour - Date.now())
    } else this.#offerNote.remove()
    if (this.#textarea) describe(this.#textarea, this.#offerNote, copy !== undefined)
  }

  /** The words that were in the box become the copy, so the person can change their mind. */
  #takeOffer(): void {
    const copy = this.#offered
    if (!copy) return this.#showOffer()
    const { value, defaultValue } = this.#opened!
    this.#store(() => removeCopy(this.#key!))
    this.#fill(copy.text)
    if (value !== defaultValue) this.#keepAsCopy('draft', value)
    this.refresh()
    this.#opened!.focus()
    this.#opened!.setSelectionRange(copy.text.length, copy.text.length)
    this.#showLastLine()
    this.#say(() => 'The words are back in the box.')
  }

  #removeOffer(): void {
    this.#store(() => removeCopy(this.#key!))
    this.refresh()
    this.#textarea?.focus()
    this.#say(() => 'The words are removed.')
  }

  #say(words: () => string, after = 0): void {
    clearTimeout(this.#waiting)
    this.#waiting = setTimeout(() => setText(this.#said, words()), after)
  }

  #fill(text: string): void {
    this.#opened!.value = text
    this.#opened!.dispatchEvent(new Event('input', { bubbles: true })) // as when a person writes: an app can listen
  }

  #save(): void {
    const key = this.#key
    if (key === undefined || this.#textarea !== this.#opened) return
    const { value: text, defaultValue: from } = this.#opened!
    this.#isKept = this.#store(() => {
      if (text === from) removeDraft(key)
      else writeDraft(key, { text, from })
      return true
    }) === true
    if (!this.#isKept) this.#opened!.autocomplete = 'on' // then the browser is the only one that can put the words back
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
