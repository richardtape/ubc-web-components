// Makes the parts of ubc-plot once, and puts them in each other. The drawings only change them.
import { setWords } from '../language.ts'
import type { Reader } from './reader.ts'

/** Makes one element with a class. */
export const makePart = (name: string, tag = 'p') => Object.assign(document.createElement(tag), { className: name })

/** The part that opens to show the table: the one of the page in `slot`, or the one that numbers.ts fills in `made`. */
function makeNumbers() {
  const details = document.createElement('details')
  const numbers = makePart('numbers', 'div')
  const made = document.createElement('table')
  const slot = document.createElement('slot')
  details.part.add('numbers')
  const summary = document.createElement('summary')
  setWords(summary, ['The numbers'])
  numbers.tabIndex = 0
  numbers.role = 'region'
  numbers.ariaLabel = 'The numbers'
  numbers.append(made, slot)
  details.append(summary, numbers)
  return { details, numbers, made, slot }
}

/** The box with the picture, or with the panels. */
function makePicture() {
  const picture = makePart('picture', 'div')
  const none = makePart('none')
  const panels = makePart('small', 'div')
  /** It is as large as one letter, because a stage changes the size of the words and not of the box. */
  const probe = makePart('probe', 'div')
  const tip = makePart('tip', 'div')
  setWords(none, ['No data yet'])
  for (const part of [picture, tip]) part.part.add(part.className)
  tip.hidden = true
  picture.append(probe, none, panels, tip)
  return { picture, none, panels, probe, tip }
}

/** Makes the elements in the shadow root of one ubc-plot. `reader` gives its own two. */
export function makeParts(reader: Reader) {
  const all = makePart('all', 'div')
  const caption = makePart('caption')
  const key = makePart('key', 'ul')
  const y = makePart('y')
  const x = makePart('x')
  const note = makePart('note')
  const picture = makePicture()
  const numbers = makeNumbers()
  for (const part of [caption, key]) part.part.add(part.className)
  key.setAttribute('role', 'list') // Safari takes the role away from a list with no markers
  setWords(note, ['Each circle is one value. The line is the middle.'])
  all.append(caption, reader.read, key, y, picture.picture, x, note, reader.slide, numbers.details)
  return { all, caption, key, y, x, note, ...picture, ...numbers }
}

/** The elements in the shadow root of one ubc-plot. */
export type Parts = ReturnType<typeof makeParts>
