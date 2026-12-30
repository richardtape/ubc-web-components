// The sums of ubc-plot. A course expects these rules, so the docs of the element say them.
import type { Series } from './data.ts'

/** `only` is the number of a bin that holds one whole number. */
export type Bin = { from: number; to: number; count: number; only?: number }
export type Five = [lowest: number, q1: number, median: number, q3: number, highest: number]

/** The number without the error of floating point: 0.3, and not 0.30000000000000004. */
export const tidy = (value: number): number => Number(value.toPrecision(12))

/** A number in words, such as "1,234.5" for a large one. */
export const numberWords = (value: number): string =>
  Math.abs(value) < 1e4 ? String(tidy(value)) : value.toLocaleString('en', { maximumFractionDigits: 9 })

/** The lowest value, the quartiles and the highest value. A quartile is at the place `(n - 1) * p`, between two values, as in `QUARTILE.INC`. It needs a value. */
export function five(values: number[]): Five {
  const sorted = [...values].sort((a, b) => a - b)
  const at = (p: number) => {
    const place = (sorted.length - 1) * p
    const below = sorted[Math.floor(place)]!
    return tidy(below + (sorted[Math.ceil(place)]! - below) * (place % 1))
  }
  return [at(0), at(0.25), at(0.5), at(0.75), at(1)]
}

/** A step of 1, 2 or 5 × 10ⁿ: the first that is not under `size`, or the nearest one. */
export function stepOf(size: number, nearest = false): number {
  const power = 10 ** Math.floor(Math.log10(size))
  const part = tidy(size / power)
  const step = nearest
    ? part < Math.SQRT2
      ? 1
      : part < Math.sqrt(10)
        ? 2
        : part < Math.sqrt(50)
          ? 5
          : 10
    : part <= 1
      ? 1
      : part <= 2
        ? 2
        : part <= 5
          ? 5
          : 10
  return tidy(step * power)
}

/** The whole multiples of the step, from `first` to `last` steps. */
const multiples = (first: number, last: number, step: number) =>
  Array.from({ length: last - first + 1 }, (_, i) => tidy((first + i) * step))

/** The whole multiples of the step that are not under `low` and not over `high`. */
export const multiplesIn = (low: number, high: number, step: number) =>
  multiples(Math.ceil(tidy(low / step)), Math.floor(tidy(high / step)), step)

/** The whole multiples of the step from the last one before `low` to the first one after `high`. */
export const multiplesAround = (low: number, high: number, step: number) =>
  multiples(Math.floor(tidy(low / step)), Math.ceil(tidy(high / step)), step)

/** The edges of the bins: `count` equal bins, at most 100, from the lowest value to the highest. Without a count, about as many as Sturges says, at round numbers. */
export function edgesOf(values: number[], count?: number): number[] {
  if (!values.length) return []
  const lowest = tidy(values.reduce((a, b) => Math.min(a, b)))
  const highest = tidy(values.reduce((a, b) => Math.max(a, b)))
  if (lowest === highest) return [tidy(lowest - 0.5), tidy(lowest + 0.5)]
  if (count && count >= 1) {
    const bins = Math.min(Math.floor(count), 100)
    return Array.from({ length: bins + 1 }, (_, i) =>
      i === bins ? highest : tidy(lowest + ((highest - lowest) * i) / bins),
    )
  }
  const step = stepOf((highest - lowest) / (Math.ceil(Math.log2(values.length)) + 1), true)
  return multiplesAround(lowest, highest, step)
}

/** How many values are in each bin. A bin has its lower edge and not its upper one. The last bin has both. */
export function countIn(values: number[], edges: number[]): Bin[] {
  const all = values.map(tidy)
  return edges.slice(1).map((to, i) => {
    const from = edges[i]!
    const isLast = i === edges.length - 2
    return { from, to, count: all.filter((value) => value >= from && (value < to || (isLast && value === to))).length }
  })
}

/** The edges around whole numbers from one to another, so that each number is in the middle of its own bin. */
const edgesAround = (lowest: number, highest: number) =>
  Array.from({ length: highest - lowest + 2 }, (_, i) => lowest + i - 0.5)

/** The bins of each series. The values of all series share one set of edges. Without a count, whole numbers in at most 20 places have a bin each. */
export function binsOfEach(series: Pick<Series, 'bins' | 'values'>[], count?: number): Bin[][] {
  const all = series.flatMap(({ values = [] }) => values).map(tidy)
  const lowest = all.reduce((a, b) => Math.min(a, b), Infinity)
  const highest = all.reduce((a, b) => Math.max(a, b), -Infinity)
  const isWhole = !count && all.length > 0 && all.every(Number.isInteger) && highest - lowest < 20
  const edges = isWhole ? edgesAround(lowest, highest) : edgesOf(all, count)
  return series.map(
    ({ bins, values = [] }) =>
      bins ?? countIn(values, edges).map((bin) => (isWhole ? { ...bin, only: bin.from + 0.5 } : bin)),
  )
}
/** All series together, from left to right. */
export function sumOf(bins: Bin[][]): Bin[] {
  const sums = new Map<number, Bin>()
  for (const bin of bins.flat()) sums.set(bin.from, { ...bin, count: bin.count + (sums.get(bin.from)?.count ?? 0) })
  return [...sums.values()].sort((a, b) => a.from - b.from)
}
/** An edge of a bin, with as many decimals as a hundredth part of the width needs. */
export const edgeWords = (edge: number, { from, to }: Bin) =>
  numberWords(Number(edge.toFixed(Math.max(0, Math.ceil(-Math.log10((to - from) / 100))))))
/** The words of a bin: its only number, or its edges. Only the last one has its upper edge. */
export const binWords = (bin: Bin, isLast: boolean): string =>
  bin.only !== undefined
    ? numberWords(bin.only)
    : `${edgeWords(bin.from, bin)} to ${isLast ? '' : 'under '}${edgeWords(bin.to, bin)}`

/** At least two marks from `low` to `high`, at the step or at a smaller one. The two ends must not be equal. */
export function marksOf(low: number, high: number, step: number): number[] {
  for (; ; step = stepOf(step * 0.4)) {
    // the next step down
    const marks = multiplesIn(low, high, step)
    if (marks.length > 1) return marks
  }
}
/** Whether two ends of an axis are equal for a person, as 0.3 and 0.1 + 0.2 are. There is no step between them. */
export const isEqual = (low: number, high: number) => high - low <= Math.abs(high) * 1e-9

/** The values from `min` to `max` that get a mark on an axis: about `most` of them, and two at least, at steps of 1, 2 or 5 × 10ⁿ. */
export function ticks(min: number, max: number, most: number): number[] {
  return isEqual(min, max) ? [min] : marksOf(min, max, stepOf((max - min) / Math.max(most - 1, 1)))
}
