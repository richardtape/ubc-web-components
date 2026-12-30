// The boxes of the page: what they say, what is chosen, and how many can be.
import { setProblem } from '../answer.ts'
import type { Choice } from '../elements/pick.ts'
import type { Words } from '../language.ts'
import type { Choices, Desk } from './desk.ts'
import { make } from './make.ts'
import { isOpen, wordsOf } from './read.ts'

class ChoicesOfPick implements Choices {
  #pick: HTMLElement
  #desk: Pick<Desk, 'host'>
  /** With no box in the page, `required` needs something that stops the form. It has no name, so it posts nothing. */
  #blank = make('input', '')
  /** What is chosen, in the order in which the person chose. */
  #order: HTMLInputElement[] = []
  /** The choices, while one drawing uses them. To read 300 labels takes time. */
  #read: Choice[] | undefined

  constructor(pick: HTMLElement, desk: Pick<Desk, 'host'>) {
    this.#pick = pick
    this.#desk = desk
    Object.assign(this.#blank, {
      type: 'checkbox',
      hidden: true,
      autocomplete: 'off',
    })
  }

  get controls(): HTMLInputElement[] {
    return [...this.#pick.querySelectorAll<HTMLInputElement>('input:is([type="radio"], [type="checkbox"])')]
  }

  get boxes(): HTMLInputElement[] {
    return this.controls.filter((input) => input !== this.#blank)
  }

  get isOne(): boolean {
    return this.controls[0]?.type === 'radio'
  }

  get max(): number {
    const max = Number(this.#pick.getAttribute('max'))
    return !this.isOne && max > 0 && max % 1 === 0 ? max : Infinity
  }

  get unit(): Words[number] {
    const unit = this.#pick.getAttribute('unit')
    return unit ? { theirs: unit } : 'choices'
  }

  get limitWords(): Words {
    const max = this.max,
      { length } = this.sent()
    if (max === Infinity) return []
    if (length > max) return [`Choose at most ${max}. You have ${length}.`]
    return [length === max ? `You have ${max}, the most. Remove one to choose another.` : `At most ${max}.`]
  }

  all(): Choice[] {
    if (this.#read) return this.#read
    const groups = new Map<Element, string>()
    return this.boxes.map((input) => {
      const [label, note] = wordsOf(input.closest('label') ?? input.labels?.[0])
      const fieldset = input.closest('fieldset')
      let group = ''
      if (fieldset && this.#pick.contains(fieldset.parentElement!.closest('fieldset'))) {
        group = groups.get(fieldset) ?? wordsOf(fieldset.querySelector(':scope > legend')).join(' ').trim()
        groups.set(fieldset, group)
      }
      return { input, label, group, note }
    })
  }

  chosen(): Choice[] {
    const on = new Map(
      this.all()
        .filter(({ input }) => input.checked)
        .map((choice) => [choice.input, choice]),
    )
    this.#order = [...new Set([...this.#order.filter((input) => on.has(input)), ...on.keys()])]
    return this.#order.map((input) => on.get(input)!)
  }

  sent(): Choice[] {
    return this.chosen().filter(isOpen)
  }

  set(input: HTMLInputElement, on: boolean): boolean {
    if (input.checked === on) return true
    if (input.matches(':disabled')) return false
    if (input.ariaDisabled === 'true') this.#desk.host.refresh() // a script can have made room a moment ago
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

  detailOf({ input, label, group, note }: Choice): string {
    const isTwin = this.all().some(
      (each) => each.input !== input && each.label === label && (!note || each.note === note),
    )
    return [note, isTwin && group].filter(Boolean).join(', ')
  }

  once(draw: () => void): void {
    const before = this.#read
    this.#read = this.all()
    try {
      draw()
    } finally {
      this.#read = before
    }
  }

  forget(): void {
    this.#read = undefined
  }

  check(isRequired: boolean): void {
    const controls = this.controls,
      sent = this.sent()
    const first = isRequired && !sent.length ? controls.find((input) => !input.matches(':disabled')) : undefined
    const extra = sent[this.max]?.input
    for (const input of controls) {
      let problem = ''
      if (input === extra) problem = `Choose at most ${this.max}.`
      else if (input === first) problem = this.isOne ? 'Choose one.' : 'Choose at least one.'
      setProblem(input, problem)
    }
  }

  standIn(isRequired: boolean): void {
    const isEmpty = isRequired && !this.boxes.length
    if (isEmpty === this.#blank.isConnected) return
    if (isEmpty) this.#pick.append(this.#blank)
    else this.#blank.remove()
  }
}

/** Makes the reader of the boxes of one element. */
export const makeChoices = (pick: HTMLElement, desk: Pick<Desk, 'host'>): Choices => new ChoicesOfPick(pick, desk)
