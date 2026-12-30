// The sorting of ubc-table: which columns have an order that is certain, the column that a person chose, and the rows in that order.
// src/order.ts decides whether the cells of one column have an order. Here are the columns, the buttons and the rows.
import { arrange, drawEach, setText } from '../base.ts'
import { languageOf, setWords } from '../language.ts'
import { orderOf, type Cell, type Value } from '../order.ts'
import { isBroken, wordsIn } from '../table.ts'
import { setAttribute, wrap } from './complete.ts'
import type { Desk, Sorting } from './desk.ts'
import { columnsOf, type Column, type Line } from './grid.ts'

/** `key` is the key of the column, when the app gave the data. */
type Sort = { column: number; isDown: boolean; label: string; key: string | undefined }
/** The value of each row in one column. */
type Values = Map<HTMLTableRowElement, Value>
type Compare = (a: HTMLTableRowElement, b: HTMLTableRowElement) => number

const firstOrder = 'Rows are in their first order'

/** What says a thing that is not in the words of its cell, so the cell has no order. */
const controls = 'input:not([type="hidden"]), select, textarea'
/** The same, in a cell with no words. Beside words, the words give the order. */
const signs = 'img, svg, canvas, button, progress, meter, [role], [aria-label], [title]'

/** Sorts the rows of each group by themselves. A row that is not a record keeps its place. A row that the page hid is not the start of a group. */
function sortGroups(
  rows: HTMLTableRowElement[],
  records: Set<HTMLTableRowElement>,
  compare: Compare,
): HTMLTableRowElement[] {
  const sorted = [...rows]
  let places: number[] = []
  const end = () => {
    places
      .map((at) => rows[at]!)
      .sort(compare)
      .forEach((row, i) => {
        sorted[places[i]!] = row
      })
    places = []
  }
  rows.forEach((row, at) => {
    if (records.has(row)) places.push(at)
    else if (!row.hidden) end()
  })
  end()
  return sorted
}

/** Both ways, numbers are first, then what is not a number in a column of numbers, then empty cells. */
const kindOfValue = (value: Value) => ['number', 'string', 'undefined'].indexOf(typeof value)

/** What a cell has to sort by. */
function readCell(cell: HTMLTableCellElement | undefined): Cell {
  if (!cell) return { words: '', order: undefined }
  const words = wordsIn(cell)
  // The buttons of a menu are its actions. They say nothing about the row, and nor does a named part around the menu.
  const control = [...cell.querySelectorAll(words ? controls : `${controls}, ${signs}`)].find(
    (part) => !part.querySelector('ubc-menu') && !cell.contains(part.closest('[hidden], ubc-menu')),
  )
  return { words, order: cell.dataset.sort, control: control?.localName, isBroken: isBroken(cell) }
}

/** The heading can have a button: it has words, it is of one column, and nothing else in it takes a press. */
const canHaveButton = ({ heading, label }: Column) =>
  label && heading.colSpan === 1 && !heading.querySelector('a, input, select, button:not(.ubc-sort)')

type Needs = Pick<Desk, 'host' | 'tools' | 'data'>

class SortingOfTable implements Sorting {
  #desk: Needs
  #sort: Sort | undefined
  /** The order of the rows before a person sorted them. */
  #first = new WeakMap<Element, HTMLTableRowElement[]>()
  /** The rows in the page are in the order of `#sort` now. */
  #wasSorted = false

  constructor(desk: Needs) {
    this.#desk = desk
  }

  get column(): number | undefined {
    return this.#sort?.column
  }

  draw(table: HTMLTableElement, { columns, lines, records, drawn, canSort }: Parameters<Sorting['draw']>[1]): void {
    const firsts = [...table.tBodies].map((body, i) => this.#firstOrder(body, i === 0 ? drawn : undefined))
    const cellsOf = new Map(lines)
    const sorted = firsts
      .flat()
      .filter((row) => records.has(row))
      .map((row): Line => [row, cellsOf.get(row)!])
    const orders = columns.map((column, at) =>
      canSort && column && canHaveButton(column) ? this.#orderOf(at, column, sorted) : undefined,
    )
    const keys = this.#desk.data.shown?.columns.map(({ key }) => key)
    if (!keys) this.#leaveOutTwins(columns, orders)
    this.#followColumn(columns, orders, keys)
    this.#drawButtons(columns, orders)
    this.#drawOrders(columns, orders)

    const compare = this.#sort && this.#compare(orders[this.#sort.column]!, this.#sort.isDown)
    for (const [i, body] of [...table.tBodies].entries()) {
      const first = firsts[i]!
      this.#first.set(body, first)
      arrange(body, compare ? sortGroups(first, records, compare) : first)
    }
    this.#wasSorted = this.#sort !== undefined
  }

  press(button: Element): void {
    const { table } = this.#desk.host
    const column = columnsOf(table!).findIndex((each) => each?.heading === button.closest('th'))
    const isSame = this.#sort?.column === column
    this.#sortBy(isSame && this.#sort!.isDown ? undefined : column, isSame)
  }

  choose(): void {
    const [column, direction] = this.#desk.tools.orders.value.split(' ')
    this.#sortBy(column ? Number(column) : undefined, direction === 'down')
  }

  #sortBy(column: number | undefined, isDown: boolean): void {
    const { host, tools, data } = this.#desk
    const label = column === undefined ? '' : columnsOf(host.table!)[column]!.label
    this.#sort = column === undefined ? undefined : { column, isDown, label, key: data.shown?.columns[column]?.key }
    host.render()
    setWords(
      tools.status,
      this.#sort ? ['Sorted by ', { theirs: label }, isDown ? ', descending' : ', ascending'] : [firstOrder],
    )
  }

  /** The rows in the order of the page or of the data. A row that the page adds to a sorted table is last. */
  #firstOrder(body: HTMLTableSectionElement, drawn: HTMLTableRowElement[] | undefined): HTMLTableRowElement[] {
    if (drawn) return drawn
    const now = [...body.rows]
    const before = this.#wasSorted ? this.#first.get(body) : undefined
    if (!before) return now
    return [...before.filter((row) => row.parentElement === body), ...now.filter((row) => !before.includes(row))]
  }

  /** The value of each row in one column, or undefined when its order is not certain. Then the developer must say what it is. */
  #orderOf(at: number, { heading, label }: Column, records: Line[]): Values | undefined {
    const { host, data } = this.#desk
    const { key, sort } = data.shown?.columns[at] ?? {}
    if (key !== undefined && data.shown!.unclear.has(key)) return undefined // there was a warning already
    if (sort !== undefined && records.length && !data.shown!.rows.some((row) => row[sort] !== undefined)) {
      host.warn(
        `does not sort the column “${label}”, because no row has a value with the key “${sort}”. Correct sort: "${sort}" in the column, or add the value to each row.`,
      )
      return undefined
    }
    const cells = records.map(([, cells]) => readCell(cells[at]))
    // A column of menus has nothing to sort by, and that is not a fault.
    if (
      cells.every(({ words, order, control }) => !words && order === undefined && !control) &&
      records.some(([, cells]) => cells[at]?.querySelector('ubc-menu'))
    )
      return undefined
    const { values, reasons } = orderOf(cells, heading.hasAttribute('data-number'))
    const help =
      'Add number: true or sort: "otherKey" to the column, or data-number to the heading, or data-sort to each cell.'
    const which = reasons
      .slice(0, 5)
      .map((words) => `“${words.slice(0, 80)}”`)
      .join(', ')
    if (!values) host.warn(`does not sort the column “${label}”, because the order of ${which} is not certain. ${help}`)
    else if (reasons.length)
      host.warn(`cannot read ${which} as numbers in the column “${label}”, so they sort last. ${help}`)
    return values && new Map(records.map(([row], i) => [row, values[i]]))
  }

  /** In the HTML only the words of a heading say which column a person sorted. So two columns with the same words do not sort. */
  #leaveOutTwins(columns: (Column | undefined)[], orders: unknown[]): void {
    const labels = columns.map((column, at) => (orders[at] ? column!.label : undefined))
    labels.forEach((label, at) => {
      if (label === undefined || labels.indexOf(label) === labels.lastIndexOf(label)) return
      orders[at] = undefined
      this.#desk.host.warn(
        `has more than one column with the heading “${label}”, so none of them sorts. Give each its own words.`,
      )
    })
  }

  /** The page can change its columns, so the sort goes with the key of the column, or with the words of its heading. */
  #followColumn(columns: (Column | undefined)[], orders: unknown[], keys: string[] | undefined): void {
    const sort = this.#sort
    if (!sort) return
    const [at, ...others] = columns.flatMap((column, at) =>
      (keys ? keys[at] === sort.key : column?.label === sort.label) && orders[at] ? at : [],
    )
    this.#sort = at !== undefined && !others.length ? { ...sort, column: at } : undefined
    if (!this.#sort) setWords(this.#desk.tools.status, [firstOrder])
  }

  #drawButtons(columns: (Column | undefined)[], orders: unknown[]): void {
    columns.forEach((column, at) => {
      if (!column) return
      const button = column.heading.querySelector('.ubc-sort')
      if (orders[at] && !button)
        wrap(column.heading, Object.assign(document.createElement('button'), { type: 'button', className: 'ubc-sort' }))
      else if (!orders[at] && button) button.replaceWith(...button.childNodes)
      const state = this.#sort?.isDown ? 'descending' : 'ascending'
      setAttribute(column.heading, 'aria-sort', this.#sort?.column === at ? state : undefined)
    })
  }

  #drawOrders(columns: (Column | undefined)[], canSortBy: unknown[]): void {
    const list = this.#desk.tools.orders
    const orders = [{ value: '', words: 'First order' }]
    columns.forEach((column, at) => {
      if (canSortBy[at])
        orders.push(
          { value: `${at} up`, words: `${column!.label}, ascending` },
          { value: `${at} down`, words: `${column!.label}, descending` },
        )
    })
    drawEach(
      list,
      orders,
      ({ value }) => value,
      (value) => Object.assign(document.createElement('option'), { value, ...(!value && { lang: 'en' }) }),
      (option, { words }) => setText(option, words),
    )
    list.value = this.#sort ? `${this.#sort.column} ${this.#sort.isDown ? 'down' : 'up'}` : ''
    list.disabled = orders.length === 1
  }

  #compare(values: Values, isDown: boolean): Compare {
    const words = this.#collator()
    const inOrder = (a: Value, b: Value) => {
      if (typeof a === 'number') return a - (b as number)
      return a === undefined ? 0 : words.compare(a, b as string)
    }
    return (rowA, rowB) => {
      const [a, b] = [values.get(rowA), values.get(rowB)]
      if (kindOfValue(a) !== kindOfValue(b)) return kindOfValue(a) - kindOfValue(b)
      return inOrder(a, b) * (isDown ? -1 : 1)
    }
  }

  /** The order of words in the language of the page. "Week 2" is before "Week 10". */
  #collator(): Intl.Collator {
    try {
      return new Intl.Collator(languageOf(this.#desk.host.element) || undefined, { numeric: true })
    } catch {
      return new Intl.Collator(undefined, { numeric: true }) // the page has a language that is not one
    }
  }
}

/** Makes the sorting of one table. */
export const makeSorting = (desk: Needs): Sorting => new SortingOfTable(desk)
