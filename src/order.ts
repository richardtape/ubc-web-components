// The order of the cells of a column. A chart is stricter: it uses only numberIn, because a bar needs a true number.
import { numberIn } from './table.ts'

/** What a cell is in the order of its column. Undefined is an empty cell. */
export type Value = number | string | undefined
/** `order` is what the page gives in `data-sort`. `words` is what a person reads. */
export type Cell = { words: string; order: string | undefined }
export type Order = {
  values: Value[]
  /** Most of the cells are numbers, or the page says that all are. */
  isNumbers: boolean
  /** What the developer must know: this order can be a wrong one. */
  problem?: string
}

type Read = { number: number; total?: number; unit?: string }

/** A dash alone is an empty cell. */
const isEmpty = (words: string) => /^[-–—]?$/.test(words)

const months = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec'
const isClock = (words: string) => /\d ?[ap]\.?m\b/i.test(words)
/** Such as "January 9", "9/1/2026", "Monday" or "1 pm". "2026-01-09" and "13:00" are not here, because their words are in the right order. */
const isDate = (words: string) =>
  isClock(words) || /^\d{1,2}([/.-])\d{1,2}\1\d{2,4}$|\b(mon|tues|wednes|thurs|fri|satur|sun)day\b/i.test(words) || new RegExp(`\\b(${months})[a-z]*\\.? \\d|\\d (${months})[a-z]*\\b`, 'i').test(words)

/** Whether people write 9.5 as "9,5" in this language. */
function hasDecimalComma(language: string | undefined): boolean {
  try {
    return new Intl.NumberFormat(language).format(1.5).includes(',')
  } catch {
    return false // the page has a language that is not one
  }
}

/** The number in "9.25", "1,200" or ".5". With a decimal comma it is in "9,25" or "1.200" instead. */
function plainNumber(words: string, isComma: boolean): number | undefined {
  if (isComma) return /^(\d+|[1-9]\d{0,2}([. ])\d{3}(\2\d{3})*)(,\d+)?$/.test(words) ? Number(words.replace(/[. ]/g, '').replace(',', '.')) : undefined
  return numberIn(words.replace(/^\./, '0.'))
}

/** Reads "-2", "+1", "95%", "$9.50", "9.5 pts", "8/10", "8 of 10", and "70*" with the mark of a note. */
function read(words: string, isComma: boolean): Read | undefined {
  if (isClock(words)) return undefined
  const [, sign, before, digits, after] = /^([-−+]?)\s?(\p{Sc}?)\s?([\d.,][\d., ]*?)\s?(%|\p{Sc}|\p{L}{1,8}\.?)?$/u.exec(words.replace(/\s*[*†‡§]+$/, '')) ?? []
  const number = digits === undefined ? undefined : plainNumber(digits, isComma)
  if (number !== undefined) return { number: sign === '-' || sign === '−' ? -number : number, unit: before || after === '%' || !after ? undefined : after }
  const [, mark, outOf] = /^(.+?)\s*(?:\/|\bout of\b|\bof\b)\s*(.+)$/i.exec(words) ?? []
  if (mark === undefined) return undefined
  const [part, all] = [read(mark, isComma), read(outOf!, isComma)]
  if (!part || !all || part.total !== undefined || all.total !== undefined || part.unit || all.unit || all.number <= 0) return undefined
  return { number: part.number, total: all.number }
}

/** Finds the order of a column. `isMarked` says that the page calls it a column of numbers. */
export function orderOf(cells: Cell[], isMarked: boolean, language: string | undefined): Order {
  const isComma = hasDecimalComma(language)
  const reads = cells.map(({ words, order }) => (order === undefined && !isEmpty(words) ? read(words, isComma) : undefined))
  const own = cells.filter(({ words, order }) => order === undefined && !isEmpty(words))

  const totals = new Set(reads.flatMap((each) => each?.total ?? []))
  const units = new Set(reads.flatMap((each) => each?.unit ?? []))
  /** The number of a cell, when the other cells can be compared with it. */
  const numberOf = (each: Read | undefined): number | undefined =>
    !each || (each.unit && units.size > 1) || (totals.size > 0 && each.total === undefined) ? undefined
    : totals.size > 1 ? each.number / each.total! : each.number
  const numbers = reads.map(numberOf)
  const isNumbers = own.length > 0 && (isMarked || numbers.filter((each) => each !== undefined).length >= own.length / 2)

  const values = cells.map(({ words, order }, i): Value => {
    if (order !== undefined) return order.trim() === '' ? undefined : /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(order.trim()) ? Number(order) : order
    if (isEmpty(words)) return undefined
    return isNumbers ? numbers[i] ?? words : plainNumber(words, isComma) ?? words
  })
  const unread = cells.find(({ words, order }, i) => order === undefined && !isEmpty(words) && numbers[i] === undefined)
  const problem =
    isNumbers && unread ? `cannot read “${unread.words}” as a number`
    : isNumbers && totals.size > 1 ? 'has marks out of different totals, which sort by their share,'
    : !isNumbers && units.size > 1 && cells.filter(({ words }, i) => reads[i]?.unit && /\d[.,]\d/.test(words)).length > own.length / 2 ? 'has numbers with different units, which sort as words,'
    : !isNumbers && own.filter(({ words }) => isDate(words)).length > own.length / 2 ? 'has dates or times that sort as words'
    : undefined
  return { values, isNumbers, problem }
}
