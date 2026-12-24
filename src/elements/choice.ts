import { UbcAnswer, makeNote, setProblem } from '../answer.ts'
import { setText, type Setting } from '../base.ts'
import { languageOf, setLanguage } from '../language.ts'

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
const put = (part: Element, name: string, value: string) => { if (part.getAttribute(name) !== value) part.setAttribute(name, value) }

/** What a choice posts. It is the same when the app writes the choice again. */
const keyOf = (input: HTMLInputElement) => `${input.name}\n${input.value}`

/** The words of a choice, with no `<small>`. */
function wordsOf(input: HTMLInputElement): string {
  const label = input.labels?.[0]?.cloneNode(true) as Element | undefined
  label?.querySelectorAll('small').forEach((small) => small.remove())
  return label?.textContent!.replace(/\s+/g, ' ').trim() ?? ''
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

  #said = document.createElement('p')
  /** The result that the page shows now. */
  #result = ''
  /** The page is open, so a new result is news. */
  #isOpen = false
  #hasFocus = false
  /** The choices that are chosen, by `keyOf`, in the order in which the person chose them. */
  #chosen: string[] = []
  /** The open days, and what is in them. So a day stays open when the app writes it again. Before the first drawing of days, there is none. */
  #open: Set<unknown> | undefined
  /** What the status said, and is still so. */
  #news: string[] = []
  /** The status says these words in a moment. */
  #next = ''
  #tooMany: string | undefined

  constructor() {
    super()
    this.#said.role = 'status'
    this.#said.className = 'voice'
    this.shadowRoot.append(document.createElement('slot'), this.#said)
    this.addEventListener('focusin', () => { this.#hasFocus = true })
    // An input that is disabled or removed loses the focus too, but the person did not leave. Look when that is done.
    this.addEventListener('focusout', ({ target }) => queueMicrotask(() => {
      if ((target as Element).isConnected && !(target as Element).matches(':disabled')) this.#hasFocus = false
    }))
    this.addEventListener('click', ({ target }) => {
      const button = (target as Element).closest<HTMLElement>('.ubc-open')
      if (button) this.#press(button)
    })
    // While a radio button in a closed day is chosen, Safari finds no radio button for the Tab key.
    this.addEventListener('keydown', (event) => {
      const button = event.target as Element
      if (event.key !== 'Tab' || event.shiftKey || !button.matches('.ubc-open') || !this.controls().some((input) => input.checked && !input.checkVisibility())) return
      const next = button.parentElement!.querySelector<HTMLElement>('input:enabled')
      if (!next?.checkVisibility()) return
      event.preventDefault()
      next.focus()
    })
    // The browser moves the focus to a wrong choice after this event, but only to one that a person can see.
    this.addEventListener('invalid', ({ target }) => {
      if ([target as HTMLInputElement, ...this.controls()].some((input) => !input.validity.valid && input.checkVisibility())) return
      this.#show((target as Element).closest('fieldset'))
    }, true)
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#isOpen = document.readyState === 'complete'
  }

  protected controls(): HTMLInputElement[] {
    return [...this.querySelectorAll<HTMLInputElement>('input:is([type="radio"], [type="checkbox"])')]
  }

  protected check(): void {
    const open = this.controls().filter((input) => !input.matches(':disabled'))
    const missing = this.#kind === 'many' && this.isOn('required') && !open.some((input) => input.checked)
    const chosen = open.filter((input) => input.checked).map(keyOf)
    // The one that is too many is the one after the last that fits, in the order in which the person chose them.
    const extra = this.#chosen.filter((key) => chosen.includes(key))[this.#max]
    this.#tooMany = extra && `Choose at most ${this.#max}.`
    if (extra) this.asked = true
    for (const input of this.controls())
      setProblem(input, extra && keyOf(input) === extra ? this.#tooMany! : missing && input === open[0] ? 'Choose at least one answer.' : '')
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
    this.#checkMarks(inputs)
    this.#checkLayout(inputs)
    const max = this.getAttribute('max')
    if (max !== null && !this.#max) this.warn(`has max="${max}". It needs kind="many", and a whole number of 1 or more.`)
    this.refresh()
  }

  protected override refresh(): void {
    const inputs = this.controls()
    const before = this.#chosen
    const now = inputs.filter((input) => input.checked)
    const keys = now.map(keyOf)
    this.#chosen = [...new Set([...before.filter((key) => keys.includes(key)), ...keys])]
    super.refresh()
    const news = this.#tooMany ? [this.#tooMany] : []
    const fresh = news.filter((each) => !this.#news.includes(each))
    if (fresh.length || (this.#news.length && !news.length)) this.#say(fresh.join(' '), 'en')
    this.#news = news
    this.#drawDays(inputs, now.find((input) => !before.includes(keyOf(input))))
  }

  #checkLayout(inputs: HTMLInputElement[]): void {
    const layout = this.getAttribute('layout')
    if (layout === null) return
    if (!layouts.includes(layout)) this.warn(`has layout="${layout}". Write tiles, days or sheet.`)
    else if (this.#kind === 'rating') this.warn('has a layout, but a rating has none. Remove layout.')
    else if (inputs.length && !this.#groups.length) this.warn(`has layout="${layout}", but its choices are not in groups. Put a <fieldset> with a <legend> around each day, inside the first <fieldset>.`)
  }

  /** The groups inside the question, such as days. A group inside a group is a part of it. */
  get #groups(): HTMLFieldSetElement[] {
    const question = this.querySelector('fieldset')
    return [...question?.querySelectorAll('fieldset') ?? []].filter((group) => group.parentElement!.closest('fieldset') === question && group.querySelector(':scope > legend'))
  }

  /**
   * Draws the button of each day, and opens the day of a choice that is new. A day with nothing to choose has no button,
   * so it stays open. A day with the focus in it stays open too, or the focus is lost.
   */
  #drawDays(inputs: HTMLInputElement[], fresh: HTMLInputElement | undefined): void {
    const { focused } = this
    const inside = (day: Element) => inputs.filter((input) => day.contains(input))
    const isDays = this.getAttribute('layout') === 'days' && this.#kind !== 'rating'
    const days = isDays ? this.#groups.filter((day) => inside(day).some((input) => !input.matches(':disabled'))) : []
    for (const button of this.querySelectorAll('.ubc-open')) if (!days.includes(button.parentElement as HTMLFieldSetElement)) button.remove()

    const isOpen = (day: Element) => [day, ...inside(day).map(keyOf)].some((each) => this.#open?.has(each))
    let open = days.filter((day) => day.contains(fresh ?? null))
    if (!open.length) open = days.filter(isOpen)
    // The first drawing, or the app replaced the open day with other times.
    if (!open.length && this.#open?.size !== 0) open = [days.find((day) => inside(day).some((input) => input.checked)) ?? days[0]!]

    for (const day of days) {
      const legend = day.querySelector(':scope > legend')!
      let button = day.querySelector(':scope > .ubc-open')
      if (!button) {
        button = makeNote('button', 'ubc-open')
        button.setAttribute('type', 'button')
      }
      if (legend.nextElementSibling !== button) legend.after(button)
      if (day.contains(focused) && focused !== button && !open.includes(day)) open.push(day)
      // A copy of an element has copies of these ids. Its buttons are new, so its legends get new ones too.
      if (/^(ubc-of-|$)/.test(legend.id)) put(legend, 'id', `ubc-of-${button.id}`)
      put(button, 'aria-labelledby', `${legend.id} ${button.id}`)
      put(button, 'aria-expanded', String(open.includes(day)))
      const words = inside(day).filter((input) => input.checked).map(wordsOf).join(', ')
      if (button.textContent !== (words && `Chosen: ${words}`))
        button.replaceChildren(...words ? [Object.assign(document.createElement('span'), { lang: 'en', textContent: 'Chosen:' }), ` ${words}`] : [])
    }
    this.#open = days.length ? new Set(open.flatMap((day) => [day, ...inside(day).map(keyOf)])) : undefined
  }

  #show(day: Element | null): void {
    this.#open = new Set(day ? [day] : [])
    this.refresh()
  }

  /** A day above can close, so the page scrolls by the same amount. The pressed line stays under the finger. */
  #press(button: HTMLElement): void {
    const top = () => button.getBoundingClientRect().top
    const before = top()
    button.focus({ preventScroll: true }) // Safari does not do it, and the day with the focus stays open
    this.#show(button.ariaExpanded === 'true' ? null : button.parentElement)
    for (let part = button.parentElement; part; part = part.parentElement) part.scrollBy({ top: top() - before, behavior: 'instant' })
  }

  /** `NaN` when there is no limit. */
  get #max(): number {
    const max = this.getAttribute('max') ?? ''
    return this.#kind === 'many' && /^[1-9]\d*$/.test(max) ? Number(max) : NaN
  }

  get #kind(): string {
    const kind = this.getAttribute('kind')
    return kind && kinds.includes(kind) ? kind : 'one'
  }

  #nameTheGroup(): void {
    const fieldset = this.querySelector('fieldset')
    if (fieldset) {
      if (!fieldset.querySelector(':scope > legend')) this.warn('has a fieldset with no question: put it first, in <legend>.')
      return
    }
    if (!this.hasAttribute('role')) this.setAttribute('role', 'group')
    if (!this.hasAttribute('aria-label') && !this.hasAttribute('aria-labelledby'))
      this.warn('has no question. Write <fieldset><legend>The question</legend> … </fieldset> around the choices.')
  }

  #checkMarks(inputs: HTMLInputElement[]): void {
    const marks = [...this.querySelectorAll<HTMLElement>('[data-mark]')]
    const whole = marks.find((mark) => !mark.closest('label'))
    this.#checkWords(marks)
    for (const { dataset: { explains } } of this.querySelectorAll<HTMLElement>('[data-explains]'))
      if (explains !== 'choice' && explains !== 'question') this.warn(`has data-explains="${explains}". Write choice or question.`)

    const isOpen = inputs.some((input) => !input.matches(':disabled'))
    if (isOpen && !marks.length && this.querySelector('[data-explains]'))
      this.warn('has data-explains in a question that is still open, so a student can read the answer in the page. Send explanations only after the answer, with <fieldset disabled>.')
    if (isOpen && marks.length) {
      this.warn('has a mark in a question that is still open, so a student can read the right answer in the page. Send marks only after the answer, with <fieldset disabled>.')
      const fieldset = this.querySelector('fieldset')
      if (fieldset) fieldset.disabled = true
      for (const input of inputs) if (!input.matches(':disabled')) input.disabled = true
    }
    if (this.#kind === 'rating' && marks.some((mark) => mark.closest('label'))) this.warn('has a mark on a number, but a rating has no right number. Write kind="one", or remove the mark.')
    else if (marks.length && !(whole && inputs[0] && whole.compareDocumentPosition(inputs[0]) & Node.DOCUMENT_POSITION_FOLLOWING))
      this.warn('has marks, but no result before the choices. Write <p data-mark="right">Right.</p> after the <legend>.')
    this.#tell(whole)
  }

  #checkWords(marks: HTMLElement[]): void {
    for (const mark of marks) {
      const value = mark.dataset.mark!
      if (!results.includes(value)) this.warn(`has data-mark="${value}". Write right, partly or wrong.`)
      else if (!mark.textContent!.trim()) {
        this.warn('has a mark with no words, and put English words in it. Write the words in the HTML: without the script, nobody can read them.')
        const input = mark.closest('label')?.querySelector('input')
        mark.textContent = words[value]![input ? (input.checked ? 1 : 2) : 0]
        mark.lang = 'en'
      }
    }
  }

  /** Tells a person about a result that arrives in an open page. The focus does it, or an announcement, but not both. */
  #tell(whole: HTMLElement | undefined): void {
    const result = whole?.textContent!.trim() ?? ''
    if (!result && this.#result) this.#say('')
    const isNews = this.#isOpen && result !== '' && result !== this.#result
    this.#result = result
    this.#isOpen = true
    if (!isNews) return
    const { activeElement } = this.getRootNode() as Document | ShadowRoot
    if (this.#hasFocus && (!activeElement || activeElement === document.body || activeElement.matches(':disabled'))) {
      whole!.tabIndex = -1
      whole!.focus()
    } else this.#say(result, languageOf(whole!))
  }

  /** Says these words once. It empties the status first, so it can say the same words again later. */
  #say(words: string, language?: string): void {
    this.#next = words
    setText(this.#said, '')
    setTimeout(() => {
      setLanguage(this.#said, language)
      setText(this.#said, this.#next)
    }, 100) // a new live region needs a moment before it speaks
  }

  /** Makes the inputs post what the element says. */
  #agree(inputs: HTMLInputElement[]): void {
    const kind = this.getAttribute('kind')
    if (kind !== null && !kinds.includes(kind)) this.warn(`has kind="${kind}". Write one, many or rating.`)
    if (!inputs.length) return this.warn('has no choices. Write <label><input type="radio" name="…" value="…"> words</label> for each one.')
    if (this.#kind === 'rating' && inputs.length > 10) this.warn('kind="rating" has more than ten numbers, so they are too small on a phone.')
    if (inputs.some((input) => !input.hasAttribute('value'))) this.warn('has an input with no value, so the form posts "on". Give each input a value.')

    const type = this.#kind === 'many' ? 'checkbox' : 'radio'
    const own = this.getAttribute('name') || undefined
    const name = this.#name
    if (!name) this.warn('has no name, so the form does not post the answer. Write name="…" on it and on each input.')
    // Checkboxes can have a name each, when the element has none.
    const isWrong = (input: HTMLInputElement) => name !== undefined && input.name !== name && (own !== undefined || type === 'radio' || !input.name)
    const others = inputs.filter((input) => input.type !== type || isWrong(input))
    if (others.length) {
      this.warn(`changed ${others.length} of its ${inputs.length} inputs to ${name ? `name="${name}" ` : ''}type="${type}". Write that in the HTML too: without the script, the form posts what is there.`)
      for (const input of others) {
        if (isWrong(input)) input.name = name!
        input.type = type
      }
    }
    if (name && this.#hasTwinBefore(name, inputs[0]!.form)) this.warn(`has name="${name}", and so has another one before it in this form. They share one answer. Give each question its own name.`)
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
