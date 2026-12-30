// The data that an app gives to ubc-table: checks it, keeps the last good data, and warns about each value that a table cannot show.
import type { Data, Desk } from './desk.ts'

/** One column of the data of an app. */
export type TableColumn = { key: string; label: string; number?: boolean; name?: boolean; sort?: string }
/** One row of the data of an app: a value for each column. */
export type TableRow = Record<string, string | number | boolean | Date | null | undefined>
/** The data in a table. `unclear` has the key of each column with a value that could not be shown, or that gives no order. */
export type Shown = { columns: TableColumn[]; rows: TableRow[]; unclear: Set<string> }

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isOptional = (value: unknown, type: string) => value === undefined || typeof value === type
const isColumns = (value: unknown): value is TableColumn[] =>
  Array.isArray(value) &&
  new Set(value.map((each) => each?.key)).size === value.length &&
  value.every(
    (each) =>
      isObject(each) &&
      typeof each.key === 'string' &&
      typeof each.label === 'string' &&
      isOptional(each.number, 'boolean') &&
      isOptional(each.name, 'boolean') &&
      isOptional(each.sort, 'string'),
  )
const isRows = (value: unknown): value is TableRow[] => Array.isArray(value) && value.every(isObject)

/** What a value is in a cell. Undefined is an empty cell. */
export function cellOf(value: unknown): string | number | undefined {
  if (typeof value === 'string' || Number.isFinite(value)) return value as string | number
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (value instanceof Date && Number.isFinite(value.getTime())) return value.toISOString() // the same as the date has in JSON
  return undefined
}
const isWrong = (value: unknown) => value !== undefined && value !== null && cellOf(value) === undefined
function kindOfWrong(value: unknown): string {
  if (Array.isArray(value)) return 'a list'
  if (value instanceof Date) return 'a date that is not valid'
  if (typeof value === 'object') return 'an object'
  return typeof value === 'number' ? String(value) : `a ${typeof value}`
}
const copyOf = <T extends object>(list: T[]): T[] => list.map((each) => ({ ...each }))

/** How long rows wait for their columns before the developer hears of it, in ms. */
const pause = 1000

type Needs = Pick<Desk, 'host' | 'finding'>

class DataOfTable implements Data {
  #desk: Needs
  /** The data in the table now, and the data that the app gave since the last drawing. */
  #shown: Shown | undefined
  #next: Partial<Shown> = {}
  /** The columns that had a warning about a value. Live data has other wrong rows each time. */
  #saidWrong = new Set<string>()
  #isRefused = false
  #hasRows = true
  #waiting: ReturnType<typeof setTimeout> | undefined

  constructor(desk: Needs) {
    this.#desk = desk
  }

  get shown(): Shown | undefined {
    return this.#shown
  }

  get isRefused(): boolean {
    return this.#isRefused
  }

  get hasRows(): boolean {
    return this.#hasRows
  }

  columns(): TableColumn[] {
    return copyOf(this.#next.columns ?? this.#shown?.columns ?? [])
  }

  rows(): TableRow[] {
    return copyOf(this.#next.rows ?? this.#shown?.rows ?? [])
  }

  giveColumns(value: unknown): void {
    const { host } = this.#desk
    if (!isColumns(value)) {
      host.warn(
        'columns must be a list of { key: string, label: string }, each with its own key. A column can also have number: true, name: true and sort: string.',
      )
      return
    }
    this.#next.columns = copyOf(value)
    host.changed()
  }

  giveRows(value: unknown): void {
    const { host } = this.#desk
    if (!isRows(value)) {
      host.warn('rows must be a list of objects, such as { student: "Ada", grade: 5 }.')
      this.#isRefused = !this.#shown?.rows.length
      host.changed()
      return
    }
    this.#next.rows = copyOf(value)
    host.changed()
  }

  take(): void {
    const { host, finding } = this.#desk
    const { columns = this.#shown?.columns, rows } = this.#next
    if (!columns) {
      if (rows)
        this.#waiting ??= setTimeout(() => {
          if (!this.#shown) host.warn('has rows and no columns. Set columns too.')
        }, pause)
      return
    }
    if (!this.#next.columns && !rows) return
    this.#next = {}
    const before = this.#shown
    // Old rows are good for new columns only when they have a value for each of them.
    const old =
      before && columns.every(({ key }) => before.columns.some((column) => column.key === key))
        ? before.rows
        : undefined
    const good = rows ?? old
    this.#isRefused = !good && this.#isRefused
    this.#hasRows = good !== undefined
    this.#shown = { columns, rows: good ?? [], unclear: new Set() }
    finding.forgetWords()
    this.#findWrong(this.#shown)
  }

  leave(): void {
    clearTimeout(this.#waiting)
    this.#waiting = undefined
  }

  /** Warns about each value that it cannot show or sort by: once for a column, with the first rows that have one. */
  #findWrong({ columns, rows, unclear }: Shown): void {
    const name = columns.find((column) => column.name)
    const nameOf = (row: TableRow) => {
      const words = name && cellOf(row[name.key])
      return words === undefined || words === ''
        ? `row ${rows.indexOf(row) + 1}`
        : `the row “${String(words).slice(0, 80)}”`
    }
    for (const { key, label, sort } of columns)
      for (const each of new Set([key, sort ?? key])) {
        const wrong = rows.filter((row) => isWrong(row[each]))
        if (!wrong.length) continue
        unclear.add(key)
        const about = JSON.stringify([key, each])
        if (this.#saidWrong.has(about)) continue
        this.#saidWrong.add(about)
        const what = each === key ? 'cannot show' : `cannot sort by “${each}”, which is`
        this.#desk.host.warn(
          `${what} ${kindOfWrong(wrong[0]![each])} in the column “${label}”, in ${wrong.slice(0, 5).map(nameOf).join(', ')}. ${each === key ? 'The cell is empty, and the' : 'The'} column does not sort. Give text, a number, true, false, a Date or null.`,
        )
      }
  }
}

/** Makes the keeper of the data of one table. */
export const makeData = (desk: Needs): Data => new DataOfTable(desk)
