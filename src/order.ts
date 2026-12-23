// Whether a column has an order that is certain, and the value of each cell in it. A wrong order is worse than none, so nothing here guesses.
import { numberIn } from './table.ts'

/** What a cell is in the order of its column. Undefined is an empty cell, which is always last. */
export type Value = number | string | undefined
/** `words` is what a person reads. `order` is what the page gives in `data-sort`. */
export type Cell = { words: string; order: string | undefined }
/** `values` is missing when the order is not certain. `reasons` are the words of the cells that stop it, or that sort last. */
export type Order = { values?: Value[]; reasons: string[] }

/** A dash alone is an empty cell. */
const isEmpty = ({ words, order }: Cell) => (order === undefined ? /^[-–—]?$/.test(words) : !order.trim())

/** Whether people write 9.5 as "9,5" in this language. */
function hasDecimalComma(language: string | undefined): boolean {
  try {
    return new Intl.NumberFormat(language).format(1.5).includes(',')
  } catch {
    return false // the page has a language that is not one
  }
}

/** The number of a cell, and in which way it is one: "", "%" or "/10". Two ways cannot be compared. */
function read({ words, order }: Cell, isComma: boolean): { number: number; way: string } | undefined {
  if (order !== undefined) return Number.isFinite(Number(order)) ? { number: Number(order), way: '' } : undefined
  const plain = (text: string): number | undefined => {
    const digits = text.replace(/^[-−+]/, '')
    const number = !isComma ? numberIn(digits) : /^(\d+|[1-9]\d{0,2}( \d{3})+)(,\d+)?$/.test(digits) ? Number(digits.replace(/ /g, '').replace(',', '.')) : undefined
    return number !== undefined && /^[-−]/.test(text) ? -number : number
  }
  const [, part, mark, total = ''] = /^(.+?) ?(%|(?:\/|\bout of\b|\bof\b) ?(.+))$/.exec(words) ?? [undefined, words, '']
  const [number, all] = [plain(part!), plain(total)]
  return number === undefined || (total && !all) ? undefined : { number, way: total ? `/${all}` : mark! }
}

/** ISO dates and 24-hour times. Their words are in the right order. */
const isTime = (text: string) => /^\d{4}-\d\d-\d\d(T\d\d:\d\d(:\d\d(\.\d+)?)?Z?)?$|^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(text)
/** Such as "9.5 kg", "$10", "10th", "<5" or "(5)". */
const startsAsNumber = (text: string) => /^[^\p{L}]*[\p{N}\p{Sc}+\-−]/u.test(text)
/** "A-" is between "A" and "B+", but not in the order of words. The same is true for a column of "A", "B" and codes such as "INC". */
const areLetterGrades = (all: string[]) =>
  all.some((text) => /^[A-F][+\-−]$/.test(text)) || (all.some((text) => /^[A-F]$/.test(text)) && all.every((text) => /^\p{Lu}{1,3}$/u.test(text)))

/** Finds the order of a column. `isMarked` says that the page calls it a column of numbers. */
export function orderOf(cells: Cell[], isMarked: boolean, language: string | undefined): Order {
  const isComma = hasDecimalComma(language)
  const full = cells.filter((cell) => !isEmpty(cell))
  const text = ({ words, order }: Cell) => order?.trim() ?? words
  const reads = new Map(full.map((cell) => [cell, read(cell, isComma)]))
  const way = full.map((cell) => reads.get(cell)?.way).find((each) => each !== undefined)
  const unread = full.filter((cell) => reads.get(cell)?.way !== way || way === undefined)

  // Only some of the cells have a data-sort, and this one does not.
  const missed = !isMarked && full.some(({ order }) => order !== undefined) && full.find(({ order }) => order === undefined)
  if (!missed && (isMarked || !unread.length))
    return { reasons: unread.map(({ words }) => words), values: cells.map((cell) => (isEmpty(cell) ? undefined : unread.includes(cell) ? text(cell) : reads.get(cell)!.number)) }

  const texts = full.map(text)
  const stop = missed
    || (way !== undefined ? unread[0] : areLetterGrades(texts) ? full[0] : texts.every(isTime) ? undefined : full.find((cell) => startsAsNumber(text(cell))))
  return stop ? { reasons: [stop.words] } : { reasons: [], values: cells.map((cell) => (isEmpty(cell) ? undefined : text(cell))) }
}
