// The order of the look "lines". The list itself moves. A list always shows some order, so a line has no number until a person moved one or ticked the box.
import { describe, makeNote } from '../answer.ts'
import { setWords } from '../language.ts'
import { glide, make, makeList } from './draw.ts'
import { Drag } from './lines-drag.ts'
import { makeInput, makeTie, nameOf, type Tie } from './lines-parts.ts'
import { hearPresses } from './lines-press.ts'
import { isLocked, type Look, type Part, type Question } from './model.ts'

/** A line: its number, its words, and the buttons that move it. */
const makeRow = (part: Part): HTMLElement =>
  make(
    'li',
    '',
    make('b', 'ubc-place'),
    make('span', 'ubc-words', ...part.words()),
    make(
      'span',
      'ubc-moves',
      ...['up', 'down'].map((how) => {
        const words = make('span', ''),
          button = make('button', '', words)
        button.type = 'button'
        button.value = how
        button.dataset.field = part.key
        setWords(words, ['Move ', nameOf(part), ` ${how}`])
        return button
      }),
    ),
  )

/** The lines of one question, in the order that is in sight. Only this class changes that order. */
export class Lines {
  readonly list: HTMLElement
  #question: Question
  #tie: Tie
  /** The lines as they are in sight. */
  #now: Part[]
  #rows: Map<Part, HTMLElement>
  /** The tick: this order is the answer. */
  #box: HTMLInputElement
  #help = makeNote('small')
  /** The page follows a line that a key moved. Under a pointer it must stay. */
  #isKey = false
  #drag: Drag

  constructor(question: Question, face: HTMLElement) {
    const { parts, source } = question
    this.#question = question
    this.#tie = makeTie(question)
    this.#now = [...parts]
    this.#rows = new Map(parts.map((part) => [part, makeRow(part)]))
    this.list = makeList('ol', 'ubc-rows', ...this.#rows.values())
    this.#box = makeInput('checkbox', parts[0]!)
    const label = make('label', '', this.#box, make('span', '', 'This order is my answer')),
      mine = make('div', 'ubc-mine', label, this.#help)
    mine.lang = 'en'
    describe(this.#box, this.#help, true)
    question.hide(source)
    face.append(this.list, mine)
    this.#box.addEventListener('change', () => this.write(this.#box.checked))
    hearPresses(this)
    this.list.addEventListener('keydown', (event) => this.#onKey(event))
    this.#drag = new Drag(this)
  }

  get now(): readonly Part[] {
    return this.#now
  }

  /** Puts all lines back as they were. */
  putBack(before: readonly Part[]): void {
    this.#now = [...before]
  }

  partOf(row: Element): Part {
    return this.#now[[...this.list.children].indexOf(row)]!
  }

  /** Reads the order from the fields. A line with no place stays where it is, below the others. */
  read(): void {
    const placed = this.#question.placed()
    this.#arrange([...placed, ...this.#now.filter((part) => !placed.includes(part))].filter((part) => !isLocked(part)))
    this.show()
  }

  /** The lines that a person can move, in their order. */
  get #free(): Part[] {
    return this.#now.filter((part) => !isLocked(part))
  }

  /** Puts these lines in their order, around the ones that the page disabled. Each of those stays at the place that its field says. */
  #arrange(free: readonly Part[]): void {
    const placeOf = (part: Part) => (Number(part.field.value) || this.#now.indexOf(part) + 1) - 1
    const all = [...free]
    for (const part of this.#now.filter(isLocked).sort((a, b) => placeOf(a) - placeOf(b)))
      all.splice(placeOf(part), 0, part)
    this.#now = all
  }

  /** Shows the lines in their order, with their numbers. */
  show(): void {
    const now = this.#now,
      all = now.map((part) => this.#rows.get(part)!),
      box = this.#box
    if (all.some((row, i) => row !== this.list.children[i])) this.#place(all)
    box.checked = now.every((part, i) => isLocked(part) || part.field.value === `${i + 1}`)
    this.#help.textContent = box.checked
      ? 'You can still move a line.'
      : 'No answer yet. Move a line, or tick this if the order is right.'
    const free = this.#free
    now.forEach((part, i) => {
      all[i]!.firstChild!.textContent = this.#drag.row ? `${i + 1}` : part.field.value
      const [up, down] = all[i]!.querySelectorAll('button')
      up!.ariaDisabled = `${isLocked(part) || part === free[0]}`
      down!.ariaDisabled = `${isLocked(part) || part === free.at(-1)}`
    })
    this.#tie(box, [box], true)
  }

  /** Puts the rows in this order, and lets each one come from its old place. */
  #place(all: HTMLElement[]): void {
    const tops = all.map((row) => row.offsetTop),
      dragged = this.#drag.row
    // Only the others move in the page. So the line that a person moves keeps the focus and the pointer.
    const held = dragged ?? all.find((row) => row.matches(':focus-within')) ?? all[0]!,
      at = all.indexOf(held)
    held.before(...all.slice(0, at))
    held.after(...all.slice(at + 1))
    // Before it glides, because a line that glides is at its old place. The line can be longer than the window, so the button comes last.
    if (this.#isKey) for (const each of [held, held.querySelector(':focus')]) each?.scrollIntoView({ block: 'nearest' })
    all.forEach((row, i) => {
      const by = tops[i]! - row.offsetTop
      if (by && row !== dragged) glide(row, 0, by, 160)
    })
  }

  /** Changes the order, but not what is in sight. `to` is how many of the other lines are above it. */
  move(part: Part, to: number): void {
    const above = this.#now.filter((each) => each !== part).slice(0, to)
    this.#moveFree(part, above.filter((each) => !isLocked(each)).length)
  }

  /** Moves a line among those that a person can move. */
  #moveFree(part: Part, to: number): void {
    const free = this.#free.filter((each) => each !== part)
    free.splice(to, 0, part)
    this.#arrange(free)
  }

  /** The order in sight is the answer, or there is none. */
  write(isAnswer = true): void {
    const places = this.#now.map((part, i): [Part, string] => [part, isAnswer ? `${i + 1}` : ''])
    this.#question.set(new Map(places.filter(([part]) => !isLocked(part))))
  }

  /** Says the new place of a line. */
  tell(part: Part): void {
    this.#question.say(() => [nameOf(part), `, now ${this.#now.indexOf(part) + 1} of ${this.#now.length}`])
  }

  /** Moves a line by a press or a key. `by` is how many places down. */
  step(row: Element, by: number, isKey: boolean): void {
    const part = this.partOf(row),
      free = this.#free,
      from = free.indexOf(part),
      to = Math.max(0, Math.min(free.length - 1, from + by))
    if (isLocked(part)) return this.#question.say(() => [nameOf(part), ' stays at its place'])
    if (to === from) {
      const isAtEnd = part === (by < 0 ? this.#now[0] : this.#now.at(-1))
      const words = isAtEnd
        ? ` is ${by < 0 ? 'first' : 'last'} already`
        : ` cannot go further ${by < 0 ? 'up' : 'down'}`
      return this.#question.say(() => [nameOf(part), words])
    }
    this.#moveFree(part, to)
    this.#isKey = isKey
    this.write()
    this.#isKey = false
    this.tell(part)
  }

  #onKey(event: KeyboardEvent): void {
    const by = { ArrowUp: -1, ArrowDown: 1, Home: -Infinity, End: Infinity }[event.key],
      row = (event.target as Element).closest('li')
    if (!by || !row || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    this.step(row, by, true)
  }

  // Before an answer, the tick or a move is what is missing. After it, the person is at a line.
  // A list of one line has no arrow to press.
  focus(part: Part): void {
    const arrow = () => this.#rows.get(part)!.querySelector<HTMLElement>('button[aria-disabled="false"]')
    ;((this.#box.checked && arrow()) || this.#box).focus()
  }
}

/** The lines of a question that orders. A person drags a line, or moves it with the keys. */
export const order: Look = (question, face) => {
  const lines = new Lines(question, face)
  return {
    draw: () => lines.read(),
    focus: (part) => lines.focus(part),
  }
}
