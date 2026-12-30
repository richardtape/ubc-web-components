import { UbcAnswer, describe, makeNote, setProblem } from '../answer.ts'
import { setText, type Setting } from '../base.ts'
import {
  currentToken,
  hour,
  keyOf,
  readCopy,
  readDraft,
  readToken,
  removeCopy,
  removeDraft,
  removeEverything,
  removeOldCopies,
  writeCopy,
  writeDraft,
  type Copy,
} from '../draft.ts'
import { quietButton } from '../quiet.ts'

try {
  removeOldCopies()
} catch {
  /* no storage, so no copies */
}

const offers = {
  sent: [
    'You sent words from this box a short time ago. If they did not arrive, put them back with the button after the box.',
    'Put back the words you sent',
    'Remove the words you sent',
  ],
  draft: [
    'This browser has an earlier draft of this answer, which was not sent. Put it back with the button after the box.',
    'Put back the earlier draft',
    'Remove the earlier draft',
  ],
} as const

/** Which element keeps each draft. Two boxes on a page never keep the same one. */
const keepers = new Map<string, UbcWriting>()

/** Kept words are compared in this form, on both sides. White space alone is never a different answer. */
const inOneLine = (text: string) => text.replace(/\s+/g, ' ').trim()

/** The server's words as `value` gives them: `defaultValue` can have `\r\n`, and `value` never has. */
const fromServer = (textarea: HTMLTextAreaElement) => textarea.defaultValue.replace(/\r\n?/g, '\n')

const layouts = ['toolbar', 'line']

/** Writes a slot only when it is new. An empty name leaves no attribute behind. */
const putIn = (part: Element, slot: string) => {
  if (part.slot === slot) return
  if (slot) part.slot = slot
  else part.removeAttribute('slot')
}

const growsByItself = CSS.supports('field-sizing', 'content')

/**
 * An answer in a person's own words. It adds a count and a draft to the textarea inside it. That stays an ordinary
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
 * | a person writes | | is saved | stays, or is the earlier draft that was on offer |
 * | a person puts words back | gets them | is these words | is the words that were in the box |
 * | the form is sent, and the page closes | | is removed, if only white space changed after that | is the sent words |
 * | the box was empty or not changed when the form was sent | | an earlier draft on offer is removed | stays, or is that draft |
 * | a script or the browser stops the form | | stays | stays |
 * | the page opens again | gets the draft | stays | is offered |
 * | the server sends other words | stays | stays, and is offered | stays |
 * | a person writes before the script loads | stays | is these words | is the old draft |
 * | `clear()` | stays | is removed | is removed |
 * | the form is reset | gets the server's words | is removed | is removed |
 * | `keep`, `name` or the address changes | gets the other draft, if it is empty | stays with its own key | stays with its own key |
 * | the back button shows the page after sign-out | opens again, with nothing of the first person | | |
 *
 * - The copy and its offer end after one hour, because other people can use the same computer. The words on offer are private.
 *   When the offer ends while one of its buttons has the focus, the focus goes to the box.
 * - A browser does not tell if sent words arrived. So the copy is offered after a good send too, if the box is empty.
 *   Show the words that the server has, and there is no offer.
 * - The sent words are worth more than an earlier draft, because the person chose to send them.
 * - A script that sends the words itself calls `clear()` after its server has them. `form.submit()` sends no event, so
 *   use `requestSubmit()`.
 *
 * **Sign-out on a computer that people share.** Write `autocomplete="off"` on the textarea, or the browser puts the
 * words back by itself when a person goes back. Load ubc.js on the page that the person sees after sign-out, and add
 * the script below. It removes every draft and copy of this site, and the page needs no box.
 *
 * `customElements.whenDefined('ubc-writing').then((writing) => writing.clearAll())`
 *
 * As a second protection, put the person in `keep`, such as `keep="week-3-4711"`. Then the next person has other drafts.
 *
 * **The tools.** Put a button of your app in `slot="tools"` or `slot="tools-end"`. Then one frame holds the words and the
 * tools. Write `type="button"` on each tool that does not send the form. A tool has words, or an icon with an `aria-label`.
 *
 * **What a person adds,** such as files, stands above the words in `<ul slot="added">`. Each line is
 * `<li><span>ice-core.csv</span><button type="button" aria-label="Remove ice-core.csv"></button></li>`. An empty button shows a cross. When a line comes, a
 * screen reader hears its first part, such as "ice-core.csv added". Your script removes a line, and then puts the focus on another part.
 *
 * | `layout` | What a person sees |
 * |---|---|
 * | `toolbar` | The words, and the tools below them |
 * | `line` | One row: tools, words, tools. Long words take the whole first row, and the tools go below |
 *
 * The count of `max` stands beside the tools. In `line`, it shows only near the limit, or when the words are long.
 * An error, the offer and the slot `below` stand below the frame.
 *
 * A script that changes the words must send an `input` event from the textarea, or the count and the draft are old.
 * @element ubc-writing
 * @attr {string} name - The name that the form posts. Give the textarea the same name. If it is different, the element changes it and warns.
 * @attr {number} max - The most characters. The person sees how many are left.
 * @attr {string} keep - Keeps a draft in this browser until the form is sent. Give each question its own `keep`.
 * @attr {"toolbar" | "line"} layout - Where the tools stand. The default is "toolbar". With no tools, it does nothing.
 * @slot - A label and its textarea. The textarea stands directly in the element when there are tools.
 * @slot box - The element puts the textarea here when there are tools. You do not write it.
 * @slot added - What a person added, such as files: a `<ul>` with a line for each. It stands in the frame, above the words.
 * @slot tools - Tools of your app, at the start of the toolbar.
 * @slot tools-end - Tools at the end of the toolbar, such as Send.
 * @slot below - Words below the frame.
 */
export class UbcWriting extends UbcAnswer {
  static tag = 'ubc-writing'
  static observedAttributes = ['name', 'max', 'keep', 'layout']
  // The settings, as properties. `define` makes them from the attributes.
  declare name: Setting
  declare max: Setting<number>
  declare keep: Setting
  declare layout: 'toolbar' | 'line' | null | undefined
  static styles = `
    :host { display: block; position: relative }
    .count { margin: 0; color: var(--ubc-color-muted); font-size: var(--ubc-text-s); font-variant-numeric: tabular-nums; text-align: end }
    .near { color: var(--ubc-color-text); font-weight: 700 }
    .over { color: var(--ubc-color-bad); font-weight: 700 }
    /* With no tools, the frame is not there for the page. theme.css has the look of the tools and of the textarea in it. */
    .frame:not(.tools) { display: contents }
    .tools, .tools slot { display: flex; flex-wrap: wrap; align-items: center; justify-content: end; gap: 0.125rem }
    /* ubc-speak sets --_writing-start, -end, -rest and -room while a person speaks. Then it has the whole row. */
    .tools [name="tools"] { display: var(--_writing-start, flex); justify-content: start; margin-inline-end: auto }
    .tools [name="tools-end"] { display: var(--_writing-end, flex) }
    .tools slot { flex: var(--_writing-room, 0 1 auto); min-inline-size: 0; max-inline-size: 100% }
    .tools .count { display: var(--_writing-rest, block); padding-inline: 0.25rem }
    .framed {
      padding: 0.25rem;
      border: var(--ubc-control-edge-width, 2px) solid var(--_writing-edge, var(--ubc-control-edge, var(--ubc-color-control)));
      border-radius: calc(var(--ubc-control-radius, var(--ubc-radius)) + 0.5rem);
      outline: var(--_writing-ring, none);
      outline-offset: 2px;
      background: var(--ubc-control-background, var(--ubc-color-page));
    }
    .framed :is([name="added"], [name="box"]) { display: block; flex: 1 0 100%; min-inline-size: 0 }
    .frame:not(.added) [name="added"] { display: none } /* or it is an empty row */
    .words [name="box"] { flex-basis: calc(100% + 0.5rem); max-inline-size: none; margin: -0.25rem -0.25rem 0.125rem; border-block-end: 1px solid var(--ubc-color-line) }
    .added [name="box"] { margin-block-start: 0 }
    .line { --_tool-radius: 2rem; border-radius: calc(var(--ubc-control-radius, var(--ubc-radius)) + 1.5rem) }
    .line:not(.long) { flex-wrap: nowrap }
    .line [name="box"] { display: var(--_writing-rest, block) }
    .line:not(.long) [name="box"] { flex: 1 1 0 }
    .line:not(.long) [name="tools"] { order: -1 }
    .line:not(.long) :is([name="tools"], [name="tools-end"]) { flex: var(--_writing-room, none); flex-wrap: nowrap }
    .line:not(.long) .count:not(.near, .over) { display: none }
    .offer { margin-block: var(--ubc-space-2) 0 }
    .offer p { margin: 0 0 var(--ubc-space-2) }
    .offer button { margin-block-end: var(--ubc-space-2); margin-inline-end: var(--ubc-space-2) }
    .offer button:disabled { opacity: 0.55; cursor: not-allowed }
    ${quietButton}
  `
  #count = document.createElement('p')
  #frame = document.createElement('div')
  /** The error of the base. It stands below the frame. */
  #problem: HTMLElement | undefined
  /** The names of the added things of the last drawing. */
  #added: string[] | undefined
  #said = document.createElement('p')
  #end = document.createElement('div')
  #limit = makeNote('span')
  #waiting: ReturnType<typeof setTimeout> | undefined
  #key: string | undefined
  #opened: HTMLTextAreaElement | undefined
  /** `clear` was called before the box was ready. */
  #clearFirst = false
  /** The token when the box opened, or was last saved. If it is another one later, somebody signed out. */
  #token: string | null = null
  /** The form was sent, and the page is still open. */
  #sent: { event: SubmitEvent; key: string; text: string; token: string | null } | undefined
  /** What `#findOther` found just before the change that is on its way. After the change, the old words look like others. */
  #before: { other: string | undefined } | undefined
  /** The words that `take` gave to a script, and that no server has yet. */
  #taken: string | undefined
  #expires: ReturnType<typeof setTimeout> | undefined
  #offer = document.createElement('div')
  /** What the buttons say now. */
  #offerShown: Copy['kind'] | undefined
  #why = document.createElement('p')
  #putBack = document.createElement('button')
  #remove = document.createElement('button')
  #offerNote = makeNote('span')
  #form: EventTarget | undefined
  /** The width of the element and of the tools. A tool can get more words, and in `line` the box then has less room. */
  #widths = new Map<Element, number>()
  #sizes = new ResizeObserver((entries) => {
    const isNew = entries.filter(
      ({ target, contentRect: { width } }) => this.#widths.get(target) !== width && this.#widths.set(target, width),
    )
    if (isNew.length) requestAnimationFrame(() => this.#fit())
  })

  constructor() {
    super()
    this.#count.className = 'count'
    this.#said.role = 'status'
    this.#said.className = 'voice'
    for (const part of [this.#count, this.#said, this.#offer, this.#limit, this.#offerNote]) part.lang = 'en'
    this.#limit.hidden = true // a description can be hidden, and a screen reader still says it
    this.#offer.className = 'offer'
    this.#offer.hidden = this.#offerNote.hidden = true
    this.#putBack.type = this.#remove.type = 'button'
    this.#putBack.addEventListener('click', () => this.#takeOffer())
    this.#remove.addEventListener('click', () => this.#removeOffer())
    this.#offer.append(this.#why, this.#putBack, this.#remove)
    const slot = (name: string) => Object.assign(document.createElement('slot'), { name })
    this.#frame.className = 'frame'
    this.#frame.append(slot('added'), slot('box'), slot('tools'), this.#count, slot('tools-end'))
    this.#frame.addEventListener('click', ({ target }) => {
      // the frame looks like one box, so its empty part is the box too
      if (this.shadowRoot.contains(target as Node) || (target as Element).slot === 'added') this.#textarea?.focus()
    })
    this.shadowRoot.append(slot(''), this.#frame, slot('below'), this.#end, this.#offer, this.#said)
    this.addEventListener('fit', () => this.#fit()) // from ubc-speak: words come, and `input` comes only at their end
    this.addEventListener('beforeinput', () => {
      // the address and the draft can be new, and an app can empty the box with no event
      if (this.#opened) this.#open(false)
      this.#before = { other: this.#findOther() }
      setTimeout(() => {
        this.#before = undefined
      }) // Delete at the end of the box changes nothing, so no `input` comes
    })
    this.addEventListener(
      'input',
      (event) => {
        if (event.target !== this.#textarea) return
        this.#open()
        this.#save()
        this.refresh()
        this.#fit()
        if (!event.isTrusted) return
        this.#showLastLine() // a script that changes the words does not move the page
        this.#say(() => (this.#isNear ? this.#count.textContent : ''), 1000)
      },
      true,
    ) // before the listeners of the base, so they see what is saved
  }

  connectedCallback(): void {
    super.connectedCallback()
    const root = this.getRootNode()
    this.#form = root === document ? window : root // first in line, so no script can hide the event from us
    this.#form.addEventListener('submit', this.#onSubmit, true)
    addEventListener('pagehide', this.#onLeave)
    addEventListener('pageshow', this.#onReturn)
    for (const part of [this, ...this.#frame.querySelectorAll('[name^="tools"]')]) this.#sizes.observe(part)
  }

  disconnectedCallback(): void {
    super.disconnectedCallback()
    this.#form?.removeEventListener('submit', this.#onSubmit, true)
    removeEventListener('pagehide', this.#onLeave)
    removeEventListener('pageshow', this.#onReturn)
    this.#sizes.disconnect()
    clearTimeout(this.#waiting)
    clearTimeout(this.#expires)
    if (this.#key !== undefined && keepers.get(this.#key) === this) keepers.delete(this.#key) // it takes the key again when it returns
  }

  /**
   * Removes the draft and the copy of this box, for the present address and in this tab. The words stay in the box, and
   * the next key press saves them again. It never puts words in the box. For sign-out, use `clearAll`.
   */
  clear(): void {
    if (this.#opened) this.#open(false)
    this.#sent = undefined // words on their way are not kept either
    this.querySelector('ubc-speak')?.dispatchEvent(new Event('sent')) // a sound that failed goes too
    this.#clearFirst = !this.#opened && this.hasAttribute('keep')
    const key = this.#findKey()
    if (key !== undefined)
      this.#store(() => {
        removeDraft(key)
        removeCopy(key)
      })
    this.#token = '' // no browser has this token, so the back button does not show the words
    this.refresh()
  }

  /**
   * Takes the words out of the box, for a script that sends them, such as `ubc-chat`. The person can write the next words at once.
   * It returns a function. Call that when your server has the words. Until then, `keep` keeps them in this tab for one hour, so a
   * person who loads the page again can put them back. This page does not offer them, because your script has them.
   */
  take(): () => void {
    const text = this.#textarea?.value ?? ''
    if (this.#opened) this.#open(false)
    const key = this.#key
    this.#sent = undefined
    if (key !== undefined && text.trim()) {
      this.#taken = text
      this.#store(() => {
        // the copy comes first: if it fails, the draft stays
        writeCopy(key, { kind: 'sent', text, at: Date.now() })
        removeDraft(key)
      })
    }
    if (this.#textarea) this.#fill('')
    return () => {
      if (key === undefined) return
      this.#store(() => {
        if (readCopy(key)?.text === text) removeCopy(key)
      })
      if (this.#taken === text) this.#taken = undefined
      this.refresh()
    }
  }

  /**
   * Removes every draft and every copy of this site from this browser. Call it when a person signs out, on any page.
   * What a person said to a `ubc-speak` on this page goes too, and its microphone goes off.
   * Words stay in a box that is open. An app that signs a person out without loading a page must empty its boxes too.
   */
  static clearAll(): void {
    dispatchEvent(new Event('ubc-forget')) // each ubc-speak hears it, also in a shadow root
    for (const writing of keepers.values()) writing.clear()
    try {
      removeEverything()
    } catch {
      /* no storage, so no drafts */
    }
  }

  get #textarea(): HTMLTextAreaElement | null {
    return this.querySelector('textarea')
  }

  protected controls(): HTMLTextAreaElement[] {
    return this.#textarea ? [this.#textarea] : []
  }

  protected place(error: HTMLElement): void {
    this.#problem = error
    putIn(error, this.#textarea?.slot ? 'below' : '')
    this.append(error)
  }

  protected wasReset(): void {
    this.querySelector('ubc-speak')?.dispatchEvent(new Event('forget')) // it lets its sound and its words go
    this.clear()
    this.#fit()
  }

  protected check(): void {
    const textarea = this.#textarea
    const max = this.#max
    if (this.#opened) this.#open(false) // the address can be new, and a press on Send must not fill the box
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
      this.warn(
        `has a textarea with name="${textarea.name}", and changed it to name="${name}". Write that in the HTML too: without the script, the form posts what is there.`,
      )
      textarea.name = name
    }
    if (!textarea.name)
      this.warn('has a textarea with no name, so the form does not post the words. Write name="…" on both.')
    if (this.hasAttribute('keep') && !textarea.hasAttribute('autocomplete')) {
      this.warn(
        'has keep, so write autocomplete="off" on its textarea. Without it, the back button can show the words after a person signs out.',
      )
      textarea.autocomplete = 'off'
    }
    const max = this.#max
    if (max === undefined) {
      if (this.hasAttribute('max'))
        this.warn(`has max="${this.getAttribute('max')}". Write a whole number, such as max="500".`)
      this.#limit.remove()
    } else {
      textarea.removeAttribute('maxlength')
      setText(this.#limit, `At most ${max.toLocaleString('en')} characters.`)
      if (!this.contains(this.#limit)) this.append(this.#limit)
    }
    describe(textarea, this.#limit, max !== undefined)
    this.#frameTools(textarea)
    this.#open()
    this.refresh()
    this.#fit()
  }

  /** With a tool, the textarea goes into the frame. It stays the same child of the page, so the form and its label have it. */
  #frameTools(textarea: HTMLTextAreaElement): void {
    const layout = this.getAttribute('layout')
    if (layout && !layouts.includes(layout)) this.warn(`has layout="${layout}". It can be "toolbar" or "line".`)
    const hasTools = !!this.querySelector(':scope > :is([slot="tools"], [slot="tools-end"])')
    const isFramed = hasTools && textarea.parentElement === this
    if (hasTools && !isFramed)
      this.warn(
        'has tools, and its <textarea> is inside another part. Write the <textarea> after its <label>, directly in the element. Until then, the tools have no frame.',
      )
    const { classList } = this.#frame
    classList.toggle('tools', hasTools)
    classList.toggle('framed', isFramed)
    const added = [...this.querySelectorAll(':scope > [slot="added"] > *')].map(
      (each) => each.firstElementChild?.textContent ?? '',
    )
    classList.toggle('added', added.length > 0)
    const old = [...(this.#added ?? [])] // names and not nodes, because an app can write the whole list again
    const news = added.filter((name) => !old.includes(name) || !old.splice(old.indexOf(name), 1))
    // Not the ones that came with the page. After one goes, the old words go too, so the same file can come again.
    if (this.#added && (news.length || added.length < this.#added.length))
      this.#say(() => (news.length ? `${news.join(', ')} added` : ''))
    this.#added = added
    classList.toggle('line', isFramed && layout === 'line')
    // Tools with words have a line above them. An icon does not need it.
    classList.toggle(
      'words',
      isFramed &&
        layout !== 'line' &&
        !!this.querySelector(':scope > :is(button:not([aria-label]), ubc-speak[look="word"])[slot="tools"]'),
    )
    // The browser can take the focus away when a part gets another place.
    const wasIn = this.focused === textarea
    if (textarea.parentElement === this) putIn(textarea, isFramed ? 'box' : '')
    if (wasIn && this.focused !== textarea) textarea.focus({ preventScroll: true })
    if (this.#problem) putIn(this.#problem, isFramed ? 'below' : '')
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

  /**
   * Gives the box the height of its words, in a browser that cannot do it with `field-sizing`. In `line`, it finds if the words need
   * the whole row. It always looks at the words in the narrow row, so the answer never changes to and fro.
   */
  #fit(): void {
    const textarea = this.#textarea
    const { classList } = this.#frame
    const isLine = classList.contains('line')
    if (!textarea?.clientWidth || (growsByItself && !isLine)) return // a box that nobody sees has no size
    // The element keeps its height while the box is measured. So the page does not get shorter, and does not jump.
    this.style.minHeight = `${this.offsetHeight}px`
    if (!growsByItself) textarea.style.height = '0'
    if (isLine) {
      classList.remove('long')
      const { lineHeight, fontSize, paddingTop, paddingBottom } = getComputedStyle(textarea)
      const rows =
        (textarea.scrollHeight - parseFloat(paddingTop) - parseFloat(paddingBottom)) /
        (parseFloat(lineHeight) || 1.5 * parseFloat(fontSize)) // an app can write line-height: normal
      classList.toggle(
        'long',
        classList.contains('added') || rows > 1.5 || textarea.clientWidth < 6 * parseFloat(fontSize),
      ) // or nobody can press or read a box this narrow
    }
    if (!growsByItself)
      textarea.style.height = `${textarea.scrollHeight + textarea.offsetHeight - textarea.clientHeight}px`
    this.style.minHeight = ''
  }

  /** Not every browser scrolls to the line that a person writes when the box grows. */
  #showLastLine(): void {
    const textarea = this.#textarea!
    if (textarea.matches(':focus') && textarea.selectionEnd === textarea.value.length)
      this.#end.scrollIntoView({ block: 'nearest' })
  }

  #onSubmit = (event: Event) => {
    const textarea = this.#textarea
    if (!textarea || event.target !== textarea.form) return
    this.#open(false)
    const key = this.#key
    const { submitter } = event as SubmitEvent
    const method = submitter?.getAttribute('formmethod') ?? textarea.form!.getAttribute('method')
    const posts = !textarea.matches(':disabled') && textarea.name !== '' && method?.toLowerCase() !== 'dialog'
    this.#sent =
      posts && key !== undefined
        ? { event: event as SubmitEvent, key, text: textarea.value, token: this.#token }
        : undefined
  }

  /** The page closes. If the form was sent, and no script stopped it later, the words are on their way. */
  #onLeave = () => {
    const sent = this.#sent
    this.#sent = undefined
    if (!sent || sent.event.defaultPrevented) return
    const { key, text, token } = sent
    this.#store(() => {
      // the copy comes first: if it fails, the draft stays
      if (token !== readToken()) return // storage was cleared, so a draft in it now is not from this person
      const draft = readDraft(key)
      if (text !== fromServer(this.#opened!)) {
        if (text.trim()) writeCopy(key, { kind: 'sent', text, at: Date.now() })
        if (draft && inOneLine(draft.text) === inOneLine(text)) removeDraft(key)
      } else if (draft && this.#isNew(draft.text)) {
        writeCopy(key, { kind: 'draft', text: draft.text, at: Date.now() })
        removeDraft(key)
      }
    })
  }

  /** The page comes back from the page cache with its old words. After a sign-out it opens again, as a new page. */
  #onReturn = ({ persisted }: PageTransitionEvent) => {
    const textarea = this.#opened
    if (!persisted || !textarea || !this.#store(() => this.#token !== readToken())) return
    textarea.value = textarea.defaultValue
    this.#letGo()
    this.#open()
    this.#fill(textarea.value) // so an app that listens knows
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

  /** Finds the draft of this box, and puts it in the box. If it cannot go there, it is offered. */
  #open(mayFill = true): void {
    const textarea = this.#textarea
    const key = textarea ? this.#findKey() : undefined
    if (!textarea || key === undefined) return this.#letGo()
    const keeper = keepers.get(key)
    if (keeper && keeper !== this && keeper.isConnected) {
      this.#letGo()
      return this.warn(
        `has the same name and the same keep="${this.getAttribute('keep')}" as another one on this page, so it keeps no draft. Give each its own keep.`,
      )
    }
    const isFirst = this.#opened === undefined
    const isSame = key === this.#key && textarea === this.#opened
    if (key !== this.#key) this.#letGo()
    keepers.set(key, this)
    if (isSame) return
    this.#key = key
    this.#opened = textarea
    if (this.#clearFirst) return this.clear()

    this.#token = this.#store(currentToken) ?? null
    const from = fromServer(textarea)
    if (textarea.value !== from) {
      // When the key changed, the words in the box can belong to the old key. They are saved when the person writes more.
      if (isFirst) this.#save()
      return
    }
    const draft = this.#store(() => readDraft(key))
    if (mayFill && draft?.from === from) this.#fill(draft.text)
  }

  /** Whether a person can lose these words: the box does not have them, and does not begin with them. */
  #isNew(text: string): boolean {
    return !inOneLine(this.#textarea!.value).startsWith(inOneLine(text))
  }

  /** The words of the draft, if the box does not have them. */
  #findOther(): string | undefined {
    const key = this.#key
    const text = key === undefined ? undefined : this.#store(() => readDraft(key)?.text)
    return text !== undefined && this.#isNew(text) ? text : undefined
  }

  /** ubc-speak locks the box, from the first word until the words are in it. */
  get #isSpoken(): boolean {
    return !!this.querySelector('ubc-speak:state(locked)')
  }

  /** What the person can put back now. It is read from storage each time, so it is never older than storage. */
  get #offered(): Copy | (Omit<Copy, 'at'> & { at?: undefined }) | undefined {
    const key = this.#key
    if (key === undefined || this.#textarea !== this.#opened) return undefined
    // While a person speaks, ubc-speak makes the box read-only for a moment. The offer stays then.
    if (this.#opened.matches(':disabled, :read-only') && !this.#isSpoken) return undefined
    const other = this.#findOther()
    const copy = this.#store(() => readCopy(key))
    if (copy && copy.text !== this.#taken && this.#isNew(copy.text)) return copy
    return other === undefined ? undefined : { kind: 'draft', text: other }
  }

  #showOffer(): void {
    const wasHidden = this.#offer.hidden
    const copy = wasHidden && this.#isSpoken ? undefined : this.#offered // beside words that come, the typed ones look like another draft
    // The focus would be nowhere, and a person with a keyboard would start again at the top of the page.
    if (!copy && this.#offer.contains(this.shadowRoot.activeElement)) this.#textarea?.focus()
    this.#offer.hidden = !copy
    this.#offerShown = copy?.kind
    this.#putBack.disabled = this.#remove.disabled = this.#isSpoken // or the spoken words come between the ones that it puts back
    clearTimeout(this.#expires)
    if (copy) {
      const [why, putBack, remove] = offers[copy.kind]
      for (const part of [this.#why, this.#offerNote]) setText(part, why)
      setText(this.#putBack, putBack)
      setText(this.#remove, remove)
      if (!this.contains(this.#offerNote)) this.append(this.#offerNote)
      if (wasHidden) this.#say(() => (this.#offer.hidden ? '' : this.#why.textContent), 100) // a new live region needs a moment, and the offer can go or change in it
      if (copy.at !== undefined) this.#expires = setTimeout(() => this.#showOffer(), copy.at + hour - Date.now())
    } else this.#offerNote.remove()
    if (this.#textarea) describe(this.#textarea, this.#offerNote, copy !== undefined)
  }

  /** The words that were in the box become the copy, so the person can change their mind. */
  #takeOffer(): void {
    const copy = this.#offered
    if (!copy || copy.kind !== this.#offerShown) return this.#showOffer() // the offer changed, and the buttons still said the old one
    if (copy.at !== undefined) this.#store(() => removeCopy(this.#key!))
    this.#fill(copy.text)
    this.refresh()
    this.#opened!.focus()
    this.#opened!.setSelectionRange(copy.text.length, copy.text.length)
    this.#showLastLine()
    this.#say(() => 'The words are back in the box.')
  }

  #removeOffer(): void {
    const copy = this.#offered
    if (!copy || copy.kind !== this.#offerShown) return this.#showOffer()
    this.#store(() => (copy.at !== undefined ? removeCopy : removeDraft)(this.#key!))
    this.refresh()
    this.#textarea?.focus()
    this.#say(() => 'The words are removed.')
  }

  #say(words: () => string, after = 0): void {
    clearTimeout(this.#waiting)
    this.#waiting = setTimeout(() => setText(this.#said, words()), after)
  }

  #fill(text: string): void {
    this.#before = undefined // it was for a key, and this is not one
    const textarea = this.#textarea!
    textarea.value = text
    textarea.dispatchEvent(new Event('input', { bubbles: true })) // as when a person writes: an app can listen
  }

  #save(): void {
    const key = this.#key
    const { other } = this.#before ?? { other: this.#findOther() } // a script and some tools send no `beforeinput`
    this.#before = undefined
    if (key === undefined || this.#textarea !== this.#opened) return
    const [text, from] = [this.#opened.value, fromServer(this.#opened)]
    this.#store(() => {
      if (text === from) {
        if (other === undefined) removeDraft(key)
        return
      }
      if (other !== undefined && this.#isNew(other)) writeCopy(key, { kind: 'draft', text: other, at: Date.now() }) // if this fails, the draft stays
      writeDraft(key, { text, from })
      this.#token = currentToken()
    })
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
