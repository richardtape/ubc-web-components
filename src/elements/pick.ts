import { UbcAnswer } from '../answer.ts'
import { setText, type Setting } from '../base.ts'
import { languageOf, setLanguage, type Words } from '../language.ts'
import { agree, quietOldSearch } from '../pick/agree.ts'
import { makeAsking } from '../pick/asking.ts'
import { makeChoices } from '../pick/choices.ts'
import type { Desk, Host } from '../pick/desk.ts'
import { makeDrawing } from '../pick/draw.ts'
import { makeFinding } from '../pick/finding.ts'
import { makeKept } from '../pick/kept.ts'
import { layouts, pageStyles, pickStyles } from '../pick/looks.ts'
import { makeMade } from '../pick/boxes-made.ts'
import { make } from '../pick/make.ts'
import { tidy } from '../pick/read.ts'
import { makeVoices } from '../pick/voice.ts'
import { addSheet } from '../sheet.ts'

/** One box of the page, and its words. `note` is the `<small>` in its label, and `group` is the legend of its group. */
export type Choice = {
  input: HTMLInputElement
  label: string
  group: string
  note: string
}

/** One choice that the app found on its server. `note` tells two choices with the same words apart. `lang` is the language of the words. */
export type FoundChoice = {
  value: string
  label: string
  group?: string
  note?: string
  lang?: string
}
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

/** A person presses a button of the page now, so the form can move the focus. A script can also check the form at each key, and then the person stays. */
let isSending = false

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
  static styles = pickStyles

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
        const { choices, voice } = element.#desk
        voice.say(() => choices.limitWords)
      },
      true,
    )
  }

  #title = make('p', 'title')
  #error = Object.assign(make('slot', ''), { name: 'error' })
  #slot = make('slot', '')
  #layout: ReturnType<Layout> | undefined
  #layoutName = ''
  /** The parts. src/pick/desk.ts says what each one owns. */
  #desk = this.#makeDesk()
  /** UbcAnswer does not hear this attribute. */
  #ticks = new MutationObserver(() => this.changed())

  constructor() {
    super()
    // The browser cannot move the focus to a box that nobody sees, and it says nothing then.
    this.addEventListener('invalid', (event) => this.#onInvalid(event), true)
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#ticks.observe(this, { subtree: true, attributeFilter: ['checked'] })
    const { asking, finding } = this.#desk
    if (finding.typed) asking.look() // it moved in the page
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback()
    const { asking, finding, voice } = this.#desk
    this.#ticks.disconnect()
    voice.stop()
    asking.stop()
    finding.unmark()
    this.#layout?.stop?.()
    this.#layout = undefined
  }

  /** The person comes back to the page. */
  formStateRestoreCallback(kept: unknown): void {
    this.#desk.kept.restore(kept)
  }

  /** All the choices, as they are in the page now: `{ input, label, group, note }`. */
  choices(): Choice[] {
    return this.#desk.choices.all()
  }

  /** What is chosen now, in the order in which the person chose. */
  chosen(): Choice[] {
    return this.#desk.choices.chosen()
  }

  /** Chooses this input, or takes it away, as a press does: the input sends `click`, `input` and `change`. It returns false when it is closed, or at the most. */
  set(input: HTMLInputElement, on: boolean): boolean {
    return this.#desk.choices.set(input, on)
  }

  protected controls(): HTMLInputElement[] {
    return this.#desk.choices.controls
  }

  protected check(): void {
    this.#desk.choices.check(this.isOn('required'))
  }

  protected place(error: HTMLElement): void {
    error.slot = 'error'
    this.append(error)
  }

  protected render(): void {
    const { asking, choices, finding } = this.#desk
    addSheet(this, pageStyles)
    this.#build()
    this.#drawTitle()
    const max = this.getAttribute('max')
    if (max !== null && !choices.isOne && choices.max === Infinity)
      this.warn(`has max="${max}". Write a whole number of 1 or more.`)
    this.#agree()
    quietOldSearch(this)
    choices.standIn(this.isOn('required'))
    asking.compare()
    choices.once(() => {
      this.refresh()
      finding.show()
    })
  }

  protected override refresh(): void {
    const { choices, draw } = this.#desk
    choices.once(() => {
      super.refresh()
      draw.draw()
    })
  }

  #drawTitle(): void {
    const legend = this.querySelector('fieldset > legend')
    if (!legend) this.warn('needs a name. Write <fieldset><legend>The name</legend> … </fieldset> around the choices.')
    setText(this.#title, tidy(legend?.textContent ?? ''))
    setLanguage(this.#title, legend && languageOf(legend))
  }

  #onInvalid(event: Event): void {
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
  }

  /** Starts the layout, when it is another one. */
  #build(): void {
    const wanted = this.getAttribute('layout') || 'sheet'
    const name = Object.hasOwn(layouts, wanted) ? wanted : 'sheet'
    if (name !== wanted) this.warn(`has no layout "${wanted}". It has: ${Object.keys(layouts).join(', ')}.`)
    if (this.#layout && this.#layoutName === name) return
    this.#layout?.stop?.()
    this.#layoutName = name
    const { choices, draw, finding, voice } = this.#desk
    draw.forgetLimits()
    this.shadowRoot.replaceChildren(voice.region, draw.about)
    this.#layout = layouts[name]!.layout({
      host: this,
      root: this.shadowRoot,
      title: this.#title,
      error: this.#error,
      chosen: draw.chosen,
      search: finding.part,
      input: finding.input,
      nothing: finding.nothing,
      slot: this.#slot,
      region: voice.region,
      limit: () => draw.makeLimit(),
      detail: (choice) => choices.detailOf(choice),
      say: (words) => voice.say(words),
    })
  }

  #agree(): void {
    agree(this.getAttribute('name'), this.#desk.choices.boxes, {
      warn: (text) => this.warn(text),
      tell: UbcPick.#tell,
    })
  }

  /** A script ticked this box, so its element draws. */
  static #tell(this: void, input: HTMLInputElement): void {
    const element = input.closest(UbcPick.tag)
    if (element instanceof UbcPick) element.changed()
  }

  #makeDesk(): Desk {
    // Each part reads another part only when it works, and all of them are here by then.
    const desk = { host: this.#makeHost() } as Desk
    desk.choices = makeChoices(this, desk)
    desk.made = makeMade(this, desk)
    desk.asking = makeAsking(this, desk)
    desk.finding = makeFinding(this, desk)
    desk.voice = makeVoices()
    desk.kept = makeKept(this, desk)
    desk.draw = makeDrawing(desk)
    return desk
  }

  /** What the parts need of the element. */
  #makeHost(): Host {
    const pick = this
    return {
      get layout() {
        return pick.#layout
      },
      get isAsked() {
        return pick.asked
      },
      get focused() {
        return pick.focused
      },
      warn: (text) => this.warn(text),
      agree: () => this.#agree(),
      refresh: () => this.refresh(),
      changed: () => this.changed(),
      tellFind: (detail) => void this.send<PickFind>('ubc-pick-find', detail),
    }
  }
}
