// Makes the parts of a turn: its question, its choices, and the rows of what is answered.
import { describe, makeNote } from '../answer.ts'
import { setWords, type Words } from '../language.ts'
import { make } from './draw.ts'
import { isLocked, type Part, type Question } from './model.ts'
import { lineKey, type Turns } from './turns-go.ts'

/** Our own words, in English. */
export function say<T extends HTMLElement>(part: T, ...words: Words): T {
  setWords(part, words)
  return part
}

/** The second tap of a double tap can land on what moved below the finger: an answer to the next turn, or the button of the form. */
function takeOnce({ detail, clientX, clientY }: MouseEvent, first: HTMLElement): void {
  if (!detail) return // a keyboard or a script
  const stop = (event: MouseEvent) => {
    if (
      !event.detail ||
      first.contains(event.target as Node) ||
      Math.hypot(event.clientX - clientX, event.clientY - clientY) > 25
    )
      return
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  addEventListener('click', stop, true)
  setTimeout(() => removeEventListener('click', stop, true), 300)
}

/** The words of the page. A screen reader can say nothing for a formula or a picture in a button, so its name is there too. */
export function shown(name: string, nodes: Node[], className: string): HTMLElement {
  const drawing = make('span', '', ...nodes),
    isMath = drawing.querySelector('math')
  if (isMath) drawing.ariaHidden = 'true'
  else if (!drawing.querySelector('svg, img') || drawing.textContent.includes(name))
    return make('span', className, drawing)
  return make('span', className, make('span', 'ubc-hear', name), ' ', drawing)
}

/** `stands` is the part for which the button stands. */
export function button(
  className: string,
  key: string,
  stands: Part,
  press: () => void,
  ...inside: (Node | string)[]
): HTMLButtonElement {
  const part = make('button', className, ...inside)
  part.type = 'button'
  part.dataset.key = key
  part.dataset.field = stands.key
  part.onclick = (event) => {
    takeOnce(event, part)
    press()
  }
  return part
}

/** A part that is answered or waits. A press opens it, if the page did not disable it. */
export function rowOf(turns: Turns, className: string, part: Part, ...inside: (Node | string)[]): HTMLElement {
  if (!isLocked(part))
    return button(className, lineKey(part), part, () => turns.open(turns.question.parts.indexOf(part)), ...inside)
  const row = make('span', className, ...inside)
  row.dataset.key = lineKey(part)
  return row
}

/** The person can take this answer away again. */
export const canClear = (question: Question, part: Part): boolean =>
  !isLocked(part) &&
  !!part.field.value &&
  !(question.host as HTMLElement & { required?: boolean }).required &&
  !part.field.required

/** One choice. `isChosen` is undefined when no choice of this turn is chosen yet. */
export function pick(
  question: Question,
  key: string,
  stands: Part,
  words: HTMLElement,
  press: () => void,
  isChosen?: boolean,
  isShut = false,
  ...note: Words
): HTMLButtonElement {
  const part = button('ubc-pick', key, stands, press, words)
  part.disabled = isShut
  if (note.length) part.append(' ', say(make('small', ''), ...note))
  if (isChosen !== undefined) part.ariaPressed = `${isChosen}`
  if (question.error) describe(part, question.error, true)
  return part
}

/** The question of a turn, and its choices or its field. */
export function turnOf(
  ask: (Node | string)[],
  inside: HTMLElement,
  turn: HTMLElement = make('div', 'ubc-turn'),
  named = inside,
): HTMLElement {
  const words = makeNote('p', 'ubc-ask')
  words.append(...ask)
  named.setAttribute('aria-labelledby', words.id)
  turn.append(words, inside)
  return turn
}

/** The choices of one turn, in a group. */
export function picks(choices: HTMLElement[], className = ''): HTMLElement {
  const group = make('div', `ubc-picks ${className}`, ...choices)
  group.role = 'group'
  return group
}

/** Which turn of how many this is. */
export const count = ({ parts }: Question, place: number): HTMLElement =>
  say(make('small', ''), `${place} of ${parts.length}`)

/** The choice that takes an answer away. */
export const pickNone = (question: Question, part: Part, press: () => void): HTMLButtonElement =>
  pick(question, 'c', part, say(make('span', ''), 'No answer'), press, false)

/** The choices of one part, with what else a press does. An answer that is not required can go away again. */
export function picksOf(
  question: Question,
  part: Part,
  press: (value: string) => void,
  note: (value: string) => Words = () => [],
  isShut = (_value: string) => isLocked(part),
): HTMLButtonElement[] {
  const { value } = part.field
  const all = part.choices.map((choice) =>
    pick(
      question,
      `c${choice.value}`,
      part,
      shown(choice.name, choice.words(), ''),
      () => press(choice.value),
      value ? choice.value === value : undefined,
      isShut(choice.value),
      ...note(choice.value),
    ),
  )
  return canClear(question, part) ? [...all, pickNone(question, part, () => press(''))] : all
}
