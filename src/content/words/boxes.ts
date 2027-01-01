// The names of the things in a diagram: equal ones told apart, and boxes with their numbers.

import type { Box } from '../words.ts'
import { toHtml, toPlain } from './label.ts'
import { bold, mark, marksOf } from './list.ts'

/** `means` is what the shape says beside the words: "a store". The list says it once, at the box itself. */
export type Named = Box & { words: string; means?: string | undefined }
const ordinals = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']
/** "Sam (the first of 2)", when two things have the same words. The drawing tells them apart by their place.
 * An author can write such a name too, so it goes on until all are different. It ends, because each round makes the equal ones longer. */
function distinct(all: string[]): string[] {
  const totals = new Map<string, number>()
  for (const each of all) totals.set(each, (totals.get(each) ?? 0) + 1)
  if (totals.size === all.length) return all
  const met = new Map<string, number>()
  return distinct(
    all.map((each) => {
      const total = totals.get(each)!
      const at = met.get(each) ?? 0
      met.set(each, at + 1)
      return total === 1 ? each : `${each} (${ordinals[at] ? `the ${ordinals[at]}` : `number ${at + 1}`} of ${total})`
    }),
  )
}
/** The names as HTML. Only what the author wrote is in the `<bdi>`, and "(the first of 2)" is ours. `sign` is what the drawing shows in place of the words. */
function namesIn(all: { words: string; sign?: string | undefined }[]): string[] {
  const names = distinct(
    all.map(({ words, sign }) => words + (sign ? ` (${sign[0]!.toLowerCase()}${sign.slice(1)})` : '')),
  )
  return all.map(({ words }, i) => toHtml(words) + names[i]!.slice(words.length))
}
/** Groups in the order of their headings. Mermaid can list a group before the one around it. */
export function byHeading<T extends { id: string }>(all: T[], parents: Map<string, string>): T[] {
  const under = (parent: string | undefined): T[] =>
    all.filter(({ id }) => parents.get(id) === parent).flatMap((each) => [each, ...under(each.id)])
  return under(undefined)
}
/** The words of groups or participants by their id. */
export const namesOf = (all: { id: string; words: string }[]) => {
  const names = namesIn(all.map(({ words }) => ({ words })))
  return new Map(all.map(({ id }, i) => [id, names[i]!]))
}
/** The list says `sign`, and the plain name does not. */
export const number = (
  all: {
    id: string
    words: string
    classes: readonly string[]
    sign?: string | undefined
    means?: string | undefined
  }[],
): Named[] => {
  const names = namesIn(all)
  return all.map(({ id, words, classes, means }, i) => ({
    id,
    means,
    name: toPlain(words),
    number: i + 1,
    marks: marksOf(classes),
    words: names[i]!,
  }))
}
/** How the line of a box begins: its name, what its shape means, and its marks. */
export const start = (box: Named, current: string) =>
  bold(box.words) +
  (box.means ? ` (${box.means})` : '') +
  (box.id === current ? mark('you are here') : '') +
  box.marks.map(mark).join('')
