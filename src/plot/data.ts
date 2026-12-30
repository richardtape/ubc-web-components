// Reads and checks the data of ubc-plot: a table that is inside it, or the data of a script.
import { dataRows, isBroken, numberIn, wordsIn } from '../table.ts'
import { tidy, type Bin, type Five } from './sums.ts'

export type Kind = 'line' | 'scatter' | 'histogram' | 'box'
type Point = { x: number; y: number | null }
/** A line and a scatter have `points`. A histogram has `values` or `bins`, and a box has `values` or `five`. */
export type Series = { name: string; lang?: string; points: Point[]; values?: number[]; bins?: Bin[]; five?: Five }
/** `x` says what each x is: a number, a time in ms (UTC), or the place of a word in `words`. */
export type Plotted = { x: 'number' | 'date' | 'word'; words: string[]; series: Series[] }

export const isPlot = (kind: Kind) => kind === 'line' || kind === 'scatter'
/** Data with no x of its own: values, bins or five numbers. */
const withoutX = (series: Series[]): Plotted => ({ x: 'number', words: [], series })

const minus = (words: string) => words.replace(/−/g, '-')

/** The number that a value is: a number, or text that is plainly one. A real minus sign is a minus. */
function numberOf(value: unknown): number | undefined {
  const number = typeof value === 'string' ? numberIn(minus(value)) : value
  return Number.isFinite(number) ? (number as number) : undefined
}

/** The time of a date, such as "2026-03" or "2026-03-02 18:55", as it is written: a zone is left out. */
function timeOf(value: unknown): number | undefined {
  const parts =
    typeof value === 'string' &&
    /^(\d{4})-(\d\d)(?:-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d(?:\.\d+)?))?(?: ?(?:Z|[+-]\d\d(?::?\d\d)?))?)?)?$/.exec(
      value,
    )
  if (!parts) return undefined
  const [year = 0, month = 0, day = 1, hour = 0, minute = 0, second = 0] = parts
    .slice(1)
    .map((part) => (part === undefined ? undefined : Number(part)))
  const time = Date.UTC(year, month - 1, day, hour, minute, second * 1000)
  const isReal =
    hour < 24 &&
    minute < 60 &&
    second < 60 &&
    new Date(time).getUTCMonth() === month - 1 &&
    new Date(time).getUTCDate() === day
  return isReal ? time : undefined
}

/** Where an x is on its axis. A word has no such place. */
const placeOf = (kind: Plotted['x'], x: unknown) => (kind === 'date' ? timeOf(x) : numberOf(x))
/** What the xs are. When most of them are numbers or dates, another one is a mistake. `where` names an x in a message. */
function kindOf(xs: { x: unknown; where: () => string }[]): Plotted['x'] {
  for (const kind of ['number', 'date'] as const) {
    const others = xs.filter(({ x }) => placeOf(kind, x) === undefined)
    if (!others.length) return kind
    if (others.length < xs.length / 2) throw `${others[0]!.where()}, and most of the others are ${kind}s.`
  }
  return 'word'
}
const inOrder = (points: Point[]) => points.sort((a, b) => a.x - b.x)

/** A value, as a developer writes it in a message. */
const show = (value: unknown) =>
  typeof value === 'string'
    ? `"${value.length > 80 ? `${value.slice(0, 79)}…` : value}"`
    : Array.isArray(value)
      ? 'a list'
      : typeof value === 'object' && value
        ? 'an object'
        : String(value)

/** What is wrong is thrown as a sentence, and comes back as text. */
function checked(read: () => Plotted): Plotted | string {
  try {
    return read()
  } catch (fault) {
    return typeof fault === 'string' ? fault : 'The data cannot be read.'
  }
}

type Cell = HTMLTableCellElement | undefined

const shown = (row: HTMLTableRowElement) => [...row.cells].filter((cell) => !cell.hidden)
const textOf = (cell: Cell) => (cell ? wordsIn(cell) : '')
const showCell = (cell: Cell) => show(textOf(cell))
/** The words of a cell that are one value. A cell with a raised mark on a number has none. */
const valueOf = (cell: Cell) => (cell && isBroken(cell) ? undefined : textOf(cell))

/** The name of a series, from a cell of the table, with its language. */
function nameIn(table: HTMLTableElement, cell: Cell): Series {
  const holder = cell?.closest('[lang]')
  const lang = holder && table.contains(holder) && holder.getAttribute('lang')
  return { name: textOf(cell), ...(lang && { lang }), points: [] }
}

/** A range in a row heading, with words or without them: "40 to 49", "40%–49%", "1,000-1,999" or "80-84 (A-)". */
const range =
  /(?<![\p{L}\d.,])(-?\d+(?:[, ]\d{3})*(?:\.\d+)?) ?%? ?(?:-|–|to) ?(-?\d+(?:[, ]\d{3})*(?:\.\d+)?)(?![.,]?\d)/gu
/** A range with one end, such as "Under 50" or "90+". */
const openRange =
  /^(?:(?:under|below|over|<|>|≥|≤) ?-?\d[\d., ]*%?|-?\d[\d., ]*%? ?(?:\+|and (?:above|over|below|under)))$/i
/** Whether a row heading is meant as a range. A date such as "2026-01" is not one. */
function isRange(words: string): boolean {
  const rest = words.replace(/\d{4}-\d\d(-\d\d)?/g, (date) => (timeOf(date) === undefined ? date : ''))
  return /\d ?%? ?(?:-|–|to) ?-?\d/.test(rest) || openRange.test(rest)
}

/** The two ends of the range in a heading, when it has one that can be read, and no second one. */
function endsOf(cell: Cell): [number, number] | undefined {
  const [found, second] = minus(valueOf(cell) ?? '').matchAll(range)
  if (!found || second) return undefined
  const from = numberOf(found[1])
  const to = numberOf(found[2])
  return from !== undefined && to !== undefined && to >= from ? [from, to] : undefined
}

/** The bins of the ranges in the row headings. A bin ends where the next one can start, so a range that the table leaves out stays empty. */
function binsIn(rows: HTMLTableCellElement[][], rowOf: (i: number) => string): Omit<Bin, 'count'>[] {
  const ranges = rows.map(([cell], i) => {
    const ends = endsOf(cell)
    if (!ends) throw `${rowOf(i)} is ${showCell(cell)}. Write a range with two ends, such as "0-49".`
    return ends
  })
  const gaps = ranges.slice(1).map(([from], i) => {
    const gap = tidy(from - ranges[i]![1])
    if (gap < 0) throw `${rowOf(i + 1)}: the ranges must go from low to high, and not cross.`
    return gap
  })
  // Rows such as "1-1" and "2-2" have a bar for each number, as whole values do.
  if (ranges.every(([from, to]) => from === to && Number.isInteger(from)))
    return ranges.map(([only]) => ({ from: only - 0.5, to: only + 0.5, only }))
  // From "40-49" to "50-59" the gap is 1. When each row is further from the next, ranges are missing.
  let gap = Math.min(...gaps)
  if (gap > 1) gap = ranges.flat().every(Number.isInteger) ? 1 : 0
  const bins = ranges.map(([from, to]) => ({ from, to: tidy(to + gap) }))
  // The last range can hold its own upper end, as "90-100" does.
  const before = bins.at(-2)
  const [from, to] = ranges.at(-1)!
  if (before && to >= tidy(from + before.to - before.from)) bins.at(-1)!.to = to
  return bins
}

/** The cells with the headings of the columns. */
function headCells(table: HTMLTableElement): HTMLTableCellElement[] {
  const head = table.tHead?.rows[table.tHead.rows.length - 1] ?? [...table.rows].find((row) => !row.querySelector('td'))
  return head ? shown(head) : []
}
/** The headings of the columns, each with its language. */
export const headsOf = (table: HTMLTableElement): Series[] => headCells(table).map((cell) => nameIn(table, cell))

function readTable(table: HTMLTableElement, kind: Kind): Plotted {
  const all = dataRows(table).map(shown)
  if (
    [...table.rows].some(
      (row) =>
        row.parentElement !== table.tFoot && [...row.cells].some(({ colSpan, rowSpan }) => colSpan > 1 || rowSpan > 1),
    )
  )
    throw 'Write one row of headings, with no merged cells.'
  // A row with only empty cells has nothing to say. The others keep their numbers in a message.
  const rows = all.filter((row) => row.some((cell) => textOf(cell)))
  const rowOf = (i: number) => `row ${all.indexOf(rows[i]!) + 1}`
  const heads = headCells(table)
  const width = rows.reduce((most, row) => Math.max(most, row.length), heads.length)
  /** A series for each column, from `first` to the last. */
  const columnsFrom = (first: number, read: (j: number) => Partial<Series>): Series[] =>
    Array.from({ length: Math.max(width - first, 0) }, (_, i) => ({
      ...nameIn(table, heads[first + i]),
      ...read(first + i),
    }))

  const fault = (i: number, j: number, rest: string) =>
    `${rowOf(i)}, ${showCell(heads[j])} is ${showCell(rows[i]![j])}${rest}`
  /** The number of a cell, or null when the cell is empty. */
  const numberAt = (i: number, j: number) => {
    if (!textOf(rows[i]![j])) return null
    const number = numberOf(valueOf(rows[i]![j]))
    if (number === undefined) throw fault(i, j, ', which is not a number.')
    return number
  }

  /** What the first cell of each row says as x. A raised mark would join a number, so it is a fault there. */
  const xsOf = () =>
    rows.map(([cell], i) => {
      if (cell && isBroken(cell) && /^[\d\s.,:/−-]+$/.test(textOf(cell)))
        throw `${rowOf(i)}, ${showCell(heads[0])} has a raised mark on a number. Put the mark in another place.`
      return { x: valueOf(cell), where: () => `${rowOf(i)} is ${showCell(cell)}` }
    })

  if (kind === 'line') {
    const words = rows.map(([cell]) => textOf(cell))
    const xs = xsOf()
    const x = kindOf(xs)
    const at = (i: number) => (x === 'word' ? i : placeOf(x, xs[i]!.x)!)
    const series = columnsFrom(1, (j) => {
      const points = rows.map((_, i) => ({ x: at(i), y: numberAt(i, j) }))
      return { points: x === 'word' ? points : inOrder(points) }
    })
    return { x, words: x === 'word' ? words : [], series }
  }

  if (kind === 'scatter') {
    const xs = xsOf()
    const x = kindOf(xs.filter(({ x }) => x !== ''))
    const at = (i: number) => {
      const found = placeOf(x, xs[i]!.x)
      if (found === undefined) throw fault(i, 0, '. The first column of a scatter is x: a number or a date.')
      return found
    }
    const points = (j: number) =>
      rows.flatMap((_, i) => {
        const y = numberAt(i, j)
        return y === null || xs[i]!.x === '' ? [] : [{ i, point: { x: at(i), y } }]
      })
    const isGrouped = width > 2 && rows.length > 0 && rows.every((row) => /^\p{L}/u.test(textOf(row[width - 1])))
    if (!isGrouped)
      return { x, words: [], series: columnsFrom(1, (j) => ({ points: points(j).map(({ point }) => point) })) }
    if (width > 3) throw 'A scatter with a column of names for its series has three columns: x, y and the name.'
    const groups = new Map<string, Series>()
    for (const { i, point } of points(1)) {
      const group = nameIn(table, rows[i]![2])
      if (!groups.has(group.name)) groups.set(group.name, group)
      groups.get(group.name)!.points.push(point)
    }
    return { x, words: [], series: [...groups.values()] }
  }

  /** Whether each row starts with a heading, such as the name of a person. */
  const isNamed = rows.length > 0 && rows.every(([cell]) => cell?.matches('th'))

  // Counts beside single numbers would look like values.
  if (kind === 'histogram' && isNamed && rows.every(([cell]) => numberOf(textOf(cell)) !== undefined))
    throw 'Write a range in each row, such as "2-2".'

  if (kind === 'histogram' && width > 1 && rows.some(([cell]) => isRange(minus(textOf(cell))))) {
    const ends = binsIn(rows, rowOf)
    return withoutX(
      columnsFrom(1, (j) => ({
        bins: ends.flatMap((bin, i) => {
          const count = numberAt(i, j)
          if (count !== null && count < 0) throw fault(i, j, ', which is not a count.')
          return count === null ? [] : [{ ...bin, count }]
        }),
      })),
    )
  }

  if (kind === 'box' && isNamed && width === 6) {
    const fives = rows.map((row) => row.slice(1).map((cell) => numberOf(valueOf(cell))))
    const isFive = (values: (number | undefined)[]) =>
      values.length === 5 && values.every((value, i) => value !== undefined && (i === 0 || value >= values[i - 1]!))
    const wrong = fives.flatMap((values, i) => (isFive(values) ? [] : [i]))
    if (!wrong.length) return withoutX(rows.map((row, i) => ({ ...nameIn(table, row[0]), five: fives[i] as Five })))
    // Half of the rows or more are five numbers, so one that is not is a mistake. Otherwise the rows are raw values.
    if (wrong.length <= rows.length / 2)
      throw `${rowOf(wrong[0]!)}, ${showCell(rows[wrong[0]!]![0])}, is not five numbers from low to high.`
  }

  return withoutX(columnsFrom(isNamed ? 1 : 0, (j) => ({ values: rows.flatMap((_, i) => numberAt(i, j) ?? []) })))
}

export const fromTable = (table: HTMLTableElement, kind: Kind): Plotted | string =>
  checked(() => readTable(table, kind))

function readData(data: unknown, kind: Kind): Plotted {
  const list = (data as { series?: unknown } | null | undefined)?.series
  if (!Array.isArray(list)) throw 'The data needs a list with the name "series".'
  const series = Array.from(list, (each: unknown, i) => {
    if (typeof each !== 'object' || each === null) throw `series ${i + 1} is ${show(each)}.`
    const { name, lang, points, values } = each as Record<string, unknown>
    const made: Series = {
      name: typeof name === 'string' || typeof name === 'number' ? String(name) : '',
      ...(typeof lang === 'string' && lang && { lang }),
      points: [],
    }
    const at = made.name ? `series ${show(made.name)}` : `series ${i + 1}`
    const items = isPlot(kind) ? points : values
    if (!Array.isArray(items)) throw `${at} needs a list with the name "${isPlot(kind) ? 'points' : 'values'}".`
    return { made, at, items: items as unknown[] }
  })
  const numberFor = (value: unknown, where: string) => {
    const number = numberOf(value)
    if (number === undefined) throw `${where} is ${show(value)}, which is not a number.`
    return number
  }

  if (!isPlot(kind)) {
    return withoutX(
      series.map(({ made, at, items }) => ({
        ...made,
        values: Array.from(items, (value, i) =>
          value === null ? [] : [numberFor(value, `${at}, value ${i + 1}`)],
        ).flat(),
      })),
    )
  }

  const pairs = series.map(({ at, items }) =>
    Array.from(items, (pair, i) => {
      const where = `${at}, point ${i + 1}`
      if (!Array.isArray(pair)) throw `${where} is ${show(pair)}, and not a pair [x, y].`
      const [x, y] = pair as unknown[]
      if (!(typeof x === 'string' && x) && !Number.isFinite(x)) throw `${where} has the x ${show(x)}.`
      return { where, x: x as string | number, y: y === null ? null : numberFor(y, where) }
    }),
  )
  const x = kindOf(pairs.flat().map(({ x, where }) => ({ x, where: () => `${where} has the x ${show(x)}` })))
  const words: string[] = []
  if (x === 'word' && kind === 'line') {
    for (const list of pairs) {
      const own = list.map((pair) => String(pair.x))
      // A new word goes in after the word before it in its own series. The first ones go before the next word that is known.
      const known = own.find((word) => words.includes(word))
      let at = known === undefined ? words.length : words.indexOf(known)
      for (const word of own) {
        if (words.includes(word)) at = words.indexOf(word) + 1
        else words.splice(at++, 0, word)
      }
    }
  }
  const places = new Map(words.map((word, i) => [word, i]))
  const at = (pair: { where: string; x: string | number }) => {
    if (x !== 'word') return placeOf(x, pair.x)!
    if (kind === 'scatter') throw `${pair.where} has the x ${show(pair.x)}. A scatter needs a number or a date.`
    return places.get(String(pair.x))!
  }
  const placed = series.map(({ made }, i) => {
    const all = pairs[i]!.map((pair) => ({ x: at(pair), y: pair.y }))
    return {
      ...made,
      points: kind === 'scatter' ? all.filter((point) => point.y !== null) : x === 'word' ? all : inOrder(all),
    }
  })
  return { x, words, series: placed }
}

export const fromData = (data: unknown, kind: Kind): Plotted | string => checked(() => readData(data, kind))
