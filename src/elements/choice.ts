import { UbcAnswer, setProblem } from '../answer.ts'

const kinds = ['one', 'many', 'rating']

/**
 * A question that a person answers by choosing. It makes large choices from the inputs inside it, which stay ordinary
 * inputs: the form posts them, with the script and without it.
 *
 * Put a fieldset inside, with the question in its legend. A screen reader then says the question once, for the group.
 * With no fieldset, the element is the group: name it with `aria-labelledby` or `aria-label`.
 *
 * To group the choices, such as times by day, put a fieldset with its own legend around each group, inside the first one.
 * For a choice that is not available, put `disabled` on its input, and say why in `<small>` in its label.
 *
 * In a rating, put the words of an end in `<small>` in its label: `<label><input …> 1 <small>Not sure</small></label>`.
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
  static styles = ':host { display: block }'
  /** The inputs that this element made required. */
  #required = new WeakSet<HTMLInputElement>()

  constructor() {
    super()
    this.shadowRoot.append(document.createElement('slot'))
  }

  protected controls(): HTMLInputElement[] {
    return [...this.querySelectorAll<HTMLInputElement>('input:is([type="radio"], [type="checkbox"])')]
  }

  protected check(): void {
    const open = this.controls().filter((input) => !input.matches(':disabled'))
    const missing = this.#kind === 'many' && this.hasAttribute('required') && !open.some((input) => input.checked)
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
      const need = this.hasAttribute('required') && input.type === 'radio'
      if (need && !input.required) this.#required.add(input)
      if (need) input.required = true
      else if (this.#required.delete(input)) input.required = false
    }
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

  /** Makes the inputs post what the element says. */
  #agree(inputs: HTMLInputElement[]): void {
    const kind = this.getAttribute('kind')
    if (kind !== null && !kinds.includes(kind)) this.warn(`has kind="${kind}". Write one, many or rating.`)
    if (!inputs.length) return this.warn('has no choices. Write <label><input type="radio" name="…" value="…"> words</label> for each one.')
    if (this.#kind === 'rating' && inputs.length > 10) this.warn('kind="rating" has more than ten numbers, so they are too small on a phone.')
    if (inputs.some((input) => !input.hasAttribute('value'))) this.warn('has an input with no value, so the form posts "on". Give each input a value.')

    const type = this.#kind === 'many' ? 'checkbox' : 'radio'
    const name = this.getAttribute('name') ?? (type === 'radio' ? inputs[0]!.name : undefined)
    const others = inputs.filter((input) => input.type !== type || (name !== undefined && input.name !== name))
    if (!others.length) return
    const wanted = `${name === undefined ? '' : `name="${name}" `}type="${type}"`
    this.warn(`changed ${others.length} of its ${inputs.length} inputs to ${wanted}. Write that in the HTML too: without the script, the form posts what is there.`)
    for (const input of others) {
      if (name !== undefined) input.name = name
      input.type = type
    }
  }
}
