// Whether a column has an order that is certain, and the value of each cell in it. A wrong order is worse than none, so nothing here guesses.
import { numberIn } from './table.ts'

/** What a cell is in the order of its column. Undefined is an empty cell, which is always last. */
export type Value = number | string | undefined
/**
 * `words` is what a person reads. `order` is what the page gives in `data-sort`.
 * `control` is the name of a control or a picture in the cell, such as "input": no words say what it shows. `isBroken` says that the words join what is not one number.
 */
export type Cell = { words: string; order: string | undefined; control?: string | undefined; isBroken?: boolean }
/** `values` is missing when the order is not certain. `reasons` are the words of the cells that stop it, or that sort last. */
export type Order = { values?: Value[]; reasons: string[] }

/** A dash alone is an empty cell. */
const isEmpty = ({ words, order, control }: Cell) =>
  order === undefined ? !control && /^[-–—]?$/.test(words) : !order.trim()

/** The number of a cell, and in which way it is one: "", "%" or "/10". Two ways cannot be compared. */
function read({ words, order, isBroken }: Cell): { number: number; way: string } | undefined {
  if (order !== undefined) return Number.isFinite(Number(order)) ? { number: Number(order), way: '' } : undefined
  if (isBroken) return undefined
  const plain = (text: string): number | undefined => {
    const number = numberIn(text.replace(/^[-−+]/, ''))
    return number !== undefined && /^[-−]/.test(text) ? -number : number
  }
  const [, part, mark, total = ''] = /^(.+?) ?(%|(?:\/|\bout of\b|\bof\b) ?(.+))$/.exec(words) ?? [undefined, words, '']
  const [number, all] = [plain(part!), plain(total)]
  return number === undefined || (total && !all) ? undefined : { number, way: total ? `/${all}` : mark! }
}

/** 24-hour times. The words of a column of them are in the right order. */
const clock = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/
/** An ISO date, alone or with a time. Databases write a space for the T, and leave out the zeros at the end of a second. */
const date = /^(\d{4}-\d\d-\d\d)(?:([T ])(\d\d:\d\d)(?::(\d\d)(?:\.(\d{1,9}))?)?(Z|[+-]\d\d(?::?\d\d)?)?)?$/
/**
 * The dates of a column, each with all of its digits, because "07.5" is after "07.25" and the order of words says that it is before.
 * Undefined when one is not a date, when some have a T and some a space, or when they do not all have the same time zone or none.
 */
function datesIn(texts: string[]): string[] | undefined {
  const all = texts.map((text) => date.exec(text))
  const zones = new Set(all.map((each) => each?.[6]))
  const marks = new Set(all.flatMap((each) => each?.[2] ?? [])) // a date alone has none
  if (all.includes(null) || zones.size > 1 || marks.size > 1) return undefined
  return all.map((each) => `${each![1]} ${each![3] ?? '00:00'}:${each![4] ?? '00'}.${(each![5] ?? '').padEnd(9, '0')}`)
}
/** A cell that starts as a number, such as "9.5 kg", "$10", "10th", "<5" or "(5)", or that has another time or date, such as "Dec 9 at 1:15pm" or "Dec 9, 2026". */
const isUnclear = (text: string) => /^[^\p{L}]*[\p{N}\p{Sc}+\-−]|\d:\d\d|\p{L} \d{1,2},? \d{4}(?!\d)/u.test(text)

/**
 * "A-" is between "A" and "B+", but not in the order of words. One cell such as "A-" or "A- (82%)" is enough to know the column.
 * "A (95%)" and "A- (late)" are like a name or a title, such as "A Smith" and "B- and T-cells", so half of the different cells must be like that.
 */
function areLetterGrades(all: string[]): boolean {
  const different = [...new Set(all)]
  const count = (test: RegExp) => different.filter((text) => test.test(text)).length
  const isMost = (test: RegExp) => count(test) * 2 >= different.length
  return (
    count(/^[A-Fa-f](\+\d|[+\-−–—*]([^\p{L}\p{N}+]\P{L}*)?$)/u) > 0 ||
    (count(/^[A-F]$/) > 0 && count(/^\p{Lu}{1,3}$/u) === different.length) ||
    isMost(/^[A-F][^\p{L}\p{N}.+\-−–—][^\p{L}\p{N}]*\d\P{L}*$/u) ||
    (count(/(^|[\s(:/])[A-F][+\-−](?![\p{L}\p{N}+\-−])/u) > 0 && isMost(/(^|[\s(:/])[A-F][+\-−]?(?![\p{L}\p{N}+\-−])/u))
  )
}

/** The first text with more than digits in its number, and the same words before it as another, such as "Score 9.5" and "Score 9.25". */
function hardNumber(texts: string[]): number {
  const before = (text: string) => text.replace(/[-−]?\p{N}.*$/u, '')
  const all = [...new Set(texts)].map(before)
  return texts.findIndex(
    (text) =>
      /^\P{N}*(\p{N}+[.,/]|\s[-−])\p{N}/u.test(text) && all.indexOf(before(text)) !== all.lastIndexOf(before(text)),
  )
}

/** Finds the order of a column. `isMarked` says that the page calls it a column of numbers. */
export function orderOf(cells: Cell[], isMarked: boolean): Order {
  const full = cells.filter((cell) => !isEmpty(cell))
  const control = full.find((cell) => cell.control && cell.order === undefined)
  if (control) return { reasons: [`<${control.control}> ${control.words}`.trim()] }
  const text = ({ words, order }: Cell) => order?.trim() ?? words
  const reads = new Map(full.map((cell) => [cell, read(cell)]))
  // The commonest way. Of two that are as common, the first.
  const ways = new Map<string, number>()
  for (const each of reads.values()) if (each) ways.set(each.way, (ways.get(each.way) ?? 0) + 1)
  const way = [...ways].sort(([, a], [, b]) => b - a)[0]?.[0]
  const unread = full.filter((cell) => reads.get(cell)?.way !== way || way === undefined)

  // Only some of the cells have a data-sort, and this one does not.
  const missed =
    !isMarked && full.some(({ order }) => order !== undefined) && full.find(({ order }) => order === undefined)
  if (!missed && (isMarked || !unread.length))
    return {
      reasons: unread.map(({ words }) => words),
      values: cells.map((cell) =>
        isEmpty(cell) ? undefined : unread.includes(cell) ? text(cell) : reads.get(cell)!.number,
      ),
    }

  const texts = full.map(text)
  const dates = datesIn(texts)
  const stop =
    missed ||
    (way !== undefined
      ? unread[0]
      : areLetterGrades(texts)
        ? full[0]
        : dates || texts.every((text) => clock.test(text))
          ? undefined
          : (full.find((cell) => (cell.isBroken && cell.order === undefined) || isUnclear(text(cell))) ??
            full[hardNumber(texts)]))
  if (stop) return { reasons: [stop.words] }
  const values = new Map(full.map((cell, i) => [cell, dates?.[i] ?? texts[i]]))
  return { reasons: [], values: cells.map((cell) => values.get(cell)) }
}
