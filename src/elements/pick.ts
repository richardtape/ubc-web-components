import { makeVoice } from '../announce.ts'
import { UbcAnswer, setProblem } from '../answer.ts'
import { drawEach, setText, type Setting } from '../base.ts'
import { languageOf, setLanguage, setWords, type Words } from '../language.ts'
import * as field from '../pick/field.ts'
import { mark, markStyles } from '../pick/mark.ts'
import * as list from '../pick/list.ts'
import { matches } from '../pick/search.ts'
import * as sheet from '../pick/sheet.ts'
import { quietButton } from '../quiet.ts'
import { addSheet } from '../sheet.ts'

/** One box of the page, and its words. `note` is the `<small>` in its label, and `group` is the legend of its group. */
export type Choice = {
  input: HTMLInputElement
  label: string
  group: string
  note: string
}

/** One choice that the app found on its server. `note` tells two choices with the same words apart. `lang` is the language of the words. */
export type FoundChoice = { value: string; label: string; group?: string; note?: string; lang?: string }
/** A box that is not as the HTML says: the person chose it, or took it away. `again`: the element makes it again when the page comes back without it. */
type Kept = FoundChoice & { on: boolean; again: boolean }
/** What `ubc-pick-find` gives to the app. */
export type PickFind = {
  words: string
  signal: AbortSignal
  answer: (choices: readonly FoundChoice[] | Promise<readonly FoundChoice[]>) => void
}

/** What a layout gets. The element made these parts and keeps their words right. The layout puts each one in a place, once. */
export type Parts = {
  host: UbcPick
  /** The layout puts its own parts here when it starts. */
  root: ShadowRoot
  /** The words of the legend. The legend itself stays in the page, for a screen reader. */
  title: HTMLElement
  /** The place of the error. It must be in sight always, so never in a closed dialog. */
  error: HTMLElement
  /** What is chosen, with a Remove button for each. */
  chosen: HTMLElement
  /** The search: its label, such as "Search 29 objectives", and the field. */
  search: HTMLElement
  /** The field alone. The element hears what a person types there. To clear it, a layout empties it and sends an `input` event from it. */
  input: HTMLInputElement
  /** Why the list is empty: nothing is found, the app still searches, or its search failed. It has the button that helps. It is hidden until then. */
  nothing: HTMLElement
  /** The real boxes of the page show here. */
  slot: HTMLSlotElement
  /** What a screen reader says. A modal dialog silences all that is outside, so the layout moves it in, and out again. */
  region: HTMLElement
  /** Makes a part with the words of the limit. A layout can have more than one. */
  limit(): HTMLElement
  /** What tells a choice from another one with the same words, for what a layout says. */
  detail(choice: Choice): string
  /** Says our words, after what a screen reader says now. */
  say(words: () => Words): void
}
export type Layout = (parts: Parts) => {
  /** The control that gets the focus on an error, or when the last chosen one goes. It must be in sight.
   * For a control of its own, a layout writes `aria-describedby="about"`: that part has the error and the limit. */
  readonly control: HTMLElement
  /** Something is chosen or removed, or the app changed the boxes. Write only what is new. */
  changed?(): void
  /** The search or the choices changed. `found` is what the page shows now, in its order. With nothing typed, that is all. */
  searched?(found: Choice[], typed: string): void
  /** Another layout comes, or the element leaves the page. The element takes the parts away itself. */
  stop?(): void
}

/** `styles` are for the shadow root, and `pageStyles` for the boxes, which stay in the page. */
const layouts: Record<string, { layout: Layout; styles: string; pageStyles?: string }> = {
  sheet,
  list,
  field,
}
const all = [...new Set(Object.values(layouts))]

const pageStyles =
  `
  /* The title in the shadow root has the same words. A screen reader still says the legend, for the group. */
  ubc-pick > fieldset { position: relative }
  ubc-pick > fieldset > legend { position: absolute; inline-size: 100%; block-size: 1px; overflow: hidden; clip-path: inset(50%) }
  ubc-pick label:has(> input[aria-disabled="true"]) { color: var(--ubc-color-muted); cursor: not-allowed }
  ubc-pick input[aria-disabled="true"] { border-style: dashed }
  .ubc-pick-out { display: none !important }
` +
  markStyles +
  all.map((each) => each.pageStyles ?? '').join('')

/** A person presses a button of the page now, so the form can move the focus. A script can also check the form at each key, and then the person stays. */
let isSending = false

/** Boxes that tell their element when a script ticks them. No event says it. */
const heard = new WeakSet<HTMLInputElement>()
/** The groups that an element made from an answer of the app. */
const ours = new WeakSet<Element>()
/** A key for each box, for the list of what is chosen. */
const keys = new WeakMap<HTMLInputElement, string>()
let count = 0
const keyOf = (input: HTMLInputElement) => keys.get(input) ?? (keys.set(input, String(++count)), String(count))

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim()
/** The words of a label or a legend, and the words of its `<small>`. It changes no part of the page, and makes no copy: that is slow for 300. */
function wordsOf(part: Element | null | undefined): [string, string] {
  let [words, note] = ['', '']
  const read = (node: Node, isNote: boolean) => {
    for (const child of node.childNodes)
      if (child instanceof Text) {
        if (isNote) note += child.data
        else words += child.data
      } else if (child.nodeName !== 'SMALL') read(child, isNote)
      else {
        read(child, true)
        note += ' '
      }
  }
  if (part) read(part, false)
  return [tidy(words), tidy(note)]
}
/** What a search hides: the whole label, or a box with its label somewhere else. */
const lineOf = (input: HTMLInputElement) => input.closest('label') ?? input
const isOpen = ({ input }: Choice) => !input.matches(':disabled')

function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  name: string,
  ...inside: Node[]
): HTMLElementTagNameMap[K] {
  const part = document.createElement(tag)
  part.className = name
  part.append(...inside)
  return part
}

/**
 * Chooses one or several from a long list, such as people, courses or learning objectives. The choices are ordinary
 * checkboxes or radio buttons in your form, as in `ubc-choice`. Radio buttons mean one, and checkboxes mean several.
 *
 * Put a fieldset inside, with the name of the list in its legend. For groups, put a fieldset with its own legend around
 * each group, inside the first one. When two choices have the same words, tell them apart with `<small>` in the label.
 *
 * **The search** finds the choices that have all the words, in any order, in the label, the group or the `<small>`.
 * Capitals and accents do not matter. What is chosen stays chosen when the search does not show it.
 *
 * **At most so many.** At `max`, the element closes the other boxes, and words say why. This is not as in `ubc-choice`,
 * which closes nothing. The closed boxes have `aria-disabled`, and never `disabled`, so a person can still reach them.
 * Write `disabled` yourself for a choice that nobody can take. Your server checks the limit too.
 *
 * **A list that is too long for a page.** Write only what is chosen in the page, and let your server search. Listen to
 * `ubc-pick-find`, and call `detail.answer(…)` in the listener at once, with a promise of `{ value, label, group?, note?, lang? }[]`.
 * What it finds becomes real boxes in your form. For a page with no script, write a search field and its button inside,
 * in one part with `slot="find"`. The element does not show that part, and the form does not post it.
 *
 * The page can move when the script comes, because the element shows the list in another way.
 * @element ubc-pick
 * @attr {string} name - The name that the form posts. Give each input the same name. If one is different, the element changes it and warns.
 * @attr {"sheet" | "list" | "field"} layout - How the list shows. The default is `sheet`.
 * @attr {number} max - The most choices that a person can make, with checkboxes.
 * @attr {boolean} required - The form needs at least one choice.
 * @attr {string} unit - What the choices are, in the plural, such as `objectives`. The default is "choices".
 * @fires {CustomEvent<PickFind>} ubc-pick-find - A person stopped typing in the search. Give `signal` to `fetch`, and give the promise of the choices to `answer`. When nobody calls `answer`, the element searches the boxes in the page.
 * @slot - A fieldset with a legend, and one `<label><input> words</label>` for each choice.
 * @slot error - The element puts its own error here, so that it is always in sight. Your app writes nothing here.
 */
export class UbcPick extends UbcAnswer {
  static tag = 'ubc-pick'
  static observedAttributes = ['name', 'layout', 'max', 'required', 'unit']
  static switches = ['required']
  static formAssociated = true // only so that the browser keeps what is chosen from an answer. The boxes post
  // The settings, as properties. `define` makes them from the attributes.
  declare name: Setting
  declare layout: 'sheet' | 'list' | 'field' | null | undefined
  declare max: Setting<number>
  declare required: boolean | null | undefined
  declare unit: Setting
  static styles =
    `
    :host { display: block; position: relative }
    p { margin: 0 }
    .title { margin-block-end: 0.5rem; font-size: var(--ubc-text-l); font-weight: var(--ubc-subheading-weight, var(--ubc-heading-weight, 800)); letter-spacing: var(--ubc-subheading-letter-spacing, -0.01em); line-height: 1.25 }
    .limit { color: var(--ubc-color-muted) }
    .limit[data-state="full"] { color: var(--ubc-color-text); font-weight: 700 }
    .limit[data-state="over"] { color: var(--ubc-color-bad); font-weight: 700 }
    .chosen { max-inline-size: 40rem; margin-block: 0.5rem 1rem }
    .none { padding-block: 0.625rem; color: var(--ubc-color-muted) }
    ul { margin: 0; padding: 0; list-style: none }
    li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.25rem 1rem; min-block-size: 3.5rem; padding-block: 0.375rem; border-block-end: 1px solid var(--ubc-color-line); line-height: 1.35 }
    li > span { flex: 1 1 8rem; min-inline-size: 0; overflow-wrap: anywhere }
    .note { display: block; color: var(--ubc-color-muted); font-size: var(--ubc-text-s) }
    label { display: block; font-weight: 650 }
    input {
      display: block;
      inline-size: 100%;
      max-inline-size: 40rem;
      min-block-size: var(--ubc-control-height, 3rem);
      margin-block: var(--ubc-space-1) var(--ubc-space-3);
      padding: var(--ubc-space-2) 0.75rem;
      border: var(--ubc-control-edge-width, 2px) solid var(--ubc-control-edge, var(--ubc-color-control));
      border-radius: var(--ubc-control-radius, var(--ubc-radius));
      background: var(--ubc-control-background, var(--ubc-color-page));
      color: var(--ubc-color-text);
      font: inherit;
      appearance: none;
    }
    .nothing { margin-block-end: 1rem; overflow-wrap: anywhere }
    .nothing > p { margin-block-end: 0.75rem }
    ${quietButton}
    li > button { position: relative; flex: none; margin-inline-start: auto; min-block-size: max(44px, 2.75rem); padding: 0.25rem 0.75rem; font-size: 0.9375rem }
  ` + all.map(({ styles }) => styles).join('')

  static {
    // The browser ticks a box before this event, and takes the tick away after it. So nothing else may hear the event: not the app, and not UbcAnswer.
    addEventListener(
      'click',
      (event) => {
        const [box] = event.composedPath() as [Element]
        if (
          box.closest?.('button, [type="submit"], [type="image"], [role="button"], a') &&
          !(box.getRootNode() as ShadowRoot).host?.matches(this.tag)
        ) {
          isSending = true
          setTimeout(() => {
            isSending = false
          }) // the browser checks the form before this
        }
        const element = box.ariaDisabled === 'true' && box.closest?.(`${this.tag} input`)?.closest(this.tag)
        if (!(element instanceof UbcPick)) return
        event.preventDefault()
        event.stopImmediatePropagation()
        element.#say(() => element.#limitWords)
      },
      true,
    )
  }

  #voice = makeVoice('status')
  #title = make('p', 'title')
  #error = Object.assign(make('slot', ''), { name: 'error' })
  #slot = make('slot', '')
  #none = make('p', 'none')
  #list = make('ul', '')
  #chosen = make('div', 'chosen', this.#none, this.#list)
  #input = make('input', '')
  #label = make('label', '')
  #search = make('div', 'search', this.#label, this.#input)
  #nobody = make('p', '')
  #nothing = make('div', 'nothing', this.#nobody)
  /** The error and the limit, for a control in the shadow root. That cannot point at the error in the page. */
  #about = make('p', '')
  /** Clears the search, or tries again. */
  #help = make('button', '')
  /** With no box in the page, `required` needs something that stops the form. It has no name, so it posts nothing. */
  #blank = make('input', '')
  #marks: AbstractRange[] = []
  /** Whether the app searches. Until the first question, only the HTML can tell. */
  #serves: boolean | undefined
  /** The last answer of the app: what the person typed for it, the values, and the boxes that were in the page then. */
  #answer: { words: string; values: Set<string>; there: Set<HTMLInputElement> } | undefined
  /** The element asked again by itself for these words. It does so once, or an app that writes its boxes after each answer would go on for ever. */
  #isAgain = false
  #state: '' | 'slow' | 'failed' = ''
  #asking: AbortController | undefined
  #waits: ReturnType<typeof setTimeout>[] = []
  /** The boxes that the element made from an answer. */
  #made = new Set<HTMLInputElement>()
  /** The browser keeps this text for Back and for a reload, as it does for a field: what the person chose, and what they took away. It never posts. */
  #internals = this.attachInternals()
  #kept = ''
  #soon: ReturnType<typeof setTimeout> | undefined
  #limits: HTMLElement[] = []
  #layout: ReturnType<Layout> | undefined
  #layoutName = ''
  /** What is chosen, in the order in which the person chose. */
  #order: HTMLInputElement[] = []
  /** The choices, while one drawing uses them. To read 300 labels takes time. */
  #read: Choice[] | undefined
  #wasFull: boolean | undefined
  /** UbcAnswer does not hear this attribute. */
  #ticks = new MutationObserver(() => this.changed())

  constructor() {
    super()
    this.#list.role = 'list' // Safari forgets it, because the list has no marks
    this.#list.ariaLabel = 'Chosen'
    Object.assign(this.#input, { type: 'search', id: 'find', autocomplete: 'off' })
    this.#label.htmlFor = 'find'
    Object.assign(this.#about, { id: 'about', hidden: true })
    this.#input.setAttribute('aria-describedby', 'about')
    this.#input.addEventListener('input', (event) => {
      event.stopPropagation() // a search is no answer, so the app does not hear it
      this.#isAgain = false
      this.#look()
      clearTimeout(this.#soon)
      if (this.#typed && !this.#isLong)
        this.#soon = setTimeout(
          () =>
            this.#say(() => {
              const { length } = this.#found()
              return [length ? `${length} found` : 'Nothing found']
            }),
          500,
        )
    })
    Object.assign(this.#blank, { type: 'checkbox', hidden: true, autocomplete: 'off' })
    this.#help.type = 'button'
    this.#help.addEventListener('click', () => {
      this.#input.focus() // the button goes
      if (this.#state) return this.#ask()
      clearTimeout(this.#soon)
      this.#voice.stop() // "Nothing found" is old now
      this.#input.value = ''
      this.#look()
    })
    this.#nothing.append(this.#help)
    // The browser cannot move the focus to a box that nobody sees, and it says nothing then.
    this.addEventListener(
      'invalid',
      (event) => {
        const input = event.target as HTMLInputElement
        if (input.checkVisibility() || !this.checkVisibility() || !this.controls().includes(input)) return
        event.preventDefault()
        if (!isSending) return
        requestAnimationFrame(() => {
          const wrong = ([...(input.form?.elements ?? [])] as HTMLInputElement[]).find(
            (each) =>
              each.willValidate &&
              !each.validity.valid &&
              (each.checkVisibility() || each.closest(UbcPick.tag)?.checkVisibility()),
          )
          if (wrong !== input) return
          this.#layout?.control.focus()
          this.bringIntoView(this)
        })
      },
      true,
    )
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#ticks.observe(this, { subtree: true, attributeFilter: ['checked'] })
    if (this.#typed) this.#look() // it moved in the page
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback()
    this.#ticks.disconnect()
    this.#voice.stop()
    clearTimeout(this.#soon)
    this.#stopAsking()
    this.#marks = mark('', [], this.#marks)
    this.#layout?.stop?.()
    this.#layout = undefined
  }

  /** The person comes back to the page. The browser gave the ticks back already, by the order of the boxes, and the server can write other
   * boxes now. So this sets each box again, by its value. A box that the app closed is as the app wrote it. */
  formStateRestoreCallback(kept: unknown): void {
    const list = JSON.parse(String(kept)) as Kept[]
    const isTaken = this.#isOne && list.some(({ on }) => on)
    for (const input of this.#boxes) {
      const was = input.matches(':disabled') ? undefined : list.find(({ value }) => value === input.value)
      input.checked = was?.on ?? (input.defaultChecked && !isTaken)
    }
    this.#make(
      list.filter(({ on, again }) => on && again),
      true,
    ) // the app took the others off its list
    this.changed()
  }

  /** All the choices, as they are in the page now: `{ input, label, group, note }`. */
  choices(): Choice[] {
    if (this.#read) return this.#read
    const groups = new Map<Element, string>()
    return this.#boxes.map((input) => {
      const [label, note] = wordsOf(input.closest('label') ?? input.labels?.[0])
      const fieldset = input.closest('fieldset')
      let group = ''
      if (fieldset && this.contains(fieldset.parentElement!.closest('fieldset'))) {
        group = groups.get(fieldset) ?? wordsOf(fieldset.querySelector(':scope > legend')).join(' ').trim()
        groups.set(fieldset, group)
      }
      return { input, label, group, note }
    })
  }

  /** What is chosen now, in the order in which the person chose. */
  chosen(): Choice[] {
    const on = new Map(
      this.choices()
        .filter(({ input }) => input.checked)
        .map((choice) => [choice.input, choice]),
    )
    this.#order = [...new Set([...this.#order.filter((input) => on.has(input)), ...on.keys()])]
    return this.#order.map((input) => on.get(input)!)
  }

  /** Chooses this input, or takes it away, as a press does: the input sends `click`, `input` and `change`. It returns false when it is closed, or at the most. */
  set(input: HTMLInputElement, on: boolean): boolean {
    if (input.checked === on) return true
    if (input.matches(':disabled')) return false
    if (input.ariaDisabled === 'true') this.refresh() // a script can have made room a moment ago
    if (on || input.type === 'checkbox')
      input.click() // React hears only this
    else {
      // no press takes a radio button away
      input.checked = false
      input.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }))
      input.dispatchEvent(new Event('change', { bubbles: true }))
    }
    return input.checked === on
  }

  /** Does one drawing, which reads the choices once. */
  #once(draw: () => void): void {
    const before = this.#read
    this.#read = this.choices()
    try {
      draw()
    } finally {
      this.#read = before
    }
  }

  /** What tells a choice from another one with the same words: its note, or its group, or both. */
  #detailOf({ input, label, group, note }: Choice): string {
    const isTwin = this.choices().some(
      (each) => each.input !== input && each.label === label && (!note || each.note === note),
    )
    return [note, isTwin && group].filter(Boolean).join(', ')
  }

  protected controls(): HTMLInputElement[] {
    return [...this.querySelectorAll<HTMLInputElement>('input:is([type="radio"], [type="checkbox"])')]
  }

  get #boxes(): HTMLInputElement[] {
    return this.controls().filter((input) => input !== this.#blank)
  }

  /** What is chosen and will post. A box that the app closed does not. */
  #sent = () => this.chosen().filter(isOpen)
  get #isOne(): boolean {
    return this.controls()[0]?.type === 'radio'
  }

  /** `Infinity` when there is no limit. */
  get #max(): number {
    const max = Number(this.getAttribute('max'))
    return !this.#isOne && max > 0 && max % 1 === 0 ? max : Infinity
  }

  get #unit(): Words[number] {
    const unit = this.getAttribute('unit')
    return unit ? { theirs: unit } : 'choices'
  }

  get #limitWords(): Words {
    const max = this.#max,
      { length } = this.#sent()
    return max === Infinity
      ? []
      : [
          length > max
            ? `Choose at most ${max}. You have ${length}.`
            : length === max
              ? `You have ${max}, the most. Remove one to choose another.`
              : `At most ${max}.`,
        ]
  }

  get #typed(): string {
    return this.#input.value.trim()
  }
  get #isLong(): boolean {
    return this.#serves ?? !!this.querySelector('[slot="find"]')
  }

  /** What the page shows. On a server, that is the last answer, until the next one comes or is slow. */
  #found = () => {
    const typed = this.#typed,
      all = this.choices()
    if (!typed || !this.#isLong) return all.filter((choice) => matches(typed, choice))
    return this.#state ? [] : all.filter(({ input }) => this.#answer?.values.has(input.value) ?? true)
  }

  /** The person typed. An older question to the app ends here. */
  #look(): void {
    this.#stopAsking()
    if (this.#typed) this.#waits = [setTimeout(() => this.#ask(), 250)]
    else {
      this.#answer = undefined
      this.#state = ''
      this.#clear()
    }
    this.#find()
  }

  #stopAsking(): void {
    this.#asking?.abort()
    this.#waits.forEach(clearTimeout)
  }

  /** Asks the app. When it does not answer, the search in the page counts. */
  #ask(): void {
    this.#stopAsking()
    const words = this.#typed,
      asking = (this.#asking = new AbortController()),
      { signal } = asking
    let isLate = false
    let choices: Promise<readonly FoundChoice[]> | undefined
    this.send<PickFind>('ubc-pick-find', {
      words,
      signal,
      answer: (value) => {
        if (isLate)
          this.warn(
            'answer was called too late, so the element searched the page. Call it in the listener, before any await.',
          )
        else choices = Promise.resolve(value)
      },
    })
    isLate = true
    if (!choices && this.#isLong)
      this.warn('sent ubc-pick-find, and no listener called answer. So it searches only the boxes in the page.')
    this.#serves = !!choices
    if (!choices) {
      this.#state = ''
      return this.#find()
    }
    clearTimeout(this.#soon)
    const turn = (state: '' | 'slow' | 'failed') => {
      if (state !== 'slow') this.#waits.forEach(clearTimeout)
      this.#state = state
      this.#find()
      const { length } = this.#found()
      this.#say(() => [
        state === 'slow'
          ? 'Searching…'
          : state
            ? 'The search did not work.'
            : length
              ? `${length} found`
              : 'Nothing found',
      ])
    }
    const fail = () => {
      turn('failed')
      asking.abort()
    }
    // A fast answer comes before the first of these, so the page does not flash.
    this.#waits = [setTimeout(() => turn('slow'), 200), setTimeout(fail, 15_000)]
    choices
      .then((list) => {
        if (signal.aborted) return
        this.#take(words, list)
        turn('')
      })
      .catch((error: unknown) => {
        if (signal.aborted) return
        this.warn(`could not search: ${error}`)
        fail()
      })
  }

  /** Takes away the boxes that we made, and that nobody chose. */
  #clear(): void {
    for (const input of this.#made) {
      if (input.checked || input === this.focused) continue // when the answer does not have it, `#find` moves the focus
      const group = input.closest('fieldset')
      lineOf(input).remove()
      this.#made.delete(input)
      if (group && ours.has(group) && !group.querySelector('input')) group.remove()
    }
    this.#read = undefined
  }

  #take(words: string, list: readonly FoundChoice[]): void {
    this.#clear()
    const values = this.#make(list)
    this.#answer = { words, values, there: new Set(this.#boxes) }
    this.#agree()
    this.refresh()
  }

  /** Makes real boxes in the form of the app, and returns their values. A box that is there already stays the only one with its value. */
  #make(list: readonly FoundChoice[], isChosen = false): Set<string> {
    const name = this.getAttribute('name') || this.#boxes[0]?.name || ''
    const type = this.#isOne ? 'radio' : 'checkbox'
    const place = this.querySelector(':scope > fieldset') ?? this
    const groups = new Map(
      [...place.querySelectorAll('fieldset')].map((group) => [
        tidy(group.querySelector(':scope > legend')?.textContent ?? ''),
        group,
      ]),
    )
    const there = new Set(this.#boxes.map((input) => input.value))
    const values = new Set<string>()
    for (const choice of list) {
      const { label, group, note, lang } = choice,
        value = String(choice.value)
      values.add(value)
      if (there.has(value)) continue
      // The browser gives ticks back by the order of the boxes. Ours are not there then, so another person would get the tick.
      const input = Object.assign(make('input', ''), { type, name, value, autocomplete: 'off', checked: isChosen })
      there.add(value)
      const line = make('label', '', input, new Text(` ${label}`))
      if (note) line.append(' ', Object.assign(make('small', ''), { textContent: note }))
      if (lang) line.lang = lang
      let home: Element = place
      if (group) {
        const key = tidy(group)
        const old = groups.get(key)
        home = old ?? make('fieldset', '', Object.assign(make('legend', ''), { textContent: group }))
        if (!old) {
          ours.add(home)
          groups.set(key, home as HTMLFieldSetElement)
          place.append(home)
        }
      }
      home.append(line)
      this.#made.add(input)
    }
    this.#read = undefined
    return values
  }

  /** Hides what the search does not find. Nothing is removed or closed, so what is chosen still posts. */
  #find = () =>
    this.#once(() => {
      const typed = this.#typed,
        found = this.#found()
      const seen = new Set<Element>(found.map(({ input }) => lineOf(input)))
      for (const line of seen)
        for (
          let group: Element | null | undefined = line.closest('fieldset');
          group && !seen.has(group);
          group = group.parentElement?.closest('fieldset')
        )
          seen.add(group)
      const focused = this.#boxes.find((input) => input === this.focused)
      if (typed && focused && !seen.has(lineOf(focused))) this.#input.focus()
      for (const part of [...this.#boxes.map(lineOf), ...this.querySelectorAll('fieldset')])
        part.classList.toggle('ubc-pick-out', !!typed && !seen.has(part))
      this.#marks = mark(
        typed,
        [...seen].flatMap((part) => (part.matches('fieldset') ? part.querySelector(':scope > legend') : part) ?? []),
        this.#marks,
      )
      const isLong = this.#isLong,
        state = typed && this.#state,
        { length } = this.#boxes
      setWords(this.#label, [isLong || !length ? 'Search ' : `Search ${length} `, this.#unit])
      // Before the first question, nobody knows who searches. On a server, only an answer can say that there is nothing.
      this.#nothing.hidden =
        !state && (!typed || found.length > 0 || (isLong ? !this.#answer : this.#serves === undefined))
      const words = isLong ? (this.#answer?.words ?? typed) : typed
      setWords(
        this.#nobody,
        state === 'slow'
          ? ['Searching…']
          : state
            ? ['The search did not work. What you chose is still here.']
            : ['Nothing here has “', { theirs: words }, `”. Try ${/\s/.test(words) ? 'one' : 'another'} word.`],
      )
      setWords(this.#help, [state ? 'Try again' : 'Clear the search'])
      this.#help.hidden = state === 'slow'
      this.#layout?.searched?.(found, typed)
    })

  /** The same words again are news only in an empty region. */
  #say = (words: () => Words) => {
    clearTimeout(this.#soon) // this is newer than "3 found"
    this.#voice.stop()
    this.#voice.say(words)
  }

  protected check(): void {
    const controls = this.controls(),
      sent = this.#sent()
    const first =
      this.isOn('required') && !sent.length ? controls.find((input) => !input.matches(':disabled')) : undefined
    const extra = sent[this.#max]?.input
    for (const input of controls)
      setProblem(
        input,
        input === extra
          ? `Choose at most ${this.#max}.`
          : input === first
            ? this.#isOne
              ? 'Choose one.'
              : 'Choose at least one.'
            : '',
      )
  }

  protected place(error: HTMLElement): void {
    error.slot = 'error'
    this.append(error)
  }

  protected render(): void {
    addSheet(this, pageStyles)
    this.#build()
    const legend = this.querySelector('fieldset > legend')
    if (!legend) this.warn('needs a name. Write <fieldset><legend>The name</legend> … </fieldset> around the choices.')
    setText(this.#title, tidy(legend?.textContent ?? ''))
    setLanguage(this.#title, legend && languageOf(legend))
    const max = this.getAttribute('max')
    if (max !== null && !this.#isOne && this.#max === Infinity)
      this.warn(`has max="${max}". Write a whole number of 1 or more.`)
    this.#agree()
    // The search of a page with no script posts nothing now. Its field stays in the form: the browser knows a form by its first
    // names, and gives nothing back after Back when they changed. A closed button would stop Enter in the other fields, so it leaves the form.
    for (const part of this.querySelectorAll<HTMLInputElement>('[slot="find"] input:enabled')) part.disabled = true
    for (const part of this.querySelectorAll('[slot="find"] button:not([form=""])')) part.setAttribute('form', '')
    const isEmpty = this.isOn('required') && !this.#boxes.length
    if (isEmpty !== this.#blank.isConnected) {
      if (isEmpty) this.append(this.#blank)
      else this.#blank.remove()
    }
    // The app wrote its boxes again while a search is there. The old answer does not know them, so they show until the next one.
    const { there } = this.#answer ?? {}
    if (there && this.#boxes.some((input) => !there.has(input))) {
      this.#answer = undefined
      if (!this.#isAgain) this.#ask()
      this.#isAgain = true
    }
    this.#once(() => {
      this.refresh()
      this.#find()
    })
  }

  protected override refresh(): void {
    this.#once(() => {
      super.refresh()
      this.#draw()
    })
  }

  #draw(): void {
    if (!this.#layout) return
    const choices = this.choices(),
      chosen = this.chosen(),
      max = this.#max,
      { length } = this.#sent()
    const isFull = length >= max
    // Chrome knows a form by the names of its first two fields, and our boxes are not there when the page comes back. Then the whole
    // form would come back empty. It does not count a box with this attribute.
    const form = this.closest('form')
    for (const input of this.#made) {
      const id = form?.getAttribute('id') || `ubc-form-${Math.random().toString(36).slice(2)}`
      if (!form || (input.form === form && input.getAttribute('form') === id)) continue
      form.setAttribute('id', id)
      input.setAttribute('form', id)
      if (input.form !== form) input.removeAttribute('form') // another part of the page has the same id
    }
    const isLong = this.#isLong
    const kept = JSON.stringify(
      choices
        .filter(({ input }) => input.checked !== input.defaultChecked)
        .map(
          ({ input, label, group, note }): Kept => ({
            value: input.value,
            label,
            group,
            note,
            lang: languageOf(input),
            on: input.checked,
            again: isLong || this.#made.has(input),
          }),
        ),
    )
    if (kept !== this.#kept) this.#internals.setFormValue(null, (this.#kept = kept))
    for (const { input } of choices) {
      const isShut = isFull && !input.checked
      if (isShut !== input.hasAttribute('aria-disabled')) input.toggleAttribute('aria-disabled', isShut)
      if (isShut && input.ariaDisabled !== 'true') input.ariaDisabled = 'true'
    }
    for (const limit of this.#limits) {
      setWords(limit, this.#limitWords)
      limit.hidden = max === Infinity
      limit.dataset.state = length > max ? 'over' : isFull ? 'full' : ''
    }
    if (isFull && this.#wasFull === false) this.#say(() => this.#limitWords)
    this.#wasFull = isFull

    const wrong = this.asked && choices.find(({ input }) => input.willValidate && !input.validity.valid)
    setText(this.#about, [wrong ? wrong.input.validationMessage : '', ...this.#limitWords].join(' ').trim())

    this.#none.hidden = chosen.length > 0
    this.#list.hidden = !chosen.length
    setWords(this.#none, ['No ', this.#unit, ' chosen yet.'])
    const isClosed = !choices.some(isOpen)
    drawEach(
      this.#list,
      chosen,
      ({ input }) => keyOf(input),
      () => this.#row(),
      (row, choice) => {
        const { input, label } = choice
        const [words, button] = row.children as unknown as [HTMLElement, HTMLElement]
        const [name, more, why] = words.children as unknown as [HTMLElement, HTMLElement, HTMLElement]
        const detail = this.#detailOf(choice)
        const lang = languageOf(input)
        setText(name, label)
        setText(more, detail)
        for (const part of [name, more]) setLanguage(part, lang)
        more.hidden = !detail
        button.hidden = !isOpen(choice)
        setWords(why, isClosed || isOpen(choice) ? [] : ['You cannot change this one.'])
        setWords(button.querySelector('.voice')!, [' ', { theirs: detail ? `${label}, ${detail}` : label, lang }])
      },
    )
    this.#layout.changed?.()
  }

  /** One line of what is chosen. */
  #row(): HTMLLIElement {
    const button = make('button', '', new Text('Remove'), make('span', 'voice'))
    button.type = 'button'
    button.lang = 'en'
    const row = make(
      'li',
      '',
      make('span', '', make('span', 'name'), make('span', 'note'), make('span', 'note')),
      button,
    )
    button.addEventListener('click', () => {
      const at = [...this.#list.children].indexOf(row)
      const choice = this.chosen()[at]
      if (!choice) return
      const detail = this.#detailOf(choice)
      if (!this.set(choice.input, false)) return
      this.refresh()
      const next = this.#list.children[at] ?? this.#list.lastElementChild
      const to = next?.querySelector<HTMLElement>('button:not([hidden])') ?? this.#layout?.control
      to?.focus()
      this.#say(() => [
        { theirs: detail ? `${choice.label}, ${detail}` : choice.label, lang: languageOf(choice.input) },
        `, removed. ${this.chosen().length} chosen.`,
      ])
    })
    return row
  }

  /** Starts the layout, when it is another one. */
  #build(): void {
    const wanted = this.getAttribute('layout') || 'sheet'
    const name = Object.hasOwn(layouts, wanted) ? wanted : 'sheet'
    if (name !== wanted) this.warn(`has no layout "${wanted}". It has: ${Object.keys(layouts).join(', ')}.`)
    if (this.#layout && this.#layoutName === name) return
    this.#layout?.stop?.()
    this.#layoutName = name
    this.#limits = []
    this.shadowRoot.replaceChildren(this.#voice.region, this.#about)
    this.#layout = layouts[name]!.layout({
      host: this,
      root: this.shadowRoot,
      title: this.#title,
      error: this.#error,
      chosen: this.#chosen,
      search: this.#search,
      input: this.#input,
      nothing: this.#nothing,
      slot: this.#slot,
      region: this.#voice.region,
      limit: () => {
        const limit = make('p', 'limit')
        this.#limits.push(limit)
        return limit
      },
      detail: (choice) => this.#detailOf(choice),
      say: this.#say,
    })
  }

  /** Makes the boxes post what the element says, and hears when a script ticks one. */
  #agree(): void {
    const name = this.getAttribute('name'),
      inputs = this.#boxes
    if (inputs.some((input) => !input.hasAttribute('value')))
      this.warn('has an input with no value, so the form posts "on". Give each input a value.')
    const others = inputs.filter((input) => (name ? input.name !== name : !input.name))
    if (others.length)
      this.warn(
        name
          ? `changed ${others.length} of its ${inputs.length} inputs to name="${name}". Write that in the HTML too: without the script, the form posts what is there.`
          : 'has an input with no name, so the form does not post it. Write name="…" on each input.',
      )
    if (name) for (const input of others) input.name = name
    for (const input of inputs) {
      if (heard.has(input)) continue
      heard.add(input)
      // A framework can have a property of its own here, and it must go on.
      const before =
        Object.getOwnPropertyDescriptor(input, 'checked') ??
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked')!
      Object.defineProperty(input, 'checked', {
        configurable: true,
        enumerable: true,
        get: () => before.get!.call(input),
        set: (value: boolean) => {
          before.set!.call(input, value)
          const element = input.closest(UbcPick.tag)
          if (element instanceof UbcPick) element.changed()
        },
      })
    }
  }
}
