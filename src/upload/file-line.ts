// The line of one file in ubc-upload: its name, its state, its two buttons and its bar. draw.ts puts the lines in their lists.
import { setText } from '../base.ts'
import { setWords } from '../language.ts'
import { endOf, isReplaced, isWrong, type Row } from './rows.ts'
import type { Sentences } from './words.ts'

/** A button that says more to a screen reader: which file. */
type Named = { button: HTMLButtonElement; words: HTMLElement; file: HTMLElement }
/** The line of one file, with the parts that change. */
export type Line = HTMLLIElement & {
  parts: {
    name: HTMLElement
    state: HTMLElement
    why: HTMLElement
    note: HTMLElement
    size: HTMLElement
    again: Named
    remove: Named
    bar: HTMLProgressElement
    end: HTMLElement
    fill: HTMLElement
  }
}

let lastNumber = 0
/** A number for an id that no other part of an upload has. */
export const nextNumber = (): number => ++lastNumber

/** Makes a part, with its class and its name for `::part()`. */
export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  part = '',
): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag)
  if (className) made.className = className
  if (part) made.setAttribute('part', part)
  return made
}

/** One press is one press. A key that is held down would press the next button too, because the focus moves on after *Remove*. */
export const makeButton = (className: string, press: (event: Event) => void, part = ''): HTMLButtonElement => {
  const button = make('button', className, part)
  button.type = 'button'
  button.addEventListener('click', press)
  button.addEventListener('keydown', (event) => {
    if (event.repeat && /^(Enter| )$/.test(event.key)) event.preventDefault()
  })
  return button
}

function makeNamed(className: string, press: (event: Event) => void): Named {
  const button = makeButton(className, press)
  const [words, file] = [make('span'), make('span', 'voice')]
  button.append(words, ' ', file)
  return { button, words, file }
}

/** The focus stays on a button that can do nothing now. With `disabled` it would be nowhere. */
function allow(button: HTMLButtonElement, isOn: boolean): void {
  if (isOn) button.removeAttribute('aria-disabled')
  else button.setAttribute('aria-disabled', 'true')
}

/** Makes the line of one file, and puts it in `list`. `press` has what *Try again* and *Remove* do. */
export function makeLine(list: HTMLUListElement, press: { again(): void; remove(): void }): Line {
  const act = (what: () => void) => (event: Event) => {
    ;(event.currentTarget as HTMLElement).focus() // Safari does not do that for a press, and the focus must know where it was
    what()
  }
  const again = makeNamed('text again', act(press.again))
  const remove = makeNamed('text remove', act(press.remove))
  const line = make('li', '', 'file') as Line
  line.tabIndex = -1 // for the focus, when its button is gone
  const [paper, name, state, size, acts, bar] = [
    make('div', 'paper'),
    make('span', 'name'),
    make('span', 'state'),
    make('span', 'size'),
    make('span', 'acts'),
    make('progress', '', 'bar'),
  ]
  const [fill, end] = [make('i'), make('b')]
  paper.ariaHidden = 'true'
  paper.append(fill, end)
  bar.max = 100
  const [words, why, note, file] = [make('b'), make('span'), make('span', 'note'), make('bdi')]
  state.id = `state-${nextNumber()}`
  state.append(words, ' ', why, ' ', note)
  name.append(file)
  acts.append(again.button, remove.button)
  line.append(paper, name, ' ', state, ' ', size, ' ', acts, bar)
  line.parts = { name: file, state: words, why, note, size, again, remove, bar, end, fill }
  list.append(line) // words look at the page for their language
  return line
}

/** Shows one file in its line. `rows` are all files of the upload, and `counted` those that the form sends. */
export function drawLine(
  line: Line,
  row: Row,
  { sentences, rows, counted }: { sentences: Sentences; rows: readonly Row[]; counted: readonly Row[] },
): void {
  const { name, state, why, note, size, again, remove, bar, end, fill } = line.parts
  const isBad = isWrong(row.state)
  line.dataset.state = row.state
  line.className = isBad ? 'bad' : ''
  setText(name, row.name)
  setWords(state, sentences.state(row))
  setWords(why, sentences.why(row))
  setWords(note, row.note ? [sentences.word(row.note)] : [])
  setText(size, isBad ? '' : row.size)
  // During a new try the button stays, so that a second press does not reach Remove.
  again.button.hidden =
    isReplaced(row, rows) || !(row.state === 'failed' || (row.retried && row.state !== 'stored' && !isBad))
  allow(again.button, row.state === 'failed' && !row.leaving && counted.includes(row))
  remove.button.hidden = !row.canRemove
  allow(remove.button, !row.leaving)
  for (const [{ button, words, file }, what] of [
    [again, 'again'],
    [remove, 'remove'],
  ] as const) {
    setWords(words, [sentences.word(what)])
    setText(file, row.name)
    if (isBad || row.note) button.setAttribute('aria-describedby', state.parentElement!.id)
    else button.removeAttribute('aria-describedby')
  }
  bar.hidden = row.state !== 'sending'
  bar.value = row.percent
  bar.ariaLabel = row.name
  setText(end, endOf(row.name))
  fill.style.blockSize = `${bar.hidden ? 0 : row.percent}%`
}
