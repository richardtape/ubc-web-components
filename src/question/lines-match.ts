// The match of the look "lines". Each line has its list. The list of a browser shows only plain words, so partners with a formula or a picture are open choices.
import { plain, setWords, type Words } from '../language.ts'
import { make, makeList } from './draw.ts'
import { makeInput, makeTie, nameOf } from './lines-parts.ts'
import { isLocked, type Field, type Look, type Part, type Question } from './model.ts'

/** How many groups of open choices this page has. One for the page, because two groups with one name would be one group for the browser. */
let groups = 0
/** What a list of the browser cannot show. A part that only gives a language is still plain words. */
const drawn = 'math, svg, img, picture, canvas, sub, sup, ubc-formula'
const isDrawn = (node: Node) => node instanceof Element && (node.matches(drawn) || !!node.querySelector(drawn))
/** The words of an option, without what this look added. A copy of the page can have that already. */
const labelOf = (option: HTMLOptionElement) => option.getAttribute('label')?.replace(/ \(now with .*\)$/s, '')

/** The choices that stand open in place of a list. */
type Open = { group: HTMLElement; inputs: HTMLInputElement[] }

/** Puts open choices after the field of a line, and hides the field. */
function openChoices(question: Question, part: Part): Open {
  const { field, name, choices } = part,
    group = question.own(make('div', 'ubc-choices'))
  group.role = 'radiogroup'
  group.ariaLabel = name
  groups++
  const inputs = choices.map((choice) => {
    const input = makeInput('radio', part)
    input.name = `ubc-choices-${groups}`
    input.value = choice.value
    input.ariaLabel = choice.name
    input.addEventListener('change', () => question.set(new Map([[part, choice.value]])))
    group.append(make('label', '', input, ...choice.words()))
    return input
  })
  question.hide(field)
  field.after(group)
  // Our words can name this line, so a person must see its name.
  const line = field.closest('li')!,
    own = line.dataset.name
  if (own) line.querySelector('label')?.append(question.own(make('span', 'ubc-name', own)))
  return { group, inputs }
}

/** A copy of this question had radio buttons with the names of the original, so the browser took away the ticks there. The fields know the answers. */
function tickAgain(root: Document | ShadowRoot): void {
  for (const input of root.querySelectorAll<HTMLInputElement>('.ubc-choices input'))
    input.checked = input.value === (input.closest('.ubc-choices')!.previousElementSibling as Field | null)?.value
}

/** In a list, each partner that another line has says so. */
function nameUsers(parts: Part[], { field }: Part): void {
  for (const option of (field as HTMLSelectElement).options) {
    const other =
      option.value && option.value !== field.value && parts.find((each) => each.field.value === option.value)
    const own = labelOf(option)
    if (other) option.label = `${own ?? option.text} (now with ${other.name})`
    else if (own === undefined || own === option.text) option.removeAttribute('label')
    else option.label = own
  }
}

/** Which partner this line has together with other lines, in words. Only the first of those lines says it. */
function doubleOf(parts: Part[], part: Part): Words {
  const { field, choices } = part
  const same = parts.filter((each) => field.value && each.field.value === field.value)
  if (same.length < 2 || same[0] !== part) return []
  const words: Words[number][] = [
    '“',
    { ...nameOf(part), theirs: choices.find(({ value }) => value === field.value)?.name ?? field.value },
    '” is with ',
  ]
  let i = 0
  for (const { type, value } of new Intl.ListFormat('en').formatToParts(same.map(({ name }) => name)))
    words.push(type === 'element' ? nameOf(same[i++]!) : value)
  words.push('. ')
  return words
}

/** Makes the note that says which lines have the same partner. The function brings it up to date, and says what is new. */
function makeDoubles(question: Question, note: HTMLElement): () => void {
  const { parts } = question
  let said = ''
  return () => {
    const words: Words[number][] = []
    for (const part of parts) {
      nameUsers(parts, part)
      words.push(...doubleOf(parts, part))
    }
    if (words.length) words.push('Each answer fits one line.')
    setWords(note, words)
    // The error can be about an empty line. Then only the note says this.
    const isInError = question.isAsked && parts.some(({ field }) => field.value && !field.validity.valid)
    note.hidden = !words.length || isInError
    const now = plain(words)
    if (now && now !== said && !note.hidden) question.say(() => words)
    said = now
  }
}

/** The lines of a question that matches: each has its choices, or a field that opens them. */
export const match: Look = (question, face) => {
  const { parts, shared, host } = question,
    tie = makeTie(question)
  const open = new Map(
    parts
      .filter(({ choices }) => choices.some(({ words }) => words().some(isDrawn)))
      .map((part) => [part, openChoices(question, part)]),
  )
  // Lines that are all pictures leave more room for the choices.
  face.classList.toggle(
    'ubc-pictures',
    parts.every(({ field }) => field.closest('li')!.querySelector('label :is(svg, img)')),
  )
  tickAgain(host.getRootNode() as Document | ShadowRoot)
  if (!open.size && host.closest('ubc-stage'))
    face.append(makeList('ul', 'ubc-partners', ...parts[0]!.choices.map((choice) => make('li', '', ...choice.words()))))
  const note = make('p', 'ubc-note'),
    showDoubles = makeDoubles(question, note)
  if (!shared) face.append(note)

  return {
    draw() {
      for (const [part, { group, inputs }] of open) {
        const { field } = part
        for (const input of inputs) {
          input.checked = input.value === field.value
          input.disabled = isLocked(part)
        }
        tie(group, inputs, !field.validity.valid)
      }
      if (!shared) showDoubles()
    },
    focus(wanted) {
      // A line that the page disabled takes no answer, so the focus goes on to the next one that does.
      const after = [...parts.slice(parts.indexOf(wanted)), ...parts]
      const part = after.find((each) => !isLocked(each)) ?? wanted
      const inputs = open.get(part)?.inputs
      ;(inputs?.find(({ checked }) => checked) ?? inputs?.[0] ?? part.field).focus()
    },
  }
}
