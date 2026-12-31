// Brings what stands around the picture of ubc-plot up to date: its words, the reader, and the table of the numbers.
import { setText } from '../base.ts'
import { setLanguage, setWords } from '../language.ts'
import { wordsIn } from '../table.ts'
import type { Desk, View } from './desk.ts'
import { nameOfPicture, placeOf, withUnit } from './labels.ts'
import { fillTable } from './numbers.ts'
import type { Parts } from './parts.ts'

/** Writes the caption and the words of the axes. It gives the name of the picture. */
export function writeWords(parts: Parts, view: View, caption: HTMLElement | null | undefined): string {
  const { unit, x, y } = view.options
  setText(parts.caption, caption ? wordsIn(caption) : '')
  setLanguage(parts.caption, caption?.lang)
  const across = view.kind === 'box' // its values are on the x axis
  setWords(parts.x, withUnit(x, across ? unit : ''))
  setWords(parts.y, withUnit(y, across ? '' : unit))
  return nameOfPicture(parts.caption.textContent, [parts.y.textContent, parts.x.textContent], view.series)
}

/** The least height of the picture. Each group of a box plot has room for its name and its box. */
function leastHeight({ kind, layout, isStage, series }: View): string {
  if (kind !== 'box' || layout === 'panels') return ''
  return `${isStage ? series.length + 7 : series.length * 3.4 + 3}em`
}

/** Shows the parts that this view has, and hides the others. */
export function showParts({ parts, reader }: Pick<Desk, 'parts' | 'reader'>, view: View): void {
  const { layout, isStage, isEmpty, cannotRead } = view
  parts.note.hidden = !view.options.hasDots || isEmpty
  for (const part of [parts.caption, parts.x, parts.y]) part.hidden = !part.textContent || cannotRead
  parts.picture.hidden = cannotRead
  parts.picture.style.minBlockSize = leastHeight(view)
  parts.none.hidden = !isEmpty
  parts.details.hidden = isStage || cannotRead
  reader.read.hidden = reader.slide.hidden = layout !== 'reader' || cannotRead
  // Their room stays, so the first data does not move the page.
  for (const part of [reader.read, reader.slide, parts.details]) part.style.visibility = isEmpty ? 'hidden' : ''
}

/** Gives the reader the new data, when it shows. */
export function updateReader({ host, reader }: Pick<Desk, 'host' | 'reader'>, view: View): void {
  const { kind, layout, series, heads, options, isEmpty, p } = view
  if (layout !== 'reader' || isEmpty) return
  reader.update(
    p!,
    options,
    [placeOf(kind, series, heads, options.x)],
    `700 16px ${getComputedStyle(host.element).fontFamily}`,
  )
}

/** Fills the table of the numbers, and puts it in its place. */
export function showNumbers(parts: Parts, { series, isSet, cannotRead, p, options }: View): void {
  // A screen reader does not find the sums in the picture, so raw values get a table of them too.
  const hasMade = isSet || series.some(({ values }) => values)
  parts.made.hidden = !hasMade
  if (hasMade && p) fillTable(parts.made, p, options)
  parts.slot.hidden = isSet
  // A wrong table shows in the open, in the same box that scrolls.
  const home = cannotRead ? parts.details.parentElement! : parts.details
  if (parts.numbers.parentElement !== home) home.append(parts.numbers)
}
