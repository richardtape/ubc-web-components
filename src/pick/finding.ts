// The search as a person sees it: the field, what it hides and marks, and the words when nothing is there.
import type { Choice } from '../elements/pick.ts'
import { setWords, type Words } from '../language.ts'
import type { Desk, Finding, State } from './desk.ts'
import { make } from './make.ts'
import { mark } from './mark.ts'
import { lineOf } from './read.ts'

type Needs = Pick<Desk, 'host' | 'choices' | 'asking' | 'voice'>

/** Why the list is empty. `words` is what nothing was found for. */
function reasonOf(state: State, words: string): Words {
  if (state === 'slow') return ['Searching…']
  if (state) return ['The search did not work. What you chose is still here.']
  return ['Nothing here has “', { theirs: words }, `”. Try ${/\s/.test(words) ? 'one' : 'another'} word.`]
}

/** The lines of these choices, and each group around one of them. */
function seenOf(found: readonly Choice[]): Set<Element> {
  const seen = new Set<Element>(found.map(({ input }) => lineOf(input)))
  for (const line of seen)
    for (
      let group: Element | null | undefined = line.closest('fieldset');
      group && !seen.has(group);
      group = group.parentElement?.closest('fieldset')
    )
      seen.add(group)
  return seen
}

class FindingOfPick implements Finding {
  #pick: HTMLElement
  #desk: Needs
  #input = make('input', '')
  #label = make('label', '')
  #search = make('div', 'search', this.#label, this.#input)
  #nobody = make('p', '')
  #nothing = make('div', 'nothing', this.#nobody)
  /** Clears the search, or tries again. */
  #help = make('button', '')
  #marks: AbstractRange[] = []

  constructor(pick: HTMLElement, desk: Needs) {
    this.#pick = pick
    this.#desk = desk
    Object.assign(this.#input, {
      type: 'search',
      id: 'find',
      autocomplete: 'off',
    })
    this.#label.htmlFor = 'find'
    this.#input.setAttribute('aria-describedby', 'about')
    this.#input.addEventListener('input', (event) => this.#onInput(event))
    this.#help.type = 'button'
    this.#help.addEventListener('click', () => this.#onHelp())
    this.#nothing.append(this.#help)
  }

  get part(): HTMLElement {
    return this.#search
  }

  get input(): HTMLInputElement {
    return this.#input
  }

  get nothing(): HTMLElement {
    return this.#nothing
  }

  get typed(): string {
    return this.#input.value.trim()
  }

  #onInput(event: Event): void {
    const { asking, voice } = this.#desk
    event.stopPropagation() // a search is no answer, so the app does not hear it
    asking.askSoon()
    voice.forgetLater()
    if (this.typed && !asking.isLong)
      voice.sayLater(() => {
        const { length } = asking.found()
        return [length ? `${length} found` : 'Nothing found']
      })
  }

  #onHelp(): void {
    const { asking, voice } = this.#desk
    this.#input.focus() // the button goes
    if (asking.state) return asking.ask()
    voice.stop() // "Nothing found" is old now
    this.#input.value = ''
    asking.look()
  }

  show(): void {
    const { host, choices, asking } = this.#desk
    choices.once(() => {
      const { typed } = this,
        found = asking.found()
      const seen = seenOf(found)
      this.#hide(typed, seen)
      this.#marks = mark(
        typed,
        [...seen].flatMap((part) => (part.matches('fieldset') ? part.querySelector(':scope > legend') : part) ?? []),
        this.#marks,
      )
      this.#write(typed, found.length)
      host.layout?.searched?.(found, typed)
    })
  }

  /** Hides all lines and groups that are not in `seen`. A box that goes gives its focus to the search. */
  #hide(typed: string, seen: ReadonlySet<Element>): void {
    const { host, choices } = this.#desk
    const { boxes } = choices
    const focused = boxes.find((input) => input === host.focused)
    if (typed && focused && !seen.has(lineOf(focused))) this.#input.focus()
    for (const part of [...boxes.map(lineOf), ...this.#pick.querySelectorAll('fieldset')])
      part.classList.toggle('ubc-pick-out', !!typed && !seen.has(part))
  }

  /** Writes the words of the label, and why the list is empty. */
  #write(typed: string, count: number): void {
    const { choices, asking } = this.#desk
    const { isLong } = asking,
      state = typed ? asking.state : '',
      { length } = choices.boxes
    setWords(this.#label, [isLong || !length ? 'Search ' : `Search ${length} `, choices.unit])
    this.#nothing.hidden = !state && (!typed || count > 0 || asking.isUnsure)
    setWords(this.#nobody, reasonOf(state, isLong ? (asking.answered ?? typed) : typed))
    setWords(this.#help, [state ? 'Try again' : 'Clear the search'])
    this.#help.hidden = state === 'slow'
  }

  unmark(): void {
    this.#marks = mark('', [], this.#marks)
  }
}

/** Makes the search part of one element. */
export const makeFinding = (pick: HTMLElement, desk: Needs): Finding => new FindingOfPick(pick, desk)
