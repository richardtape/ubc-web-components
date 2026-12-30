// Shows what is chosen, and the limit.
import { drawEach, setText } from '../base.ts'
import type { Choice } from '../elements/pick.ts'
import { languageOf, setLanguage, setWords } from '../language.ts'
import type { Desk, Drawing } from './desk.ts'
import { make } from './make.ts'
import { isOpen } from './read.ts'

type Needs = Pick<Desk, 'host' | 'choices' | 'made' | 'voice' | 'kept'>

/** A key for each box, for the list of what is chosen. */
const keys = new WeakMap<HTMLInputElement, string>()
let count = 0
const keyOf = (input: HTMLInputElement) => keys.get(input) ?? (keys.set(input, String(++count)), String(count))

/** At the most, a box that is not chosen is closed. It never gets `disabled`, so a person can still reach it. */
function closeOthers(choices: readonly Choice[], isFull: boolean): void {
  for (const { input } of choices) {
    const isShut = isFull && !input.checked
    if (isShut !== input.hasAttribute('aria-disabled')) input.toggleAttribute('aria-disabled', isShut)
    if (isShut && input.ariaDisabled !== 'true') input.ariaDisabled = 'true'
  }
}

class DrawingOfPick implements Drawing {
  #desk: Needs
  #none = make('p', 'none')
  #list = make('ul', '')
  #chosen = make('div', 'chosen', this.#none, this.#list)
  /** The error and the limit, for a control in the shadow root. That cannot point at the error in the page. */
  #about = make('p', '')
  #limits: HTMLElement[] = []
  #wasFull: boolean | undefined

  constructor(desk: Needs) {
    this.#desk = desk
    this.#list.role = 'list' // Safari forgets it, because the list has no marks
    this.#list.ariaLabel = 'Chosen'
    Object.assign(this.#about, { id: 'about', hidden: true })
  }

  get chosen(): HTMLElement {
    return this.#chosen
  }

  get about(): HTMLElement {
    return this.#about
  }

  makeLimit(): HTMLElement {
    const limit = make('p', 'limit')
    this.#limits.push(limit)
    return limit
  }

  forgetLimits(): void {
    this.#limits = []
  }

  draw(): void {
    const { host, choices, made, kept } = this.#desk
    if (!host.layout) return
    const all = choices.all(),
      chosen = choices.chosen(),
      { length } = choices.sent()
    const isFull = length >= choices.max
    made.bind()
    kept.save(all)
    closeOthers(all, isFull)
    this.#drawLimit(length, isFull)
    this.#describe(all)
    this.#drawChosen(all, chosen)
    host.layout.changed?.()
  }

  #drawLimit(length: number, isFull: boolean): void {
    const { choices, voice } = this.#desk
    const { max } = choices
    let state = isFull ? 'full' : ''
    if (length > max) state = 'over'
    for (const limit of this.#limits) {
      setWords(limit, choices.limitWords)
      limit.hidden = max === Infinity
      limit.dataset.state = state
    }
    if (isFull && this.#wasFull === false) voice.say(() => choices.limitWords)
    this.#wasFull = isFull
  }

  /** Writes the error and the limit for a control in the shadow root. */
  #describe(all: readonly Choice[]): void {
    const { host, choices } = this.#desk
    const wrong = host.isAsked && all.find(({ input }) => input.willValidate && !input.validity.valid)
    setText(this.#about, [wrong ? wrong.input.validationMessage : '', ...choices.limitWords].join(' ').trim())
  }

  #drawChosen(all: readonly Choice[], chosen: readonly Choice[]): void {
    this.#none.hidden = chosen.length > 0
    this.#list.hidden = !chosen.length
    setWords(this.#none, ['No ', this.#desk.choices.unit, ' chosen yet.'])
    const isClosed = !all.some(isOpen)
    drawEach(
      this.#list,
      chosen,
      ({ input }) => keyOf(input),
      () => this.#makeRow(),
      (row, choice) => this.#fill(row, choice, isClosed),
    )
  }

  /** Writes the words of one line. `isClosed`: the app closed all boxes, so no line has to say it. */
  #fill(row: HTMLLIElement, choice: Choice, isClosed: boolean): void {
    const { input, label } = choice
    const [words, button] = row.children as unknown as [HTMLElement, HTMLElement]
    const [name, more, why] = words.children as unknown as [HTMLElement, HTMLElement, HTMLElement]
    const detail = this.#desk.choices.detailOf(choice)
    const lang = languageOf(input)
    setText(name, label)
    setText(more, detail)
    for (const part of [name, more]) setLanguage(part, lang)
    more.hidden = !detail
    button.hidden = !isOpen(choice)
    setWords(why, isClosed || isOpen(choice) ? [] : ['You cannot change this one.'])
    setWords(button.querySelector('.voice')!, [' ', { theirs: detail ? `${label}, ${detail}` : label, lang }])
  }

  /** One line of what is chosen. */
  #makeRow(): HTMLLIElement {
    const button = make('button', '', new Text('Remove'), make('span', 'voice'))
    button.type = 'button'
    button.lang = 'en'
    const row = make(
      'li',
      '',
      make('span', '', make('span', 'name'), make('span', 'note'), make('span', 'note')),
      button,
    )
    button.addEventListener('click', () => this.#remove(row))
    return row
  }

  /** The person pressed Remove in this line. The focus goes to the next one. */
  #remove(row: HTMLLIElement): void {
    const { host, choices, voice } = this.#desk
    const at = [...this.#list.children].indexOf(row)
    const choice = choices.chosen()[at]
    if (!choice) return
    const detail = choices.detailOf(choice)
    if (!choices.set(choice.input, false)) return
    host.refresh()
    const next = this.#list.children[at] ?? this.#list.lastElementChild
    const to = next?.querySelector<HTMLElement>('button:not([hidden])') ?? host.layout?.control
    to?.focus()
    voice.say(() => [
      {
        theirs: detail ? `${choice.label}, ${detail}` : choice.label,
        lang: languageOf(choice.input),
      },
      `, removed. ${choices.chosen().length} chosen.`,
    ])
  }
}

/** Makes the drawing of one element. */
export const makeDrawing = (desk: Needs): Drawing => new DrawingOfPick(desk)
