// The words of the axes of ubc-plot, and the name of its picture. It has no page and no state.
import type { Theirs, Words } from '../language.ts'
import type { Kind, Series } from './data.ts'
import { nameOf } from './draw.ts'

/** The words of the two axes: from the app, or from a heading that says it. `own` gives the words of the app. */
export function labelsOf(
  kind: Kind,
  series: Series[],
  heads: Series[],
  own: (name: string) => Theirs | undefined,
): (Theirs | undefined)[] {
  const [only] = series.length === 1 ? series : []
  const isRaw = kind === 'box' || (kind === 'histogram' && !series[0]?.bins)
  const isGrouped = kind === 'scatter' && heads.length === 3 && heads[1]!.name !== series[0]?.name
  let x = heads[0]
  if (isRaw) x = kind === 'histogram' ? only : undefined
  let y = isRaw ? undefined : only
  if (isGrouped) y = heads[1]
  const words = (name: string, head: Series | undefined) => own(name) ?? (head?.name ? nameOf(head) : undefined)
  return [words('x-label', x), words('y-label', y)]
}

/** The words of an axis, and then the unit when the axis has the values. */
export const withUnit = (words: Theirs | undefined, unit: string | undefined): Words => [
  ...(words ? [words] : []),
  ...(unit ? [words ? ', ' : '', { theirs: unit }] : []),
]

/** What a screen reader says for the picture: the caption, or the words of the axes, or the names of the series. */
export function nameOfPicture(caption: string | null, axes: (string | null)[], series: Series[]): string {
  const list = (words: (string | null)[]) => words.filter(Boolean).join(', ')
  return caption || list(axes) || list(series.map(({ name }) => name)) || 'Plot'
}

/** What the places of the reader are, such as "Month". */
export function placeOf(kind: Kind, series: Series[], heads: Series[], x: Theirs | undefined): Theirs | string {
  if (kind !== 'box') return x || 'Place'
  // The x axis of a box has its values, so the heading of its groups is another one.
  return (series[0]?.five && heads[0]?.name && nameOf(heads[0])) || 'Group'
}
