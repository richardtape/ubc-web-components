import { UbcAnswer, setProblem } from '../answer.ts'
import { setText, type Setting } from '../base.ts'
import { languageOf, setLanguage } from '../language.ts'

const kinds = ['one', 'many', 'rating']
const results = ['right', 'partly', 'wrong']

/** The words for a mark that has none: of the whole question, of a choice that the person chose, and of one that they did not. */
const words: Record<string, [string, string, string]> = {
  right: ['Right.', 'You chose this. It is right.', 'Right, and you did not choose it.'],
  partly: ['Partly right.', 'You chose this. It is partly right.', 'Partly right, and you did not choose it.'],
  wrong: ['Not right.', 'You chose this. It is not right.', 'Not right, and you did not choose it.'],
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
 * @slot - A fieldset with a legend, and one `<label><input> words</label>` for each choice.
 */
export class UbcChoice extends UbcAnswer {
  static tag = 'ubc-choice'
  static observedAttributes = ['name', 'kind', 'required']
  static switches = ['required']
  // The settings, as properties. `define` makes them from the attributes.
  declare name: Setting
  declare kind: 'one' | 'many' | 'rating' | null | undefined
  declare required: boolean | null | undefined
  static styles = ':host { display: block; position: relative }'
  /** The inputs that this element made required. */
  #required = new WeakSet<HTMLInputElement>()

  #said = document.createElement('p')
  /** The result that the page shows now. */
  #result = ''
  /** The page is open, so a new result is news. */
  #isOpen = false
  #hasFocus = false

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
    for (const input of this.controls()) setProblem(input, missing && input === open[0] ? 'Choose at least one answer.' : '')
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
    this.refresh()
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
    const isNews = this.#isOpen && result !== '' && result !== this.#result
    this.#result = result
    this.#isOpen = true
    if (!result) setText(this.#said, '')
    if (!isNews) return
    const { activeElement } = this.getRootNode() as Document | ShadowRoot
    if (this.#hasFocus && (!activeElement || activeElement === document.body || activeElement.matches(':disabled'))) {
      whole!.tabIndex = -1
      whole!.focus()
    } else setTimeout(() => {
      setLanguage(this.#said, languageOf(whole!))
      setText(this.#said, this.#result)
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
