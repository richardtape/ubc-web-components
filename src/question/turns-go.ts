// The way through the turns of one question: which part is open, and how the focus and the page go to the next one.
import { languageOf, type Words } from '../language.ts'
import { drawClosed } from './closed.ts'
import { glide, make, show } from './draw.ts'
import { isLocked, type Part, type Question } from './model.ts'
import type { Place } from './turns-place.ts'

const turnControls = '.ubc-picks > :enabled, .ubc-write > input'

/** The key of the row of a part. */
export const lineKey = (part: Part): string => `l${part.key}`

/** Brings the focus to a part, and the part into the window. */
export const reveal = (part: HTMLElement | null | undefined): void => {
  part?.focus({ preventScroll: true })
  show(part)
}

/** Where each part with a key is in the window. */
type Places = Map<string | undefined, DOMRect>
const placesIn = (face: HTMLElement): Places =>
  new Map(
    [...face.querySelectorAll<HTMLElement>('[data-key]')].map((each) => [
      each.dataset.key,
      each.getBoundingClientRect(),
    ]),
  )

/** Lets a part come from its old place to where it is now. */
function slide(part: Element | null | undefined, from: DOMRect | undefined): void {
  if (!part || !from) return
  const to = part.getBoundingClientRect(),
    x = from.left - to.left,
    y = from.top - to.top
  if (Math.abs(x) + Math.abs(y) > 2) glide(part, x, y, 180)
}

/** Draws what a face shows now, one part after another. */
export type Drawing = (turns: Turns) => HTMLElement[]

/** The turns of one question. Each look has its own. */
export class Turns {
  readonly question: Question
  readonly face: HTMLElement
  /** Says how we read a number. It stays, so a screen reader hears each change. */
  readonly reading = make('p', 'ubc-read')
  /** The field to type in, of `turns-blank.ts`. It stays while a person types. */
  writing: { i: number; turn: HTMLElement; input: HTMLInputElement } | undefined
  /** The part that a person opened. -1 is the next one with no answer. */
  #at = -1
  /** Its answer when it was opened. Escape brings it back. */
  #old = ''
  /** A person did something, so the focus goes to a place of its own. */
  #isMoving = false
  #here: Place
  #drawing: Drawing

  constructor(question: Question, face: HTMLElement, here: Place, drawing: Drawing) {
    this.question = question
    this.face = face
    this.#here = here
    this.#drawing = drawing
    this.reading.role = 'status'
    const { parts, kind } = question,
      { was } = here
    if (!was) return
    // An app that saves can send a value that is a step behind. The turn of a person who is in it stays also then.
    const i = parts.findIndex((part) => part.key === was.opened)
    if (
      i >= 0 &&
      !isLocked(parts[i]!) &&
      (was.isIn || this.valueOf(i) === was.value) &&
      (kind !== 'order' || this.valueOf(i))
    ) {
      this.#at = i
      this.#old = was.old
    }
  }

  /** The part that a person opened, or -1. */
  get at(): number {
    return this.#at
  }

  /** We move the focus now, and not the person. */
  get isMoving(): boolean {
    return this.#isMoving
  }

  /** There is an old answer that Escape can bring back. */
  get canGoBack(): boolean {
    return !!this.#old
  }

  #find(selector: string): HTMLElement | null {
    return this.face.querySelector<HTMLElement>(selector)
  }

  #byKey(key: string): HTMLElement | null {
    return this.#find(`:is(button, input)[data-key="${CSS.escape(key)}"]`)
  }

  /** The control of the open turn: the chosen answer, or the first one. */
  control(): HTMLElement | null {
    return this.#find('.ubc-picks > [aria-pressed="true"]') ?? this.#find(turnControls)
  }

  /** Words of the page, for our sentences. */
  theirs(words: string): { theirs: string; lang: string } {
    return { theirs: words, lang: languageOf(this.question.source) }
  }

  #nextOpen(from = 0): number {
    const { question } = this
    const left = question.left().map((part) => question.parts.indexOf(part))
    return left.find((i) => i >= from) ?? left[0] ?? -1
  }

  valueOf(i: number): string {
    return this.question.parts[i]?.field.value.trim() ?? ''
  }

  /** The part whose turn it is. */
  now(): number {
    return this.#at < 0 && this.question.kind !== 'order' ? this.#nextOpen() : this.#at
  }

  /** Each part has its answer, and none is open. */
  isOver(): boolean {
    return this.question.kind === 'order' ? !this.valueOf(this.#at) && !this.question.left().length : this.now() < 0
  }

  /** Writes answers, but not in a part that the page disabled. */
  set(values: Map<Part, string>): void {
    this.question.set(new Map([...values].filter(([part]) => !isLocked(part))))
  }

  /** The turn stays at this part, also when its answer changes. */
  stay(i: number): void {
    this.#at = i
  }

  /** Draws the turn that is next, moves the focus, and lets each part move to its new place. `i` is the part that a person changed. */
  go(next: () => number, i = -1, values = new Map<Part, string>(), stays = false): void {
    const { face, question } = this,
      { parts } = question
    const before = placesIn(face)
    this.#isMoving = true
    this.set(values)
    this.#at = next()
    this.#old = this.valueOf(this.#at) && parts[this.#at]!.field.value
    this.draw()
    this.#isMoving = false
    question.refit()
    const row = parts[i] ? this.#byKey(lineKey(parts[i])) : null
    const to = (stays || this.isOver() ? row : null) ?? this.control() ?? row ?? this.#find('button')
    // The last one wins, so the control is always in sight.
    for (const each of [to?.closest('.ubc-turn'), this.#find('[aria-current]')]) show(each)
    reveal(to)
    this.#slideAll(before, row, values.get(parts[i]!))
  }

  /** Each row and each open line comes from its old place, and the new answer in `row` comes from its choice. */
  #slideAll(before: Places, row: HTMLElement | null, value: string | undefined): void {
    for (const each of this.face.querySelectorAll<HTMLElement>('[data-key^="l"]'))
      slide(each, before.get(each.dataset.key))
    if (this.question.kind !== 'order' && value) slide(row?.querySelector('.ubc-given'), before.get(`c${value}`))
  }

  open(i: number): void {
    this.go(() => i)
  }

  /** Brings the old answer of the open part back, and closes its turn. */
  goBack(): void {
    this.go(() => -1, this.#at, new Map([[this.question.parts[this.#at]!, this.#old]]), true)
  }

  /** Ends the turn of part `i`, and goes to the next one with no answer. */
  finish(i: number, values?: Map<Part, string>, more: Words = []): void {
    this.go(() => (values && !this.valueOf(i) ? i : this.#nextOpen(i + 1)), i, values) // who takes an answer away stays there
    const { name, field, choices } = this.question.parts[i]!,
      value = field.value.trim()
    this.question.say(() => [
      this.theirs(name),
      ': ',
      value ? this.theirs(choices.find((each) => each.value === value)?.name ?? value) : 'no answer',
      '.',
      ...more,
    ])
  }

  /** Puts in only what is new, so a field that a person types in stays, and keeps the focus. */
  draw(): void {
    const { question, face } = this
    if (question.isClosed) return drawClosed(question, face)
    Object.assign(this.#here, {
      opened: question.parts[this.#at]?.key,
      value: this.valueOf(this.#at),
      old: this.#old,
    })
    const { activeElement } = face.getRootNode() as Document,
      key = face.contains(activeElement) && (activeElement as HTMLElement).dataset.key
    const inside = this.#drawing(this)
    inside.forEach((part, i) => {
      const old = face.children[i]
      if (old === part) return
      if (old) old.replaceWith(part)
      else face.append(part)
    })
    while (face.children.length > inside.length) face.lastChild!.remove()
    if (!key || this.#isMoving || activeElement!.isConnected) return
    this.#isMoving = true // a script changed the answer, so the page stays where the person reads
    ;(this.#byKey(key) ?? this.control() ?? this.#find('button'))?.focus({ preventScroll: true })
    this.#isMoving = false
  }

  /** Goes to the control of a part. A part that the page disabled takes no answer, so the focus goes on to one that does. */
  focus(part: Part): void {
    if (!isLocked(part)) return this.#focusOn(part)
    const { kind, parts } = this.question
    // The fields of a number stay in the page, and those of the other kinds are hidden.
    const field = kind === 'number' ? parts.find((each) => !isLocked(each))?.field : undefined
    reveal(this.control() ?? field ?? this.#find('button'))
  }

  /** The part needs an answer, or it had the focus in the look before this one. */
  #focusOn(part: Part): void {
    const { question } = this,
      isOrder = question.kind === 'order',
      { was } = this.#here
    const kept = was?.control && this.#byKey(was.control)
    if (kept) return reveal(kept)
    if (question.kind === 'number') return reveal(part.choices.length ? this.control() : part.field)
    const { value } = part.field
    // An answered part opens only for an error, or when a person typed in it before this script came. Else the focus goes to it, and a press opens it.
    const row = value && !question.isAsked && (was || part.choices.length) ? this.#byKey(lineKey(part)) : null
    if (isOrder && !value ? !this.valueOf(this.#at) : question.parts[this.now()] === part)
      reveal(this.control()) // its turn is open, and Escape still has the old answer
    else if (row) reveal(row)
    else this.go(() => (isOrder && !part.field.value ? -1 : question.parts.indexOf(part)))
  }
}
