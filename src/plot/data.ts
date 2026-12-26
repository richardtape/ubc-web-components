// Reads and checks the data of ubc-plot: a table that is inside it, or the data of a script.
import { dataRows, isBroken, numberIn, wordsIn } from '../table.ts'
import { tidy, type Bin, type Five } from './sums.ts'

export type Kind = 'line' | 'scatter' | 'histogram' | 'box'
type Point = { x: number; y: number | null }
/** A line and a scatter have `points`. A histogram has `values` or `bins`, and a box has `values` or `five`. */
export type Series = { name: string; lang?: string; points: Point[]; values?: number[]; bins?: Bin[]; five?: Five }
/** `x` says what each x is: a number, a time in ms (UTC), or the place of a word in `words`. */
export type Plotted = { x: 'number' | 'date' | 'word'; words: string[]; series: Series[] }

/** The number that a value is: a number, or text that is plainly one. A real minus sign is a minus. */
function numberOf(value: unknown): number | undefined {
  const number = typeof value === 'string' ? numberIn(value.replace(/−/g, '-')) : value
  return Number.isFinite(number) ? (number as number) : undefined
}

/** The time of a date, such as "2026-03" or "2026-03-02 18:55", as it is written: a zone is left out. */
function timeOf(value: unknown): number | undefined {
  const parts = typeof value === 'string' && /^(\d{4})-(\d\d)(?:-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d(?:\.\d+)?))?(?: ?(?:Z|[+-]\d\d(?::?\d\d)?))?)?)?$/.exec(value)
  if (!parts) return undefined
  const [year = 0, month = 0, day = 1, hour = 0, minute = 0, second = 0] = parts.slice(1).map((part) => (part === undefined ? undefined : Number(part)))
  const time = Date.UTC(year, month - 1, day, hour, minute, second * 1000)
  const isReal = hour < 24 && minute < 60 && second < 60 && new Date(time).getUTCMonth() === month - 1 && new Date(time).getUTCDate() === day
  return isReal ? time : undefined
}

const kindOf = (xs: unknown[]): Plotted['x'] =>
  xs.every((x) => numberOf(x) !== undefined) ? 'number' : xs.every((x) => timeOf(x) !== undefined) ? 'date' : 'word'
const inOrder = (points: Point[]) => points.sort((a, b) => a.x - b.x)

/** A value, as a developer writes it in a message. */
const show = (value: unknown) =>
  typeof value === 'string' ? `"${value.length > 80 ? `${value.slice(0, 79)}…` : value}"` : Array.isArray(value) ? 'a list' : typeof value === 'object' && value ? 'an object' : String(value)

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
/** The words of a cell that are one value. A cell with a raised mark on a number has none. */
const valueOf = (cell: Cell) => (cell && isBroken(cell) ? undefined : textOf(cell))

/** The name of a series, from a cell of the table, with its language. */
function nameIn(table: HTMLTableElement, cell: Cell): Series {
  const holder = cell?.closest('[lang]')
  const lang = holder && table.contains(holder) && holder.getAttribute('lang')
  return { name: textOf(cell), ...(lang && { lang }), points: [] }
}

/** A range in a row heading, such as "40 to 49" or "40–49". */
function rangeOf(cell: Cell): [number, number] | undefined {
  const [, from, to] = /^(-?\d+(?:\.\d+)?) ?(?:-|–|to) ?(-?\d+(?:\.\d+)?)$/.exec(valueOf(cell)?.replace(/−/g, '-') ?? '') ?? []
  // A month such as "2026-01" goes down, so it is not a range.
  return from !== undefined && Number(to) >= Number(from) ? [Number(from), Number(to)] : undefined
}

function readTable(table: HTMLTableElement, kind: Kind): Plotted {
  const rows = dataRows(table).map(shown)
  const head = table.tHead?.rows[table.tHead.rows.length - 1] ?? [...table.rows].find((row) => !row.querySelector('td'))
  const heads = head ? shown(head) : []
  const width = rows.reduce((most, row) => Math.max(most, row.length), heads.length)
  /** The columns from `first` to the last. */
  const columnsFrom = (first: number) => Array.from({ length: Math.max(width - first, 0) }, (_, i) => first + i)

  const fault = (i: number, j: number, rest: string) => `row ${i + 1}, ${show(textOf(heads[j]))} is ${show(textOf(rows[i]![j]))}${rest}`
  /** The number of a cell, or null when the cell is empty. */
  const numberAt = (i: number, j: number) => {
    if (!textOf(rows[i]![j])) return null
    const number = numberOf(valueOf(rows[i]![j]))
    if (number === undefined) throw fault(i, j, ', which is not a number.')
    return number
  }

  if (kind === 'line') {
    const words = rows.map(([cell]) => textOf(cell))
    const xs = rows.map(([cell]) => valueOf(cell))
    const x = kindOf(xs)
    const at = (i: number) => (x === 'number' ? numberOf(xs[i])! : x === 'date' ? timeOf(xs[i])! : i)
    const series = columnsFrom(1).map((j) => {
      const points = rows.map((_, i) => ({ x: at(i), y: numberAt(i, j) }))
      return { ...nameIn(table, heads[j]), points: x === 'word' ? points : inOrder(points) }
    })
    return { x, words: x === 'word' ? words : [], series }
  }

  if (kind === 'scatter') {
    const xs = rows.map(([cell]) => valueOf(cell))
    const x = kindOf(xs.filter((words) => words !== ''))
    const at = (i: number) => {
      const found = x === 'date' ? timeOf(xs[i]) : numberOf(xs[i])
      if (found === undefined) throw fault(i, 0, '. The first column of a scatter is x: a number or a date.')
      return found
    }
    const points = (j: number) => rows.flatMap((_, i) => {
      const y = numberAt(i, j)
      return y === null || xs[i] === '' ? [] : [{ i, point: { x: at(i), y } }]
    })
    const isGrouped = width > 2 && rows.length > 0 && rows.every((row) => /^\p{L}/u.test(textOf(row[width - 1])))
    if (!isGrouped) return { x, words: [], series: columnsFrom(1).map((j) => ({ ...nameIn(table, heads[j]), points: points(j).map(({ point }) => point) })) }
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

  if (kind === 'histogram' && width > 1 && rows.length > 0) {
    const ranges = rows.map(([cell]) => rangeOf(cell))
    if (ranges.every((range) => range !== undefined)) {
      const edges = ranges.map(([from]) => from)
      edges.forEach((from, i) => { if (i && from <= edges[i - 1]!) throw `row ${i + 1}: the ranges must go from low to high.` })
      // The last bin is as wide as the one before it.
      edges.push(edges.length > 1 ? tidy(2 * edges.at(-1)! - edges.at(-2)!) : ranges[0]![1])
      const series = columnsFrom(1).map((j) => ({
        ...nameIn(table, heads[j]),
        bins: rows.flatMap((_, i) => {
          const count = numberAt(i, j)
          if (count !== null && count < 0) throw fault(i, j, ', which is not a count.')
          return count === null ? [] : [{ from: edges[i]!, to: edges[i + 1]!, count }]
        }),
      }))
      return { x: 'number', words: [], series }
    }
  }

  if (kind === 'box' && isNamed && width === 6) {
    const fives = rows.map((row) => row.slice(1).map((cell) => numberOf(valueOf(cell))))
    const isFive = (values: (number | undefined)[]) => values.length === 5 && values.every((value, i) => value !== undefined && (i === 0 || value >= values[i - 1]!))
    if (fives.every(isFive)) return { x: 'number', words: [], series: rows.map((row, i) => ({ ...nameIn(table, row[0]), five: fives[i] as Five })) }
  }

  return { x: 'number', words: [], series: columnsFrom(isNamed ? 1 : 0).map((j) => ({ ...nameIn(table, heads[j]), values: rows.flatMap((_, i) => numberAt(i, j) ?? []) })) }
}

export const fromTable = (table: HTMLTableElement, kind: Kind): Plotted | string => checked(() => readTable(table, kind))

function readData(data: unknown, kind: Kind): Plotted {
  const list = (data as { series?: unknown } | null | undefined)?.series
  if (!Array.isArray(list)) throw 'The data needs a list with the name "series".'
  const series = Array.from(list, (each: unknown, i) => {
    if (typeof each !== 'object' || each === null) throw `series ${i + 1} is ${show(each)}.`
    const { name, lang, points, values } = each as Record<string, unknown>
    const made: Series = { name: typeof name === 'string' || typeof name === 'number' ? String(name) : '', ...(typeof lang === 'string' && lang && { lang }), points: [] }
    const at = made.name ? `series ${show(made.name)}` : `series ${i + 1}`
    const isPlot = kind === 'line' || kind === 'scatter'
    const items = isPlot ? points : values
    if (!Array.isArray(items)) throw `${at} needs a list with the name "${isPlot ? 'points' : 'values'}".`
    return { made, at, items: items as unknown[] }
  })
  const numberFor = (value: unknown, where: string) => {
    const number = numberOf(value)
    if (number === undefined) throw `${where} is ${show(value)}, which is not a number.`
    return number
  }

  if (kind === 'histogram' || kind === 'box') {
    return { x: 'number', words: [], series: series.map(({ made, at, items }) => ({
      ...made, values: Array.from(items, (value, i) => (value === null ? [] : [numberFor(value, `${at}, value ${i + 1}`)])).flat(),
    })) }
  }

  const pairs = series.map(({ at, items }) => Array.from(items, (pair, i) => {
    const where = `${at}, point ${i + 1}`
    if (!Array.isArray(pair)) throw `${where} is ${show(pair)}, and not a pair [x, y].`
    const [x, y] = pair as unknown[]
    if (!(typeof x === 'string' && x) && !Number.isFinite(x)) throw `${where} has the x ${show(x)}.`
    return { where, x: x as string | number, y: y === null ? null : numberFor(y, where) }
  }))
  const x = kindOf(pairs.flat().map((pair) => pair.x))
  const words = new Map<string, number>()
  const placeOf = (pair: { where: string; x: string | number }) => {
    if (x === 'number') return numberOf(pair.x)!
    if (x === 'date') return timeOf(pair.x)!
    if (kind === 'scatter') throw `${pair.where} has the x ${show(pair.x)}. A scatter needs a number or a date.`
    const word = String(pair.x)
    if (!words.has(word)) words.set(word, words.size)
    return words.get(word)!
  }
  const placed = series.map(({ made }, i) => {
    const all = pairs[i]!.map((pair) => ({ x: placeOf(pair), y: pair.y }))
    return { ...made, points: kind === 'scatter' ? all.filter((point) => point.y !== null) : x === 'word' ? all : inOrder(all) }
  })
  return { x, words: [...words.keys()], series: placed }
}

export const fromData = (data: unknown, kind: Kind): Plotted | string => checked(() => readData(data, kind))
