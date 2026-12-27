import { makeVoice } from '../announce.ts'
import { UbcAnswer, makeNote, setProblem } from '../answer.ts'
import { setText, type Setting } from '../base.ts'
import { languageOf, type Theirs } from '../language.ts'

const kinds = ['one', 'many', 'rating']
const layouts = ['tiles', 'days', 'sheet']
const results = ['right', 'partly', 'wrong']

/** The words for a mark that has none: of the whole question, of a choice that the person chose, and of one that they did not. */
const words: Record<string, [string, string, string]> = {
  right: ['Right.', 'You chose this. It is right.', 'Right, and you did not choose it.'],
  partly: ['Partly right.', 'You chose this. It is partly right.', 'Partly right, and you did not choose it.'],
  wrong: ['Not right.', 'You chose this. It is not right.', 'Not right, and you did not choose it.'],
}

/** Writes an attribute only when it is new. */
const put = (part: Element, name: string, value: string) => {
  if (part.getAttribute(name) !== value) part.setAttribute(name, value)
}

/** A person can choose it: neither it nor a fieldset around it is disabled. */
const isOpen = (input: Element) => !input.matches(':disabled')
const isChosen = (input: HTMLInputElement) => input.checked

/** What a choice posts. It is the same when the app writes the choice again. */
const keyOf = (input: HTMLInputElement) => `${input.name}\n${input.value}`

/** A choice that is gone: the `value` of its input, and why, in words for the person. */
export type UnavailableChoice = { value: string; why: string }

/** Something that a person hears once, for as long as it is so. Two days can have a time with the same words, so `key` tells them apart. `words` is empty after they are said. */
type News = { key: string; words: string | Theirs; input: HTMLInputElement }

/**
 * The words of a choice, with no `<small>` but with the reason when it is gone, and what separates them from the next words.
 * A reason is a sentence of its own, so no comma comes after it.
 */
function wordsOf(input: HTMLInputElement): string {
  const label = input.labels?.[0]?.cloneNode(true) as Element | undefined
  const why = label?.querySelector('.ubc-why')
  label?.querySelectorAll('small').forEach((small) => small.remove())
  return (label?.textContent!.replace(/\s+/g, ' ').trim() ?? '') + (why ? `. ${why.textContent} ` : ', ')
}

/**
 * **The right answer must never be in a page that is still asking.** A student can read the source of a page. The
 * server marks the answer after the person sends it, and only then sends a page with marks. This element cannot mark an
 * answer itself. It closes a question that has marks, and then the form does not post the answer to that question.
 *
 * A question that a person answers by choosing. It makes large choices from the inputs inside it, which stay ordinary
 * inputs: the form posts them, with the script and without it.
 *
 * Put a fieldset inside, with the question in its legend. A screen reader then says the question once, for the group.
 * With no fieldset, the element is the group: name it with `aria-labelledby` or `aria-label`.
 *
 * To group the choices, such as times by day, put a fieldset with its own legend around each group, inside the first one.
 * For a choice that is not available, put `disabled` on its input, and say why in `<small>` in its label. For a group,
 * put `disabled` on its fieldset, and say why in its legend.
 *
 * **Times to book, and other choices in groups.** `layout` shows the groups in one of three ways. It needs the groups:
 * a fieldset with a legend around each day, inside the first fieldset. With no groups it warns. The HTML is the same for
 * each layout, and with no script the form works in each one.
 * - `tiles`: each day is open, in small tiles. Try this one first, because people can compare the days.
 * - `days`: one line for each day. A press opens its times and closes the other day. Use it for very many times. At first
 *   the day with the chosen time is open, or the first day with a free time. The line says what is chosen in its day. A
 *   day opens by itself when the person must see something in it. A day with nothing to choose has no button, and is open.
 * - `sheet`: one line for each time. Use it when each time has its own place, person or number of places.
 *
 * **At most so many.** `max="2"` with `kind="many"` lets a person choose two. Nothing is disabled, because a person can
 * change their mind. One more shows the error "Choose at most 2." at once, and the form waits. The person must know the
 * limit before the first choice, so write it in the legend: `<small>Choose one or two.</small>`. The server checks it too.
 *
 * **A choice that is gone while a person looks.** Set the property `unavailable`, a list of `{ value, why }`:
 * `choice.unavailable = [{ value: '14-1045', why: 'Just taken.' }]`. The choice shows `why`. If the person did
 * not choose it, it is disabled. If they did, it stays chosen, and a screen reader says it once. The form can still
 * post it, so the server must refuse it. Give the whole list each time: a choice that is not in it is free again.
 * A copy of the HTML, as `cloneNode` or a history snapshot makes, keeps `disabled`, so write the HTML of the choices again.
 *
 * In a rating, put the words of an end in `<small>` in its label: `<label><input …> 1 <small>Not sure</small></label>`.
 *
 * **After the answer is marked**, the server sends the question again, with the result in the HTML:
 * - `<fieldset disabled>`. Nobody can change the answer, and a form does not post it again. To let a person try again,
 *   the app links to a page that asks.
 * - The result of the question, after the legend: `<p data-mark="partly">Partly right.</p>`.
 * - In the label of each choice that needs one, a mark: `<small data-mark="right">You chose this. It is right.</small>`.
 *   The mark says what the choice is: `right`, `partly` or `wrong`. Mark a right choice that the person did not choose too.
 *   The words are the app's own, in its language and tone.
 * - An explanation with any HTML: `<div data-explains="choice">` after a label, or `<div data-explains="question">` last.
 *
 * A rating asks for an opinion, so no number is right. It closes with `<fieldset disabled>`, shows the number that the
 * person chose, and can have an explanation, but no marks.
 *
 * To show the result without a new page, change what is inside the element, and keep the element. A screen reader then
 * says the result once. If the focus was on a choice, it goes to the result.
 *
 * A script that changes an answer must send a `change` event from the input, or the message can be late.
 * @element ubc-choice
 * @attr {string} name - The name that the form posts. Give each input the same name. If one is different, the element changes it and warns.
 * @attr {"one" | "many" | "rating"} kind - `one` and `rating` need radio buttons, and `many` needs checkboxes. A rating has at most ten numbers, on one line. The default is `one`.
 * @attr {boolean} required - The form needs an answer. For `many`, that is at least one.
 * @attr {"tiles" | "days" | "sheet"} layout - How to show choices in groups, such as times by day. It needs a fieldset with a legend around each group. It is not for a rating.
 * @attr {number} max - The most choices that a person can make, for `many`. Write the limit in words in the legend too.
 * @slot - A fieldset with a legend, and one `<label><input> words</label>` for each choice.
 */
export class UbcChoice extends UbcAnswer {
  static tag = 'ubc-choice'
  static observedAttributes = ['name', 'kind', 'required', 'layout', 'max']
  static switches = ['required']
  // The settings, as properties. `define` makes them from the attributes.
  declare name: Setting
  declare kind: 'one' | 'many' | 'rating' | null | undefined
  declare required: boolean | null | undefined
  declare layout: 'tiles' | 'days' | 'sheet' | null | undefined
  declare max: Setting<number>
  static styles = ':host { display: block; position: relative }'
  /** The inputs that this element made required. */
  #required = new WeakSet<HTMLInputElement>()

  #voice = makeVoice('status')
  /** The result that the page shows now. */
  #result = ''
  /** The page is open, so a new result is news. */
  #isOpen = false
  #hasFocus = false
  /** The choices that are chosen, by `keyOf`, in the order in which the person chose them. */
  #chosen: string[] = []
  /** The open days, and what is in them. So a day stays open when the app writes it again. Before the first drawing of days, there is none. */
  #open: Set<unknown> | undefined
  /** What is so now. */
  #news: News[] = []
  #unavailable: UnavailableChoice[] = []
  /** The reason in the label of each choice that is gone. */
  #whys = new WeakMap<HTMLInputElement, HTMLElement>()
  /** The inputs that this element disabled. */
  #disabled = new WeakSet<HTMLInputElement>()

  constructor() {
    super()
    this.shadowRoot.append(document.createElement('slot'), this.#voice.region)
    this.addEventListener('focusin', () => {
      this.#hasFocus = true
    })
    // An input that is disabled or removed loses the focus too, but the person did not leave. Look when that is done.
    this.addEventListener('focusout', ({ target }) =>
      queueMicrotask(() => {
        if ((target as Element).isConnected && isOpen(target as Element)) this.#hasFocus = false
      }),
    )
    this.addEventListener('click', ({ target }) => {
      const button = (target as Element).closest<HTMLElement>('.ubc-open')
      if (button) this.#press(button)
    })
    // While a radio button in a closed day is chosen, Safari finds no radio button for the Tab key.
    this.addEventListener('keydown', (event) => {
      const button = event.target as Element
      const next =
        event.key === 'Tab' &&
        !event.shiftKey &&
        button.matches('.ubc-open[aria-expanded="true"]') &&
        this.controls().some((input) => input.checked && !input.checkVisibility()) &&
        button.parentElement!.querySelector<HTMLElement>('input:enabled')
      if (!next) return
      event.preventDefault()
      next.focus()
    })
    // The browser moves the focus to a wrong choice after this event, but only to one that a person can see and choose.
    // A disabled radio button of a required question is not valid either, so it does not count.
    this.addEventListener(
      'invalid',
      ({ target }) => {
        if (
          [target as HTMLInputElement, ...this.controls()].some(
            (input) => input.matches(':enabled:invalid') && input.checkVisibility(),
          )
        )
          return
        this.refresh(target as Element)
      },
      true,
    )
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#isOpen = document.readyState === 'complete'
  }

  /**
   * The choices that are gone while the page is open. A choice that nobody chose is disabled and says why. A choice that
   * the person chose stays, says why, and is announced once. Write `why` as a whole sentence that ends with a full stop,
   * because other words can come after it. Give the whole list each time. An empty list makes all of them free again.
   */
  get unavailable(): UnavailableChoice[] {
    return this.#unavailable.map((each) => ({ ...each }))
  }
  set unavailable(value: UnavailableChoice[]) {
    if (
      Array.isArray(value) &&
      value.every((each) => typeof each?.value === 'string' && typeof each.why === 'string')
    ) {
      this.#unavailable = value.map((each) => ({ ...each }))
      this.changed()
    } else this.warn('unavailable must be a list of { value: string, why: string }.')
  }

  protected controls(): HTMLInputElement[] {
    return [...this.querySelectorAll<HTMLInputElement>('input:is([type="radio"], [type="checkbox"])')]
  }

  protected check(): void {
    const open = this.controls().filter(isOpen)
    const chosen = this.#chosen.flatMap((key) => open.filter((input) => input.checked && keyOf(input) === key))
    const missing = this.#kind === 'many' && this.isOn('required') && !chosen.length
    const max = this.#max
    // The one after the last that fits, in the order in which the person chose them.
    const extra = chosen[max]
    const words = `Choose at most ${max}.`
    if (extra) {
      this.asked = true
      this.#news.push({ key: '', words, input: extra })
    }
    for (const input of this.controls())
      setProblem(input, input === extra ? words : missing && input === open[0] ? 'Choose at least one answer.' : '')
  }

  protected place(error: HTMLElement): void {
    const legend = this.querySelector('fieldset > legend')
    if (legend) legend.after(error)
    else this.prepend(error)
  }

  protected render(): void {
    const inputs = this.controls()
    this.#nameTheGroup()
    this.#agree(inputs)
    for (const input of inputs) {
      const need = this.isOn('required') && input.type === 'radio'
      if (need && !input.required) {
        // Only when it is not there: each write calls the observer of UbcAnswer, and so another drawing.
        this.#required.add(input)
        input.required = true
      } else if (!need && this.#required.delete(input)) input.required = false
    }
    const whole = this.#checkMarks(inputs)
    this.#checkLayout(inputs)
    const max = this.getAttribute('max')
    if (max !== null && !this.#max) this.warn(`has max="${max}". Write kind="many" and a whole number of 1 or more.`)
    this.refresh()
    this.#tell(whole) // last, because the end of other news empties the status
  }

  /** `shown` is a part that the person must see now, so its day opens. */
  protected override refresh(shown?: Element): void {
    const inputs = this.controls()
    const before = this.#chosen
    const now = inputs.filter(isChosen)
    const keys = now.map(keyOf)
    this.#chosen = [...new Set([...before, ...keys])].filter((key) => keys.includes(key))
    const old = this.#news
    this.#news = []
    this.#markGone(inputs)
    super.refresh() // `check` can add to the news too
    this.#news = this.#news.map((each) => old.find(({ key }) => key === each.key) ?? each)
    const fresh = this.#news.filter((each) => !old.includes(each))
    if (fresh.length || old.some((each) => !this.#news.includes(each))) {
      this.#voice.stop() // the same words again are news only in an empty status
      // Asked when it is time to speak. Until then more news can come, and old news can end.
      this.#voice.say(() =>
        this.#news.map((each) => {
          const { words } = each
          each.words = ''
          return words
        }),
      )
    }
    this.#drawDays(inputs, shown ?? now.find((input) => !this.#open || !before.includes(keyOf(input))), fresh)
  }

  /** Marks the choices that are gone. The ones that are still chosen are news. */
  #markGone(inputs: HTMLInputElement[]): void {
    for (const input of inputs) {
      const why = this.#unavailable.find((each) => each.value === input.value)?.why
      const label = input.labels?.[0]
      let small = this.#whys.get(input)
      if (why === undefined) small?.remove()
      else if (label) {
        if (!small) this.#whys.set(input, (small = makeNote('small', 'ubc-why')))
        setText(small, why)
        if (!label.contains(small)) label.append(' ', small)
        if (input.checked && isOpen(input))
          this.#news.push({ key: keyOf(input) + why, words: { theirs: wordsOf(input) }, input })
      }
      // A disabled input loses the focus, so one that has the focus waits until the first press or key after the person leaves it.
      // To do it at `focusout` moves the lines while a mouse button is down, and then the click is lost.
      const isShut = why !== undefined && !input.checked && input !== this.focused
      if (input.disabled ? !isShut && this.#disabled.delete(input) : isShut && this.#disabled.add(input))
        input.disabled = isShut
    }
  }

  #checkLayout(inputs: HTMLInputElement[]): void {
    const layout = this.getAttribute('layout')
    if (layout === null) return
    if (!layouts.includes(layout)) this.warn(`has layout="${layout}". Write tiles, days or sheet.`)
    else if (inputs.length && !this.#groups.length)
      this.warn(
        `has layout="${layout}", but no groups. Write <fieldset><legend>The day</legend> … </fieldset> around each day. A rating has no layout.`,
      )
  }

  /** The groups inside the question, such as days. A group inside a group is a part of it. */
  get #groups(): Element[] {
    return this.#kind === 'rating'
      ? []
      : [...this.querySelectorAll(':scope fieldset fieldset:not(:scope fieldset fieldset *) > legend')].map(
          (legend) => legend.parentElement!,
        )
  }

  /**
   * Draws the button of each day, and opens the day of a choice that is new. A day with nothing to choose has no button,
   * so it stays open. A day with the focus in it stays open too, or the focus is lost.
   */
  #drawDays(inputs: HTMLInputElement[], shown: Element | undefined, news: News[]): void {
    const { focused } = this
    const inside = (day: Element) => inputs.filter((input) => day.contains(input))
    const groups = this.getAttribute('layout') === 'days' ? this.#groups : []
    const days = groups.filter(
      (day) => inside(day).some(isOpen) || (focused && focused === day.querySelector('.ubc-open')),
    )
    for (const button of this.querySelectorAll('.ubc-open')) if (!days.includes(button.parentElement!)) button.remove()

    const marksOf = (day: Element) => [day, ...inside(day).map(keyOf)]
    let open = groups.filter((day) => day.contains(shown ?? null))
    // An open day can lose its last free time, and so its button. It still counts, or another day opens by itself.
    if (!open.length) open = groups.filter((day) => marksOf(day).some((each) => this.#open?.has(each)))
    // The first drawing, or the app replaced the open day with other times.
    if (!open.length && this.#open?.size !== 0) open = days.slice(0, 1)

    for (const day of days) {
      const legend = day.querySelector(':scope > legend')!
      const button = day.querySelector('.ubc-open') ?? makeNote('button', 'ubc-open')
      put(button, 'type', 'button')
      if (button.parentElement !== day) legend.after(button) // one that moves loses the focus
      // The person did not press anything for this news, so the other day stays open too.
      if ((day.contains(focused) && focused !== button) || news.some(({ input }) => day.contains(input))) open.push(day)
      // A copy of an element has copies of these ids. Its buttons are new, so its legends get new ones too.
      if (/^(ubc-of-|$)/.test(legend.id)) put(legend, 'id', `ubc-of-${button.id}`)
      put(button, 'aria-labelledby', `${legend.id} ${button.id}`)
      put(button, 'aria-expanded', String(open.includes(day)))
      const words = inside(day).filter(isChosen).map(wordsOf).join('').replace(/,? $/, '')
      if (button.textContent !== (words && `Chosen: ${words}`))
        button.replaceChildren(
          ...(words
            ? [Object.assign(document.createElement('span'), { lang: 'en', textContent: 'Chosen:' }), ` ${words}`]
            : []),
        )
    }
    this.#open = days.length ? new Set(open.flatMap(marksOf)) : undefined
  }

  /** A day above can close, so the page scrolls by the same amount. The pressed line stays under the finger. */
  #press(button: HTMLElement): void {
    const top = () => button.getBoundingClientRect().top
    const before = top()
    button.focus() // Safari does not do it, and the day with the focus stays open
    this.#open = new Set()
    this.refresh(button.ariaExpanded === 'true' ? undefined : button)
    for (let part = button.parentElement; part; part = part.parentElement)
      part.scrollBy({ top: top() - before, behavior: 'instant' })
  }

  /** `NaN` when there is no limit. */
  get #max(): number {
    const max = Number(this.getAttribute('max'))
    return this.#kind === 'many' && max > 0 && max % 1 === 0 ? max : NaN
  }

  get #kind(): string {
    const kind = this.getAttribute('kind')
    return kind && kinds.includes(kind) ? kind : 'one'
  }

  #nameTheGroup(): void {
    const fieldset = this.querySelector('fieldset')
    if (fieldset) {
      if (!fieldset.querySelector(':scope > legend'))
        this.warn('has a fieldset with no question: put it first, in <legend>.')
      return
    }
    if (!this.hasAttribute('role')) this.setAttribute('role', 'group')
    if (!this.hasAttribute('aria-label') && !this.hasAttribute('aria-labelledby'))
      this.warn('has no question. Write <fieldset><legend>The question</legend> … </fieldset> around the choices.')
  }

  #checkMarks(inputs: HTMLInputElement[]): HTMLElement | undefined {
    const marks = [...this.querySelectorAll<HTMLElement>('[data-mark]')]
    const whole = marks.find((mark) => !mark.closest('label'))
    this.#checkWords(marks)
    for (const {
      dataset: { explains },
    } of this.querySelectorAll<HTMLElement>('[data-explains]'))
      if (explains !== 'choice' && explains !== 'question')
        this.warn(`has data-explains="${explains}". Write choice or question.`)

    const isAsking = inputs.some(isOpen)
    if (isAsking && !marks.length && this.querySelector('[data-explains]'))
      this.warn(
        'has data-explains in a question that is still open, so a student can read the answer in the page. Send explanations only after the answer, with <fieldset disabled>.',
      )
    if (isAsking && marks.length) {
      this.warn(
        'has a mark in a question that is still open, so a student can read the right answer in the page. Send marks only after the answer, with <fieldset disabled>.',
      )
      const fieldset = this.querySelector('fieldset')
      if (fieldset) fieldset.disabled = true
      for (const input of inputs) if (isOpen(input)) input.disabled = true
    }
    if (this.#kind === 'rating' && marks.some((mark) => mark.closest('label')))
      this.warn('has a mark on a number, but a rating has no right number. Write kind="one", or remove the mark.')
    else if (
      marks.length &&
      !(whole && inputs[0] && whole.compareDocumentPosition(inputs[0]) & Node.DOCUMENT_POSITION_FOLLOWING)
    )
      this.warn(
        'has marks, but no result before the choices. Write <p data-mark="right">Right.</p> after the <legend>.',
      )
    return whole
  }

  #checkWords(marks: HTMLElement[]): void {
    for (const mark of marks) {
      const value = mark.dataset.mark!
      if (!results.includes(value)) this.warn(`has data-mark="${value}". Write right, partly or wrong.`)
      else if (!mark.textContent!.trim()) {
        this.warn(
          'has a mark with no words, and put English words in it. Write the words in the HTML: without the script, nobody can read them.',
        )
        const input = mark.closest('label')?.querySelector('input')
        mark.textContent = words[value]![input ? (input.checked ? 1 : 2) : 0]
        mark.lang = 'en'
      }
    }
  }

  /** Tells a person about a result that arrives in an open page. The focus does it, or an announcement, but not both. */
  #tell(whole: HTMLElement | undefined): void {
    const result = whole?.textContent!.trim() ?? ''
    if (!result && this.#result) this.#voice.stop()
    const isNews = this.#isOpen && result !== '' && result !== this.#result
    this.#result = result
    this.#isOpen = true
    if (!isNews) return
    const { focused } = this
    if (this.#hasFocus && (!focused || focused === document.body || !isOpen(focused))) {
      whole!.tabIndex = -1
      whole!.focus()
    } else this.#voice.say(() => [{ theirs: result, lang: languageOf(whole!) }])
  }

  /** Makes the inputs post what the element says. */
  #agree(inputs: HTMLInputElement[]): void {
    const kind = this.getAttribute('kind')
    if (kind !== null && !kinds.includes(kind)) this.warn(`has kind="${kind}". Write one, many or rating.`)
    if (!inputs.length)
      return this.warn(
        'has no choices. Write <label><input type="radio" name="…" value="…"> words</label> for each one.',
      )
    if (this.#kind === 'rating' && inputs.length > 10)
      this.warn('kind="rating" has more than ten numbers, so they are too small on a phone.')
    if (inputs.some((input) => !input.hasAttribute('value')))
      this.warn('has an input with no value, so the form posts "on". Give each input a value.')

    const type = this.#kind === 'many' ? 'checkbox' : 'radio'
    const own = this.getAttribute('name') || undefined
    const name = this.#name
    if (!name) this.warn('has no name, so the form does not post the answer. Write name="…" on it and on each input.')
    // Checkboxes can have a name each, when the element has none.
    const isWrong = (input: HTMLInputElement) =>
      name !== undefined && input.name !== name && (own !== undefined || type === 'radio' || !input.name)
    const others = inputs.filter((input) => input.type !== type || isWrong(input))
    if (others.length) {
      this.warn(
        `changed ${others.length} of its ${inputs.length} inputs to ${name ? `name="${name}" ` : ''}type="${type}". Write that in the HTML too: without the script, the form posts what is there.`,
      )
      for (const input of others) {
        if (isWrong(input)) input.name = name!
        input.type = type
      }
    }
    if (name && this.#hasTwinBefore(name, inputs[0]!.form))
      this.warn(
        `has name="${name}", and so has another one before it in this form. They share one answer. Give each question its own name.`,
      )
  }

  /** The name of the element, or the first name in it. An empty name posts nothing, so it does not count. */
  get #name(): string | undefined {
    return this.getAttribute('name') || this.controls().find((input) => input.name)?.name
  }

  #hasTwinBefore(name: string, form: HTMLFormElement | null): boolean {
    for (const other of (this.getRootNode() as ParentNode).querySelectorAll('ubc-choice')) {
      if (other === this) return false
      if (other instanceof UbcChoice && other.#name === name && other.controls()[0]?.form === form) return true
    }
    return false
  }
}
