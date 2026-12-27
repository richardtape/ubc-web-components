import { UbcElement, arrange, childrenFor, drawEach, setText, type Setting } from '../base.ts'
import { languageOf, setLanguage, setWords, type Words } from '../language.ts'
import { orderOf, type Value } from '../order.ts'
import { quietButton } from '../quiet.ts'
import { dataRows, isBroken, wordsIn } from '../table.ts'

export type TableColumn = { key: string; label: string; number?: boolean; name?: boolean; sort?: string }
export type TableRow = Record<string, string | number | boolean | Date | null | undefined>
/** `unclear` has the key of each column with a value that could not be shown, or that gives no order. */
type Data = { columns: TableColumn[]; rows: TableRow[]; unclear: Set<string> }
/** `key` is the key of the column, when the app gave the data. */
type Sort = { column: number; isDown: boolean; label: string; key: string | undefined }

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
/** What a value is in a cell. Undefined is an empty cell. */
const cellOf = (value: unknown): string | number | undefined =>
  typeof value === 'string' || Number.isFinite(value)
    ? (value as string | number)
    : typeof value === 'boolean'
      ? value
        ? 'Yes'
        : 'No'
      : value instanceof Date && Number.isFinite(value.getTime())
        ? value.toISOString() // the same as the date has in JSON
        : undefined
const isWrong = (value: unknown) => value !== undefined && value !== null && cellOf(value) === undefined
const kindOfWrong = (value: unknown) =>
  Array.isArray(value)
    ? 'a list'
    : value instanceof Date
      ? 'a date that is not valid'
      : typeof value === 'object'
        ? 'an object'
        : typeof value === 'number'
          ? String(value)
          : `a ${typeof value}`
const copyOf = <T extends object>(list: T[]): T[] => list.map((each) => ({ ...each }))

/** A table narrower than this, in rem, shows each row as a block. */
const narrow = 30
/** How long a person stops typing before a screen reader hears the number of rows, in ms. */
const pause = 1000
const firstOrder = 'Rows are in their first order'
/** The names of the rows take at most this share of a box that scrolls. When that is less than this many letters wide, they scroll away too. */
const nameShare = 0.4
const nameLetters = 6.5
/** The room for a focus ring, in px. */
const ringRoom = 8

/** What says a thing that is not in the words of its cell, so the cell has no order. */
const controls = 'input:not([type="hidden"]), select, textarea'
/** The same, in a cell with no words. Beside words, the words give the order. */
const signs = 'img, svg, canvas, button, progress, meter, [role], [aria-label], [title]'

/** Without capital letters and accents, so "jose" finds "José". */
const fold = (words: string) => words.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const countOf = (rows: number) => `${rows.toLocaleString('en')} ${rows === 1 ? 'row' : 'rows'}`

/** The cell in each column of each row of a head, a body or a foot. A merged cell is in each row and each column that it covers. */
function gridOf(part: HTMLTableSectionElement): Map<HTMLTableRowElement, HTMLTableCellElement[]> {
  const grid = new Map<HTMLTableRowElement, HTMLTableCellElement[]>()
  let above: { cell: HTMLTableCellElement; rows: number }[] = [] // the merged cells that go on, by column
  for (const row of part.rows) {
    const now = above
    above = []
    let at = 0
    const put = (cell: HTMLTableCellElement, rows: number) => {
      now[at] = { cell, rows }
      if (rows > 1) above[at] = { cell, rows: rows - 1 }
      at++
    }
    for (const cell of row.cells) {
      while (now[at]) put(now[at]!.cell, now[at]!.rows)
      for (let i = 0; i < cell.colSpan; i++) put(cell, cell.rowSpan || Infinity) // rowspan="0" goes to the end
    }
    for (; at < now.length; at++)
      if (now[at] && now[at]!.rows > 1) above[at] = { cell: now[at]!.cell, rows: now[at]!.rows - 1 }
    grid.set(
      row,
      now.map(({ cell }) => cell),
    )
  }
  return grid
}

type Column = { heading: HTMLTableCellElement; label: string }

/** The columns of a table: the heading that names each one, and its words. When two have the same words, each has all the words of its headings. */
function columnsOf(table: HTMLTableElement): (Column | undefined)[] {
  const rows = table.tHead ? [...gridOf(table.tHead).values()] : []
  const headings = Array.from({ length: Math.max(0, ...rows.map((row) => row.length)) }, (_, at) =>
    [...new Set(rows.flatMap((row) => row[at] ?? []))].filter((cell) => cell.localName === 'th'),
  )
  // The first heading of one column alone. One below it is more about the column, such as "out of 10".
  // One above it is the name of a group. A group can have one column, so in a row with a group, a heading that ends there is a group too.
  const isGroup = (cell: HTMLTableCellElement) => cell.colSpan > 1 || cell.scope === 'colgroup'
  const groups = new Set(
    rows
      .filter((row) => row.some(isGroup))
      .flatMap((row) => row.filter((cell) => !rows.some((other) => other !== row && other.includes(cell)))),
  )
  const own = headings.map((all) => all.filter((cell) => cell.colSpan === 1 && wordsIn(cell)))
  const names = headings.map((all, at) => own[at]!.find((cell) => !groups.has(cell)) ?? own[at]!.at(-1) ?? all.at(-1))
  // The page can also have "Quiz 1" above "10" here, so the label has both.
  const labels = names.map((heading, at) =>
    !heading ? '' : own[at]!.indexOf(heading) > 0 ? own[at]!.map(wordsIn).join(', ') : wordsIn(heading),
  )
  return names.map(
    (heading, at) =>
      heading && {
        heading,
        label:
          labels.indexOf(labels[at]!) === labels.lastIndexOf(labels[at]!)
            ? labels[at]!
            : headings[at]!.map(wordsIn).filter(Boolean).join(', '),
      },
  )
}

/**
 * What a row is: a record, or the name of the group of rows below it, which has words in its first cell only.
 * A student with no grades looks the same when their row does not have `scope="row"`. Then nobody can tell.
 */
function kindOf(row: HTMLTableRowElement, width: number): 'record' | 'group' | 'unclear' {
  const [first, ...others] = row.cells
  if (!row.querySelector('td')) return 'group'
  if (
    width < 2 ||
    !first ||
    first.scope === 'row' ||
    !wordsIn(first) ||
    others.some((cell) => cell.children.length || wordsIn(cell))
  )
    return 'record'
  return first.scope || !others.length || others.some((cell) => cell.colSpan > 1) ? 'group' : 'unclear'
}

/** Sorts the rows of each group by themselves. A row that is not a record keeps its place. A row that the page hid is not the start of a group. */
function sortGroups(
  rows: HTMLTableRowElement[],
  records: Set<HTMLTableRowElement>,
  compare: (a: HTMLTableRowElement, b: HTMLTableRowElement) => number,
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

/** Sets an attribute only when it is new, so the page and a screen reader see no change that is not one. */
function setAttribute(part: Element, name: string, value: string | undefined): void {
  if (value === undefined) part.removeAttribute(name)
  else if (part.getAttribute(name) !== value) part.setAttribute(name, value)
}

/** Puts all that is in a cell into a part, and the part into the cell. */
function wrap(cell: Element, part: Element): void {
  part.append(...cell.childNodes)
  cell.append(part)
}

/** A row as a block is not a table for a browser, so each part says what it is. A role that the page gave stays. */
function giveRoles(table: HTMLTableElement): void {
  const give = (part: Element, role: string) => {
    if (!part.hasAttribute('role')) part.setAttribute('role', role)
  }
  give(table, 'table')
  for (const part of [table.tHead, ...table.tBodies, table.tFoot]) if (part) give(part, 'rowgroup')
  for (const row of table.rows) {
    give(row, 'row')
    for (const cell of row.cells)
      give(cell, cell.localName === 'td' ? 'cell' : cell.scope.startsWith('col') ? 'columnheader' : 'rowheader')
  }
}

/** Gives a table the parts that its author can forget: a head for its headings, and the scope of each heading. */
function complete(table: HTMLTableElement): void {
  if (!table.tHead) {
    const rows = [...(table.tBodies[0]?.rows ?? [])]
    const first = rows.findIndex((row) => row.querySelector('td') || !row.cells.length)
    const headings = first === -1 ? rows : rows.slice(0, first)
    if (headings.length) table.createTHead().append(...headings)
  }
  for (const heading of table.querySelectorAll<HTMLTableCellElement>('thead th:not([scope])'))
    heading.scope = heading.colSpan > 1 ? 'colgroup' : 'col'
  // The heading of a row that is only a heading stays as it is, because its scope then says whether it is a group.
  const width = table.tHead?.rows.length ? Math.max(...[...gridOf(table.tHead).values()].map((row) => row.length)) : 1
  for (const row of table.rows)
    if (!row.closest('thead') && (row.closest('tfoot') || kindOf(row, width) === 'record'))
      for (const cell of row.cells) if (cell.localName === 'th' && !cell.scope) cell.scope = 'row'
}

/**
 * A table that people can sort, filter and read on a phone. It improves the table inside it, or draws one from `columns` and `rows`.
 *
 * Use the table inside it when the server writes the rows, or when a cell has a link or a button. That table shows without the script too.
 * Use `columns` and `rows` when a script has the data. Put `<table><caption>Bookings</caption></table>` inside to give that table a name.
 *
 * A value in `rows` is text, a number, `true`, `false`, a `Date` or nothing. `true` shows as "Yes" and `false` as "No".
 * 1 and 0 show as 1 and 0. SQLite gives them for true and false, so give `true` and `false` to show "Yes" and "No".
 * A `Date` shows as in JSON: "2026-01-09T18:15:00.000Z". Write a date for people as text, and give the `Date` to `sort`.
 * `null` and a value that is not there are an empty cell. Another value, such as a list, an object or `NaN`, is an empty cell too.
 * The console then names the column and the row, and that column has no sort button. The other rows and columns are as usual.
 *
 * When the table has little space, each row shows as a block, and each cell shows the name of its column.
 *
 * A column sorts when its order is certain: every cell is words, or a number in the same way, such as "9.5", "95%" or "8/10".
 * Another column has no sort button, and the console names it, with the first cell that is the reason. An empty cell is always last.
 * Dates such as "2026-01-09", "2026-01-09 18:15:00" and "2026-01-09T18:15:00Z" sort when a column has one way to write them.
 * All have a space or all have a T, and all have the same time zone or all have none.
 * For words in another language, put the table in the HTML and write `lang` on the table, the row or the cell. `rows` cannot say it.
 *
 * To give a column an order, do one of these:
 * - Say that it is numbers, with `number: true` or with `data-number` on its heading. A word such as "excused" is then after the numbers.
 * - Give each heading its own words. In the HTML, two columns with the same words do not sort. From `columns`, they do.
 * - Give each cell its place, with `sort: "otherKey"` or with `data-sort`: `<td data-sort="2026-01-09">January 9</td>`,
 *   `<td data-sort="3.7">A-</td>`. Do this for dates in words, days of the week and letter grades.
 *
 * A cell with an input, or with a picture and no words, has no order of its own. A picture beside words does not change their order. Give each cell in that column a `data-sort`: `<td data-sort="88"><input value="88"></td>`.
 * When a person changes the control, set it again: `input.onchange = () => { input.closest('td').dataset.sort = input.value }`.
 * Write a decimal with a point, "9.5", in every language. "1.200" is read as 1.2, so do not write a point between thousands. Numbers from `rows` are always right.
 *
 * Each group of rows sorts by itself. A group is a `<tbody>`, or the rows below a row with words in its first cell only.
 * Write `<th scope="row">` for a person, so a person with no grades is not a group. Put totals in a `<tfoot>`: another row sorts with the others.
 * Do not use `rowspan` in the rows: such a table does not sort, filter or show blocks. It scrolls sideways.
 * `number` and `data-number` also put the numbers at the end of their cells.
 * With `wide`, a heading that is merged over the names and other columns lets the names scroll away.
 *
 * On a `<ubc-stage>` it shows the table alone, because nobody can press a control on a projector.
 * @element ubc-table
 * @attr {boolean} sortable - Each heading sorts its column. A third press gives the first order again.
 * @attr {boolean} filter - A search box finds the rows that have the words in one of their cells.
 * @attr {string} download - The address of a file with the table, such as "/results.csv". The server makes the file.
 * @attr {boolean} wide - The table keeps its columns in a small space, and scrolls sideways. The cells with `scope="row"` stay in place. Use it for a table that people compare across many columns.
 * @fires {CustomEvent<null>} ubc-refit - The table needs more or less space than before. `<ubc-stage>` uses this.
 * @slot - A `<table>` with a `<thead>`. Put `<th scope="row">` in the cell that names its row.
 * @csspart tools - The controls above the table.
 * @csspart search - The search box.
 * @csspart sort - The list of orders. It shows when each row is a block.
 * @csspart count - The number of rows.
 * @csspart download - The link to the file.
 * @csspart none - The words that show when there are no rows.
 */
export class UbcTable extends UbcElement {
  static tag = 'ubc-table'
  static observedAttributes = ['sortable', 'filter', 'download', 'wide']
  static switches = ['sortable', 'filter', 'wide']
  // The settings, as properties. `define` makes them from the attributes.
  declare sortable: boolean | null | undefined
  declare filter: boolean | null | undefined
  declare download: Setting
  declare wide: boolean | null | undefined
  // The table belongs to the page, so theme.css styles it, and the sort buttons in it.
  static styles = `
    :host { display: flex; flex-direction: column; position: relative; min-inline-size: 0; margin-block-end: var(--ubc-space-4) }
    .box { flex: 1 0 auto; display: flex; flex-direction: column; min-inline-size: 0 }
    .stacked + .empty { display: none }
    ::slotted(table) { flex: 1 0 auto }
    p { margin: 0 }
    .tools { display: flex; flex-wrap: wrap; align-items: end; gap: 0.75rem var(--ubc-space-4); margin-block-end: var(--ubc-space-3) }
    .field { flex: 0 1 20rem; min-inline-size: 0 }
    .tools.stacked .field { flex-basis: 100% }
    label { display: block; margin-block-end: var(--ubc-space-1); font-weight: 650 }
    input, select {
      display: block;
      inline-size: 100%;
      min-block-size: var(--ubc-control-height, 3rem);
      margin: 0;
      padding: var(--ubc-space-2) 0.75rem;
      border: var(--ubc-control-edge-width, 2px) solid var(--ubc-control-edge, var(--ubc-color-control));
      border-radius: var(--ubc-control-radius, var(--ubc-radius));
      background-color: var(--ubc-control-background, var(--ubc-color-page));
      color: var(--ubc-color-text);
      font: inherit;
    }
    select {
      /* The arrow is the same as in theme.css. */
      appearance: none;
      padding-inline-end: 2.5rem;
      background-image: linear-gradient(45deg, transparent 50%, var(--ubc-color-text) 50%), linear-gradient(-45deg, transparent 50%, var(--ubc-color-text) 50%);
      background-position: right 1.25rem center, right 0.875rem center;
      background-repeat: no-repeat;
      background-size: 0.375rem 0.375rem;
      text-overflow: ellipsis;
    }
    select:dir(rtl) { background-position: left 0.875rem center, left 1.25rem center }
    .count, a { display: flex; align-items: center; min-block-size: var(--ubc-control-height, 3rem) }
    .count { color: var(--ubc-color-muted); font-variant-numeric: tabular-nums }
    a { margin-inline-start: auto; color: var(--ubc-color-action); text-underline-offset: 0.2em }
    a:hover { text-decoration-thickness: 2px }
    .none { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ubc-space-2) var(--ubc-space-3); padding-block: var(--ubc-space-3); overflow-wrap: anywhere }
    .none span { min-inline-size: 0 }
    ${quietButton}
    button:hover { border-color: var(--ubc-color-text) }
    .box.scrolls { overflow-x: auto; isolation: isolate }
    @media (forced-colors: active) { select { appearance: auto; background-image: none } }
    @media print { .field, a, button { display: none } }
  `
  #tools = document.createElement('div')
  #search = document.createElement('input')
  #orders = document.createElement('select')
  #count = document.createElement('p')
  #download = document.createElement('a')
  #box = document.createElement('div')
  #none = document.createElement('p')
  #noneWords = document.createElement('span')
  #whyNone: Words = []
  #clear = document.createElement('button')
  #status = document.createElement('p')

  /** The data in the table now, and the data that the app gave since the last drawing. */
  #data: Data | undefined
  #next: Partial<Data> = {}
  /** The columns that had a warning about a value. Live data has other wrong rows each time. */
  #saidWrong = new Set<string>()
  /** The last rows were of the wrong shape, and there are no good ones to show. */
  #isRefused = false
  /** The app gave rows, or the page has its own table. */
  #hasRows = true
  #waiting: ReturnType<typeof setTimeout> | undefined
  /** The table that this element drew the data in. */
  #drawn: HTMLTableElement | undefined
  #sort: Sort | undefined
  /** The order of the rows before a person sorted them. */
  #first = new WeakMap<Element, HTMLTableRowElement[]>()
  /** The rows in the page are in the order of `#sort` now. */
  #wasSorted = false
  /** The words of each row, ready to search. A change in the table empties it. */
  #words = new WeakMap<Element, string[]>()
  /** The width that the table needs to keep its columns. It is known when the table did not fit. */
  #needs = 0
  #size = ''
  #isMerged = false
  /** The rows that a person sorts, finds and counts. */
  #records = new Set<HTMLTableRowElement>()
  /** A mouse or a finger is down. */
  #isPressed = false
  /** The column of the sort button that had the focus when the rows became blocks. */
  #focused = 0
  #timer: ReturnType<typeof setTimeout> | undefined
  /** It sees each change that the page makes. This element drops the reports of its own changes. */
  #changes = new MutationObserver(() => {
    this.#words = new WeakMap()
    this.changed()
  })
  #sizes = new ResizeObserver(() =>
    requestAnimationFrame(() => {
      // Not in the report itself, because blocks change the size again, and the browser then reports a loop.
      const table = this.#table
      if (table && this.isConnected) this.#fit(table)
    }),
  )

  constructor() {
    super()
    const field = (name: string, label: string, control: HTMLElement) => {
      const [part, words] = [document.createElement('p'), document.createElement('label')]
      part.className = 'field'
      control.id = words.htmlFor = name
      control.part.add(name)
      words.textContent = label
      words.lang = 'en'
      part.append(words, control)
      return part
    }
    this.#search.type = 'search'
    this.#search.autocomplete = 'off'
    for (const [name, part] of Object.entries({
      tools: this.#tools,
      count: this.#count,
      download: this.#download,
      none: this.#none,
    })) {
      part.className = name
      part.part.add(name)
    }
    this.#box.className = 'box'
    this.#status.className = 'voice'
    this.#status.setAttribute('role', 'status')
    this.#clear.type = 'button'
    this.#clear.textContent = 'Show all rows'
    for (const part of [this.#clear, this.#count, this.#download]) part.lang = 'en'
    this.#none.append(this.#noneWords, this.#clear)
    this.#box.append(document.createElement('slot'))
    this.#tools.append(
      field('search', 'Find in this table', this.#search),
      field('sort', 'Sort by', this.#orders),
      this.#count,
      this.#download,
    )
    this.shadowRoot.append(this.#tools, this.#box, this.#none, this.#status)

    this.#box.addEventListener('scroll', () => this.#markScrolled())
    this.addEventListener('pointerdown', () => {
      this.#isPressed = true
      for (const end of ['pointerup', 'pointercancel'])
        addEventListener(
          end,
          () => {
            this.#isPressed = false
          },
          { once: true },
        )
    })
    this.addEventListener('focusin', (event) => this.#showWhole(event.target as Element))
    this.#search.addEventListener('input', () => this.#find())
    this.#clear.addEventListener('click', () => {
      this.#search.value = ''
      this.#find()
      this.#search.focus()
    })
    this.#orders.addEventListener('change', () => {
      const [column, direction] = this.#orders.value.split(' ')
      this.#sortBy(column ? Number(column) : undefined, direction === 'down')
    })
    this.addEventListener('click', (event) => {
      const button = (event.target as Element).closest('.ubc-sort')
      const table = this.#table
      if (!button || !table || !table.contains(button)) return
      const column = columnsOf(table).findIndex((each) => each?.heading === button.closest('th'))
      const isSame = this.#sort?.column === column
      this.#sortBy(!isSame ? column : this.#sort!.isDown ? undefined : column, isSame)
    })
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#words = new WeakMap() // off the page, it did not see the changes
    this.#watch()
    this.#sizes.observe(this)
  }

  disconnectedCallback(): void {
    this.#changes.disconnect()
    this.#sizes.disconnect()
    clearTimeout(this.#timer)
    clearTimeout(this.#waiting)
    this.#waiting = undefined
  }

  /**
   * The columns, from first to last: a list of `{ key, label }`. `key` is the name of the value in each row, and `label` is the heading.
   * Add `name: true` to the column that names its row, and `number: true` to a column of numbers.
   * Add `sort: "startsAt"` to sort a column by another value of the row, such as a date. Give each row that value, or `null` when it has none.
   */
  get columns(): TableColumn[] {
    return copyOf(this.#next.columns ?? this.#data?.columns ?? [])
  }
  set columns(value: TableColumn[]) {
    if (!isColumns(value)) {
      this.warn(
        'columns must be a list of { key: string, label: string }, each with its own key. A column can also have number: true, name: true and sort: string.',
      )
      return
    }
    this.#next.columns = copyOf(value)
    this.changed()
  }

  /** The rows, from top to bottom: a list of objects with a value for each column. A value is a string, a number, a boolean, a `Date` or `null`. Give all of them each time. Give each row its own `id`, so a person keeps their place when the rows change. */
  get rows(): TableRow[] {
    return copyOf(this.#next.rows ?? this.#data?.rows ?? [])
  }
  set rows(value: TableRow[]) {
    if (!Array.isArray(value) || !value.every(isObject)) {
      this.warn('rows must be a list of objects, such as { student: "Ada", grade: 5 }.')
      this.#isRefused = !this.#data?.rows.length
      this.changed()
      return
    }
    this.#next.rows = copyOf(value)
    this.changed()
  }

  get #table(): HTMLTableElement | null {
    return this.querySelector('table')
  }

  protected render(): void {
    if (this.#changes.takeRecords().length) this.#words = new WeakMap()
    const drawn = this.#draw()
    const table = this.#table
    this.#tools.hidden = this.#box.hidden = !table
    this.#none.hidden = true
    if (table) this.#improve(table, drawn)
    this.#changes.takeRecords()
  }

  /** Takes the good parts of what the app gave. Rows wait for their columns, and columns do not wait for good rows. */
  #takeData(): void {
    const { columns = this.#data?.columns, rows } = this.#next
    if (!columns) {
      if (rows)
        this.#waiting ??= setTimeout(() => {
          if (!this.#data) this.warn('has rows and no columns. Set columns too.')
        }, pause)
      return
    }
    if (!this.#next.columns && !rows) return
    this.#next = {}
    const before = this.#data
    // Old rows are good for new columns only when they have a value for each of them.
    const old =
      before && columns.every(({ key }) => before.columns.some((column) => column.key === key))
        ? before.rows
        : undefined
    const good = rows ?? old
    this.#isRefused = !good && this.#isRefused
    this.#hasRows = good !== undefined
    this.#data = { columns, rows: good ?? [], unclear: new Set() }
    this.#words = new WeakMap()
    this.#findWrong(this.#data)
  }

  /** Warns about each value that it cannot show or sort by: once for a column, with the first rows that have one. */
  #findWrong({ columns, rows, unclear }: Data): void {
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
        this.warn(
          `${what} ${kindOfWrong(wrong[0]![each])} in the column “${label}”, in ${wrong.slice(0, 5).map(nameOf).join(', ')}. ${each === key ? 'The cell is empty, and the' : 'The'} column does not sort. Give text, a number, true, false, a Date or null.`,
        )
      }
  }

  /** Puts the data of the app into the table. It returns the rows in the order of the data, or undefined when the app gave none. */
  #draw(): HTMLTableRowElement[] | undefined {
    this.#takeData()
    if (!this.#data) return undefined

    let table = this.#table
    if (!table) {
      table = document.createElement('table')
      this.append(table)
    }
    if (table !== this.#drawn || !table.tHead || !table.tBodies.length) {
      // The caption and the foot of the page stay.
      for (const part of [table.tHead, ...table.tBodies]) part?.remove()
      table.createTHead().insertRow()
      table.tHead!.after(document.createElement('tbody'))
      this.#drawn = table
    }
    const { columns, rows } = this.#data
    drawEach(
      table.tHead!.rows[0]!,
      columns,
      ({ key }) => key,
      () => Object.assign(document.createElement('th'), { scope: 'col' }),
      (heading, { label, number }) => {
        setText(heading.querySelector('.ubc-sort') ?? heading, label)
        setAttribute(heading, 'data-number', number ? '' : undefined)
      },
    )
    const name = columns.find((column) => column.name)
    const body = table.tBodies[0]!
    const lines = childrenFor(
      body,
      rows,
      (row, i) => String(row.id ?? (name && cellOf(row[name.key])) ?? i),
      () => document.createElement('tr'),
      (line, row) =>
        drawEach(
          line,
          columns,
          (column) => `${column.name ? 'th' : 'td'} ${column.key}`,
          (key) => {
            const cell = document.createElement(key.slice(0, 2)) as HTMLTableCellElement
            if (cell.localName === 'th') cell.scope = 'row'
            cell.append(document.createElement('bdi')) // words in Arabic or Hebrew keep their own direction
            return cell
          },
          (cell, { key, sort }) => {
            setText(cell.firstElementChild!, String(cellOf(row[key]) ?? ''))
            setLanguage(cell.firstElementChild!, typeof row[key] === 'boolean' ? 'en' : undefined) // Yes and No are our words
            const order = cellOf(row[sort ?? key])
            const isGiven = sort !== undefined && row[sort] !== undefined
            setAttribute(cell, 'data-sort', isGiven || typeof order === 'number' ? String(order ?? '') : undefined)
          },
        ),
    )
    body.append(...lines.filter((line) => line.parentElement !== body)) // they go to their place later, with the others
    return lines
  }

  /** `drawn` is the rows in the order of the data, when they come from the app. */
  #improve(table: HTMLTableElement, drawn: HTMLTableRowElement[] | undefined): void {
    complete(table)
    giveRoles(table)
    const columns = columnsOf(table)
    const isOnStage = this.closest('ubc-stage') !== null
    this.#isMerged = [...table.tBodies, table.tFoot].some((part) =>
      [...(part?.querySelectorAll<HTMLTableCellElement>('[rowspan]') ?? [])].some((cell) => cell.rowSpan !== 1),
    )
    const isMerged = this.#isMerged
    const wantsSort = this.isOn('sortable') && !isOnStage
    const wantsFilter = this.isOn('filter') && !isOnStage
    if (isMerged)
      this.warn(
        'has a body cell with rowspan, so it cannot sort, filter or show rows as blocks. Write the value in each row.',
      )
    // With no rows yet, the headings can still come from a script that is late.
    if (wantsSort && !columns.some(Boolean) && [...table.tBodies].some((body) => body.rows.length))
      this.warn('is sortable and has no headings. Put a row of <th> in a <thead>.')
    const grids = [...table.tBodies].map(gridOf)
    for (const grid of [...grids, ...(table.tFoot ? [gridOf(table.tFoot)] : [])])
      for (const [row, cells] of grid)
        for (const cell of row.cells) {
          const at = cells.indexOf(cell)
          const names = columns.slice(at, at + cell.colSpan).flatMap((column) => column?.label || [])
          // A cell over the whole row names the row. A cell in a foot that is over more than one column is "Total", or such.
          const hasNames =
            cell.colSpan === 1 ? !cell.matches('tfoot th') : row.cells.length > 1 && !cell.closest('tfoot')
          setAttribute(cell, 'data-ubc-label', (hasNames && names.join(', ')) || undefined)
          setAttribute(cell, 'data-number', columns[at]?.heading.hasAttribute('data-number') ? '' : undefined)
        }

    const inBodies = grids.flatMap((grid) => [...grid])
    const kinds = new Map(inBodies.map(([row]) => [row, drawn ? 'record' : kindOf(row, columns.length)]))
    const unclear = [...kinds].find(([row, kind]) => kind === 'unclear' && !row.hidden)?.[0]
    if (wantsSort && unclear)
      this.warn(
        `cannot tell whether “${wordsIn(unclear.cells[0]!)}” is a row with no values or the name of a group, so nobody can sort. Write <th scope="row"> for a row, or <th scope="rowgroup"> for a group.`,
      )
    const canSort = wantsSort && !isMerged && !unclear
    this.#records = new Set(dataRows(table).filter((row) => kinds.has(row) && kinds.get(row) !== 'group'))

    // The cells that stay in place while the table scrolls: the column that names the rows, with its heading and its foot.
    const isName = (cell: HTMLTableCellElement | undefined) => cell?.scope === 'row' && cell.colSpan === 1
    const scrolls = this.isOn('wide') && !isMerged && !isOnStage
    const rows = [table.tHead, ...table.tBodies, table.tFoot].flatMap((part) =>
      part && scrolls ? [...gridOf(part)] : [],
    )
    const nameAt = inBodies.find(([, cells]) => scrolls && cells.some(isName))?.[1].findIndex(isName) ?? -1
    // A cell over the whole table stays in view by its words. A cell over the names and some other columns would let the next one cover the names.
    const isWhole = (cell: HTMLTableCellElement) => cell.colSpan > 1 && cell.colSpan >= columns.length
    const canStay =
      nameAt >= 0 &&
      rows.every(([, cells]) => !cells[nameAt] || cells[nameAt]!.colSpan === 1 || isWhole(cells[nameAt]!))
    for (const cell of table.querySelectorAll('[data-ubc-name]')) if (!canStay) cell.removeAttribute('data-ubc-name')
    for (const [row, cells] of rows)
      for (const cell of row.cells) {
        cell.toggleAttribute('data-ubc-name', canStay && cell === cells[nameAt] && cell.colSpan === 1)
        if (canStay && isWhole(cell) && !cell.querySelector(':scope > .ubc-stay'))
          wrap(cell, Object.assign(document.createElement('span'), { className: 'ubc-stay' }))
      }

    const firsts = [...table.tBodies].map((body, i) => this.#firstOrder(body, i === 0 ? drawn : undefined))
    const cellsOf = new Map(inBodies)
    const records = firsts
      .flat()
      .filter((row) => this.#records.has(row))
      .map((row): [HTMLTableRowElement, HTMLTableCellElement[]] => [row, cellsOf.get(row)!])
    const orders = columns.map((column, at) =>
      canSort &&
      column &&
      column.label &&
      column.heading.colSpan === 1 &&
      !column.heading.querySelector('a, input, select, button:not(.ubc-sort)')
        ? this.#orderOf(at, column, records)
        : undefined,
    )
    const keys = this.#data?.columns.map(({ key }) => key)
    if (!keys) this.#leaveOutTwins(columns, orders)
    const wasSorted = this.#sort !== undefined
    // The page can change its columns, so the sort goes with the key of the column, or with the words of its heading.
    const [at, ...others] = columns.flatMap((column, at) =>
      this.#sort && (keys ? keys[at] === this.#sort.key : column?.label === this.#sort.label) && orders[at] ? at : [],
    )
    this.#sort = this.#sort && at !== undefined && !others.length ? { ...this.#sort, column: at } : undefined
    if (wasSorted && !this.#sort) setWords(this.#status, [firstOrder])
    const focused = document.activeElement
    const hadOrders = this.shadowRoot.activeElement === this.#orders
    columns.forEach((column, at) => {
      if (!column) return
      const button = column.heading.querySelector('.ubc-sort')
      if (orders[at] && !button)
        wrap(column.heading, Object.assign(document.createElement('button'), { type: 'button', className: 'ubc-sort' }))
      else if (!orders[at] && button) button.replaceWith(...button.childNodes)
      setAttribute(
        column.heading,
        'aria-sort',
        this.#sort?.column !== at ? undefined : this.#sort.isDown ? 'descending' : 'ascending',
      )
    })
    this.#drawOrders(columns, orders)

    const compare = this.#sort && this.#compare(orders[this.#sort.column]!, this.#sort.isDown)
    for (const [i, body] of [...table.tBodies].entries()) {
      const first = firsts[i]!
      this.#first.set(body, first)
      arrange(body, compare ? sortGroups(first, this.#records, compare) : first)
    }
    this.#wasSorted = this.#sort !== undefined

    this.#filterRows(table, wantsFilter && !isMerged)
    this.#search.parentElement!.hidden = !wantsFilter || isMerged
    this.#drawLink(isOnStage)
    this.#needs = 0
    this.#fit(table)
    if (hadOrders ? this.#orders.disabled : focused?.matches('.ubc-sort') && !focused.isConnected)
      this.#keepFocus(table)
    this.#sizes.observe(table)
    const size = `${table.hasAttribute('data-ubc-stacked')} ${table.textContent}`
    if (size !== this.#size) this.send('ubc-refit', null)
    this.#size = size
  }

  /** In the HTML only the words of a heading say which column a person sorted. So two columns with the same words do not sort. */
  #leaveOutTwins(columns: (Column | undefined)[], orders: unknown[]): void {
    const labels = columns.map((column, at) => (orders[at] ? column!.label : undefined))
    labels.forEach((label, at) => {
      if (label === undefined || labels.indexOf(label) === labels.lastIndexOf(label)) return
      orders[at] = undefined
      this.warn(`has more than one column with the heading “${label}”, so none of them sorts. Give each its own words.`)
    })
  }

  /** What had the focus is gone, so the focus goes to another control of this table, or to the table itself. */
  #keepFocus(table: HTMLTableElement): void {
    const control = [table.querySelector<HTMLElement>('.ubc-sort'), this.#search].find(
      (each) => each?.getClientRects().length,
    )
    if (!control && !table.hasAttribute('tabindex')) {
      table.tabIndex = -1
      table.addEventListener('blur', () => table.removeAttribute('tabindex'), { once: true })
    }
    ;(control ?? table).focus()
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
  #orderOf(
    at: number,
    { heading, label }: Column,
    records: [HTMLTableRowElement, HTMLTableCellElement[]][],
  ): Map<HTMLTableRowElement, Value> | undefined {
    const { key, sort } = this.#data?.columns[at] ?? {}
    if (key !== undefined && this.#data!.unclear.has(key)) return undefined // there was a warning already
    if (sort !== undefined && records.length && !this.#data!.rows.some((row) => row[sort] !== undefined)) {
      this.warn(
        `does not sort the column “${label}”, because no row has a value with the key “${sort}”. Correct sort: "${sort}" in the column, or add the value to each row.`,
      )
      return undefined
    }
    const cells = records.map(([, cells]) => {
      const cell = cells[at]
      if (!cell) return { words: '', order: undefined }
      const words = wordsIn(cell)
      // The buttons of a menu are its actions. They say nothing about the row, and nor does a named part around the menu.
      const control = [...cell.querySelectorAll(words ? controls : `${controls}, ${signs}`)].find(
        (part) => !part.querySelector('ubc-menu') && !cell.contains(part.closest('[hidden], ubc-menu')),
      )
      return { words, order: cell.dataset.sort, control: control?.localName, isBroken: isBroken(cell) }
    })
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
    if (!values) this.warn(`does not sort the column “${label}”, because the order of ${which} is not certain. ${help}`)
    else if (reasons.length)
      this.warn(`cannot read ${which} as numbers in the column “${label}”, so they sort last. ${help}`)
    return values && new Map(records.map(([row], i) => [row, values[i]]))
  }

  #compare(
    values: Map<HTMLTableRowElement, Value>,
    isDown: boolean,
  ): (a: HTMLTableRowElement, b: HTMLTableRowElement) => number {
    const words = this.#collator()
    // Both ways, numbers are first, then what is not a number in a column of numbers, then empty cells.
    const kind = (value: Value) => ['number', 'string', 'undefined'].indexOf(typeof value)
    return (rowA, rowB) => {
      const [a, b] = [values.get(rowA), values.get(rowB)]
      if (kind(a) !== kind(b)) return kind(a) - kind(b)
      return (
        (typeof a === 'number' ? a - (b as number) : a === undefined ? 0 : words.compare(a, b as string)) *
        (isDown ? -1 : 1)
      )
    }
  }

  /** The order of words in the language of the page. "Week 2" is before "Week 10". */
  #collator(): Intl.Collator {
    try {
      return new Intl.Collator(languageOf(this) || undefined, { numeric: true })
    } catch {
      return new Intl.Collator(undefined, { numeric: true }) // the page has a language that is not one
    }
  }

  #sortBy(column: number | undefined, isDown: boolean): void {
    const label = column === undefined ? '' : columnsOf(this.#table!)[column]!.label
    this.#sort = column === undefined ? undefined : { column, isDown, label, key: this.#data?.columns[column]?.key }
    this.render()
    setWords(
      this.#status,
      this.#sort ? ['Sorted by ', { theirs: label }, isDown ? ', descending' : ', ascending'] : [firstOrder],
    )
  }

  #drawOrders(columns: (Column | undefined)[], canSortBy: unknown[]): void {
    const orders = [{ value: '', words: 'First order' }]
    columns.forEach((column, at) => {
      if (canSortBy[at])
        orders.push(
          { value: `${at} up`, words: `${column!.label}, ascending` },
          { value: `${at} down`, words: `${column!.label}, descending` },
        )
    })
    drawEach(
      this.#orders,
      orders,
      ({ value }) => value,
      (value) => Object.assign(document.createElement('option'), { value, ...(!value && { lang: 'en' }) }),
      (option, { words }) => setText(option, words),
    )
    this.#orders.value = this.#sort ? `${this.#sort.column} ${this.#sort.isDown ? 'down' : 'up'}` : ''
    this.#orders.disabled = orders.length === 1
  }

  /** The page can change its table just before this element reads it. */
  #seeChanges(): void {
    if (!this.#changes.takeRecords().length) return
    this.#words = new WeakMap()
    this.changed()
  }

  /** A person typed in the search box. */
  #find(): void {
    const table = this.#table
    if (!table) return
    this.#seeChanges()
    this.#filterRows(table, true)
    this.#changes.takeRecords()
    clearTimeout(this.#timer)
    setWords(this.#status, []) // so the same words are new words
    this.#timer = setTimeout(
      () => setWords(this.#status, this.#none.hidden ? [this.#count.textContent!] : this.#whyNone),
      pause,
    )
  }

  /** Marks the rows that do not match. A row that the page hid is not a row for this. */
  #filterRows(table: HTMLTableElement, isOn: boolean): void {
    const typed = this.#search.value.trim().replace(/\s+/g, ' ')
    const query = isOn ? fold(typed) : ''
    const rows = [...table.rows].filter((row) => this.#records.has(row)) // from top to bottom: in another order, Safari takes 2 s for 500 rows
    let shown = 0
    // All the words first: wordsIn reads styles, and a browser finds those again after each change.
    for (const row of query ? rows : [])
      if (!this.#words.has(row))
        this.#words.set(
          row,
          [...row.cells].filter((cell) => !cell.hidden).map((cell) => fold(wordsIn(cell))),
        )
    for (const row of rows) {
      const isShown = !query || this.#words.get(row)!.some((each) => each.includes(query))
      if (isShown) shown++
      row.toggleAttribute('data-ubc-filtered', !isShown)
    }
    // As blocks there are no headings, so with no rows a screen reader would find an empty table.
    this.#box.classList.toggle('empty', shown === 0)
    this.#count.hidden = !isOn || !rows.length
    setText(this.#count, query ? `${shown.toLocaleString('en')} of ${countOf(rows.length)}` : countOf(rows.length))
    const isWaiting = !rows.length && !this.#hasRows && !this.#isRefused
    this.#none.hidden = shown > 0 || isWaiting
    this.#clear.hidden = !rows.length
    this.#whyNone = rows.length
      ? ['No row has “', { theirs: typed }, '”.']
      : [this.#isRefused ? 'We could not show the rows.' : 'There are no rows yet.']
    setWords(this.#noneWords, this.#whyNone)
  }

  #drawLink(isOnStage: boolean): void {
    const address = this.getAttribute('download')?.trim()
    const url = address && URL.canParse(address, document.baseURI) ? new URL(address, document.baseURI) : null
    const isAddress = url !== null && /^https?:$/.test(url.protocol)
    if (address !== undefined && !isAddress) this.warn('has a download that is not an address, such as "/results.csv".')
    this.#download.hidden = !isAddress || isOnStage
    if (!isAddress) return
    setAttribute(this.#download, 'href', address!)
    const kind = /\.(\w{2,5})$/.exec(url.pathname)?.[1]
    setText(this.#download, `Download all rows${kind ? ` (${kind.toUpperCase()})` : ''}`)
  }

  /** Shows each row as a block when the table has too little space for its columns. */
  #fit(table: HTMLTableElement): void {
    const space = this.clientWidth
    if (!space) return // it is hidden
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    const scrolls = this.isOn('wide') || this.#isMerged
    const hadFocus = table.contains(document.activeElement)
      ? columnsOf(table).findIndex((column) => column?.heading.querySelector('.ubc-sort') === document.activeElement)
      : -1
    const hadOrders = this.shadowRoot.activeElement === this.#orders
    let isStacked = !scrolls && space < Math.max(narrow * rem, this.#needs)
    table.toggleAttribute('data-ubc-stacked', isStacked)
    if (!scrolls && !isStacked && table.offsetWidth > space + 1 && !this.closest('ubc-stage')) {
      this.#needs = table.offsetWidth
      isStacked = true
      table.toggleAttribute('data-ubc-stacked', true)
    }
    this.#tools.classList.toggle('stacked', isStacked)
    this.#box.classList.toggle('scrolls', scrolls)
    table.toggleAttribute('data-ubc-scrolls', scrolls)
    this.#orders.parentElement!.hidden = !isStacked || this.#orders.disabled
    this.#tools.hidden = [...this.#tools.children].every((part) => (part as HTMLElement).hidden)

    // The buttons and the list do the same, so the focus goes from one to the other.
    if (hadFocus >= 0 && isStacked) {
      this.#focused = hadFocus
      this.#orders.focus()
    } else if (hadOrders && !isStacked) {
      const button =
        columnsOf(table)[this.#sort?.column ?? this.#focused]?.heading.querySelector<HTMLElement>('.ubc-sort')
      if (button) button.focus()
      else this.#keepFocus(table)
    }

    // Only a box that scrolls is a stop for the keyboard.
    this.#box.style.setProperty('--ubc-table-box-size', `${this.#box.clientWidth}px`)
    const nameCell = table.querySelector<HTMLElement>('[data-ubc-name]')
    const most = this.#box.clientWidth * nameShare
    const least = nameCell ? parseFloat(getComputedStyle(nameCell).fontSize) * nameLetters : 0
    if (nameCell) this.#box.style.setProperty('--ubc-table-name-size', `${Math.max(most, least)}px`)
    const isWide = scrolls && this.#box.scrollWidth > this.#box.clientWidth + 1
    const name = this.getAttribute('aria-label') ?? (table.caption && wordsIn(table.caption))
    const stays = isWide && nameCell !== null && least <= most
    table.toggleAttribute('data-ubc-stays', stays)
    this.#box.style.scrollPaddingInline = `${(stays ? nameCell.offsetWidth : 0) + ringRoom}px ${ringRoom}px`
    this.#markScrolled()
    setAttribute(this.#box, 'tabindex', isWide ? '0' : undefined)
    setAttribute(this.#box, 'role', isWide ? 'region' : undefined)
    setAttribute(this.#box, 'aria-label', isWide ? name || 'Table' : undefined)
    this.#changes.takeRecords()
  }

  /** A browser does not scroll to a link that gets the focus when a part of it shows already. This shows all of it, with its ring, beside the names. */
  #showWhole(focused: Element): void {
    // Not for a mouse: what it presses would move away under it.
    if (
      this.#isPressed ||
      !this.#box.hasAttribute('tabindex') ||
      focused.closest('[data-ubc-name]') ||
      !focused.closest('td, th')
    )
      return
    focused.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
  }

  /** Shows that there are columns under the names. */
  #markScrolled(): void {
    const table = this.#table
    table?.toggleAttribute(
      'data-ubc-scrolled',
      table.hasAttribute('data-ubc-stays') && Math.abs(this.#box.scrollLeft) > 1,
    )
  }

  #watch(): void {
    this.#changes.observe(this, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: ['hidden', 'data-sort', 'data-number', 'scope', 'rowspan', 'colspan'],
    })
  }
}
