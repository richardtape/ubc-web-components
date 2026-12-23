import { UbcElement, arrange, childrenFor, drawEach, setText } from '../base.ts'
import { dataRows, numberIn, wordsIn } from '../table.ts'

export type TableColumn = { key: string; label: string; number?: boolean; name?: boolean; sort?: string }
export type TableRow = Record<string, string | number | null | undefined>
type Data = { columns: TableColumn[]; rows: TableRow[] }
type Sort = { column: number; isDown: boolean }

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isOptional = (value: unknown, type: string) => value === undefined || typeof value === type
const isColumns = (value: unknown): value is TableColumn[] =>
  Array.isArray(value) && new Set(value.map((each) => each?.key)).size === value.length && value.every((each) => isObject(each)
    && typeof each.key === 'string' && typeof each.label === 'string' && isOptional(each.number, 'boolean') && isOptional(each.name, 'boolean') && isOptional(each.sort, 'string'))
const isValue = (value: unknown) => value === undefined || value === null || typeof value === 'string' || Number.isFinite(value)
const copyOf = <T extends object>(list: T[]): T[] => list.map((each) => ({ ...each }))

/** A table narrower than this, in rem, shows each row as a block. */
const narrow = 30
/** How long a person stops typing before a screen reader hears the number of rows, in ms. */
const pause = 1000

/** Without capital letters and accents, so "jose" finds "José". */
const fold = (words: string) => words.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const countOf = (rows: number) => `${rows.toLocaleString('en')} ${rows === 1 ? 'row' : 'rows'}`

/** The heading of each column: the lowest one, when a table has more than one row of headings. */
function headingsOf(table: HTMLTableElement): HTMLTableCellElement[] {
  const headings: HTMLTableCellElement[] = []
  const taken: number[] = [] // how many more rows a merged cell takes, for each column
  for (const row of table.tHead?.rows ?? []) {
    let at = 0
    for (const cell of row.cells) {
      while (taken[at]) at++
      for (let i = 0; i < cell.colSpan; i++, at++) {
        if (cell.localName === 'th') headings[at] = cell
        taken[at] = cell.rowSpan
      }
    }
    for (let i = 0; i < taken.length; i++) taken[i] = Math.max(0, (taken[i] ?? 0) - 1)
  }
  return headings
}

/** The cells of a row, by column. A merged cell is at its first column. */
function cellsOf(row: HTMLTableRowElement): HTMLTableCellElement[] {
  const cells: HTMLTableCellElement[] = []
  let at = 0
  for (const cell of row.cells) {
    cells[at] = cell
    at += cell.colSpan
  }
  return cells
}

/** What a cell is in the order of its column. A dash is an empty cell. */
function valueOf(cell: HTMLTableCellElement | undefined): string | number | undefined {
  if (!cell) return undefined
  const words = cell.dataset.sort?.trim() ?? wordsIn(cell)
  return /^[-–—]?$/.test(words) ? undefined : numberIn(words) ?? words
}

/** Sets an attribute only when it is new, so the page and a screen reader see no change that is not one. */
function setAttribute(part: Element, name: string, value: string | undefined): void {
  if (value === undefined) part.removeAttribute(name)
  else if (part.getAttribute(name) !== value) part.setAttribute(name, value)
}

/** A row as a block is not a table for a browser, so each part says what it is. A role that the page gave stays. */
function giveRoles(table: HTMLTableElement): void {
  const give = (part: Element, role: string) => { if (!part.hasAttribute('role')) part.setAttribute('role', role) }
  give(table, 'table')
  for (const part of [table.tHead, ...table.tBodies, table.tFoot]) if (part) give(part, 'rowgroup')
  for (const row of table.rows) {
    give(row, 'row')
    for (const cell of row.cells) give(cell, cell.localName === 'td' ? 'cell' : cell.scope.startsWith('col') ? 'columnheader' : 'rowheader')
  }
}

/** Gives a table the parts that its author can forget: a head for its headings, and the scope of each heading. */
function complete(table: HTMLTableElement): void {
  if (!table.tHead) {
    const rows = [...table.tBodies[0]?.rows ?? []]
    const first = rows.findIndex((row) => row.querySelector('td') || !row.cells.length)
    const headings = first === -1 ? rows : rows.slice(0, first)
    if (headings.length) table.createTHead().append(...headings)
  }
  for (const heading of table.querySelectorAll<HTMLTableCellElement>('th:not([scope])'))
    heading.scope = !heading.closest('thead') ? 'row' : heading.colSpan > 1 ? 'colgroup' : 'col'
}

/**
 * A table that people can sort, filter and read on a phone. It improves the table inside it, or draws one from `columns` and `rows`.
 *
 * Use the table inside it when the server writes the rows, or when a cell has a link or a button. That table shows without the script too.
 * Use `columns` and `rows` when a script has the data. Put `<table><caption>Bookings</caption></table>` inside to give that table a name.
 *
 * When the table has little space, each row shows as a block, and each cell shows the name of its column.
 *
 * A cell sorts by its words. Numbers sort as numbers, and an empty cell is always last. When the words are not the order,
 * such as a date, put the order in `data-sort`: `<td data-sort="2026-01-09">January 9</td>`.
 * Put `data-number` on the heading of a column of numbers to put the numbers at the end of their cells.
 *
 * On a `<ubc-stage>` it shows the table alone, because nobody can press a control on a projector.
 * @element ubc-table
 * @attr {boolean} sortable - Each heading sorts its column. A third press gives the first order again.
 * @attr {boolean} filter - A search box finds the rows that have the words in one of their cells.
 * @attr {string} download - The address of a file with the table, such as "/results.csv". The server makes the file.
 * @attr {boolean} scroll - The table keeps its columns in a small space, and scrolls sideways. Use it for a table that people compare across many columns.
 * @fires ubc-refit - The table needs more or less space than before. `<ubc-stage>` uses this.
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
  static observedAttributes = ['sortable', 'filter', 'download', 'scroll']
  // The table belongs to the page, so theme.css styles it, and the sort buttons in it.
  static styles = `
    :host { display: flex; flex-direction: column; min-inline-size: 0; margin-block-end: var(--ubc-space-4) }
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
    .count, a { display: flex; align-items: center; min-block-size: var(--ubc-control-height, 3rem) }
    .count { color: var(--ubc-color-muted); font-variant-numeric: tabular-nums }
    a { margin-inline-start: auto; color: var(--ubc-color-action); text-underline-offset: 0.2em }
    a:hover { text-decoration-thickness: 2px }
    .none { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ubc-space-2) var(--ubc-space-3); padding-block: var(--ubc-space-3); overflow-wrap: anywhere }
    .none span { min-inline-size: 0 }
    button {
      min-block-size: var(--ubc-control-height, 3rem);
      padding: var(--ubc-space-2) 1.375rem;
      border: var(--ubc-control-edge-width, 2px) solid var(--ubc-control-edge, var(--ubc-color-control));
      border-radius: var(--ubc-control-radius, var(--ubc-radius));
      background: transparent;
      color: var(--ubc-button-quiet-text, var(--ubc-color-text));
      font: inherit;
      font-weight: var(--ubc-button-weight, 700);
      cursor: pointer;
    }
    button:hover { border-color: var(--ubc-color-text) }
    :host([scroll]) .box { overflow-x: auto }
    .status { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap }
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
  #clear = document.createElement('button')
  #status = document.createElement('p')

  /** The data in the table now, and the data that the app gave since the last drawing. */
  #data: Data | undefined
  #next: Partial<Data> = {}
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
  #timer: ReturnType<typeof setTimeout> | undefined
  /** It sees each change that the page makes. This element drops the reports of its own changes. */
  #changes = new MutationObserver(() => {
    this.#words = new WeakMap()
    this.changed()
  })
  #sizes = new ResizeObserver(() => {
    const table = this.#table
    if (table) this.#fit(table)
  })

  constructor() {
    super()
    const field = (name: string, label: string, control: HTMLElement) => {
      const [part, words] = [document.createElement('p'), document.createElement('label')]
      part.className = 'field'
      control.id = words.htmlFor = name
      control.part.add(name)
      words.textContent = label
      part.append(words, control)
      return part
    }
    this.#search.type = 'search'
    this.#search.autocomplete = 'off'
    for (const [name, part] of Object.entries({ tools: this.#tools, count: this.#count, download: this.#download, none: this.#none })) {
      part.className = name
      part.part.add(name)
    }
    this.#box.className = 'box'
    this.#status.className = 'status'
    this.#status.setAttribute('role', 'status')
    this.#clear.type = 'button'
    this.#clear.textContent = 'Show all rows'
    this.#none.append(this.#noneWords, this.#clear)
    this.#box.append(document.createElement('slot'))
    this.#tools.append(field('search', 'Find in this table', this.#search), field('sort', 'Sort by', this.#orders), this.#count, this.#download)
    this.shadowRoot.append(this.#tools, this.#box, this.#none, this.#status)

    this.#search.addEventListener('input', () => this.#find())
    this.#clear.addEventListener('click', () => {
      this.#search.value = ''
      this.#find()
      this.#search.focus()
    })
    this.#orders.addEventListener('change', () => {
      const [column, direction] = this.#orders.value.split(' ')
      this.#sortBy(column ? { column: Number(column), isDown: direction === 'down' } : undefined)
    })
    this.addEventListener('click', (event) => {
      const button = (event.target as Element).closest('.ubc-sort')
      const table = this.#table
      if (!button || !table || !table.contains(button)) return
      const column = headingsOf(table).indexOf(button.closest('th')!)
      const isSame = this.#sort?.column === column
      this.#sortBy(!isSame ? { column, isDown: false } : this.#sort!.isDown ? undefined : { column, isDown: true })
    })
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#watch()
    this.#sizes.observe(this)
  }

  disconnectedCallback(): void {
    this.#changes.disconnect()
    this.#sizes.disconnect()
    clearTimeout(this.#timer)
  }

  /**
   * The columns, from first to last: a list of `{ key, label }`. `key` is the name of the value in each row, and `label` is the heading.
   * Add `name: true` to the column that names its row, `number: true` to a column of numbers, and
   * `sort: "startsAt"` to sort a column by another value of the row, such as a date.
   */
  get columns(): TableColumn[] { return copyOf(this.#next.columns ?? this.#data?.columns ?? []) }
  set columns(value: TableColumn[]) {
    if (!isColumns(value)) {
      this.warn('columns must be a list of { key: string, label: string }, each with its own key. A column can also have number: true, name: true and sort: string.')
      return
    }
    this.#next.columns = copyOf(value)
    this.changed()
  }

  /** The rows, from top to bottom: a list of objects with a string or a number for each column. Give all of them each time. Give each row its own `id`, so a person keeps their place when the rows change. */
  get rows(): TableRow[] { return copyOf(this.#next.rows ?? this.#data?.rows ?? []) }
  set rows(value: TableRow[]) {
    if (!Array.isArray(value) || !value.every(isObject)) {
      this.warn('rows must be a list of objects, such as { student: "Ada", grade: 5 }.')
      return
    }
    this.#next.rows = copyOf(value)
    this.changed()
  }

  get #table(): HTMLTableElement | null { return this.querySelector('table') }

  protected render(): void {
    if (this.#changes.takeRecords().length) this.#words = new WeakMap()
    const drawn = this.#draw()
    const table = this.#table
    this.#tools.hidden = this.#box.hidden = !table
    this.#none.hidden = true
    if (table) this.#improve(table, drawn)
    this.#changes.takeRecords()
  }

  /** Puts the data of the app into the table. It returns the rows in the order of the data, or undefined when the app gave none. */
  #draw(): HTMLTableRowElement[] | undefined {
    const next = { ...this.#data, ...this.#next }
    const isNew = Boolean(this.#next.columns || this.#next.rows)
    this.#next = {}
    if (isNew) {
      if (!next.columns) this.warn('has rows and no columns. Set columns too.')
      else {
        const data = { columns: next.columns, rows: next.rows ?? [] }
        const keys = data.columns.flatMap(({ key, sort }) => (sort === undefined ? [key] : [key, sort]))
        if (data.rows.every((row) => keys.every((key) => isValue(row[key])))) {
          const sorted = this.#sort && this.#data?.columns[this.#sort.column]?.key
          if (sorted !== undefined) {
            const column = data.columns.findIndex(({ key }) => key === sorted)
            this.#sort = column < 0 ? undefined : { ...this.#sort!, column }
          }
          this.#data = data
          this.#words = new WeakMap()
        } else this.warn('rows has a value that is not a string or a number. The table did not change.')
      }
    }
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
    drawEach(table.tHead!.rows[0]!, columns, ({ key }) => key, () => Object.assign(document.createElement('th'), { scope: 'col' }), (heading, { label, number }) => {
      setText(heading.querySelector('.ubc-sort') ?? heading, label)
      setAttribute(heading, 'data-number', number ? '' : undefined)
    })
    const name = columns.find((column) => column.name)
    const body = table.tBodies[0]!
    const lines = childrenFor(body, rows, (row, i) => String(row.id ?? (name && row[name.key]) ?? i), () => document.createElement('tr'), (line, row) =>
      drawEach(line, columns, (column) => `${column.name ? 'th' : 'td'} ${column.key}`, (key) => {
        const cell = document.createElement(key.slice(0, 2)) as HTMLTableCellElement
        if (cell.localName === 'th') cell.scope = 'row'
        cell.append(document.createElement('bdi')) // words in Arabic or Hebrew keep their own direction
        return cell
      }, (cell, { key, sort }) => {
        setText(cell.firstElementChild!, String(row[key] ?? ''))
        setAttribute(cell, 'data-sort', sort === undefined ? undefined : String(row[sort] ?? ''))
      }))
    body.append(...lines.filter((line) => line.parentElement !== body)) // they go to their place later, with the others
    return lines
  }

  /** `drawn` is the rows in the order of the data, when they come from the app. */
  #improve(table: HTMLTableElement, drawn: HTMLTableRowElement[] | undefined): void {
    complete(table)
    giveRoles(table)
    const headings = headingsOf(table)
    const labels = headings.map(wordsIn)
    const isOnStage = this.closest('ubc-stage') !== null
    const isMerged = [...table.tBodies].some((body) => body.querySelector('[rowspan]:not([rowspan="1"])'))
    const wantsSort = this.hasAttribute('sortable') && !isOnStage
    const wantsFilter = this.hasAttribute('filter') && !isOnStage
    if (isMerged && (wantsSort || wantsFilter)) this.warn('has a cell with rowspan, so it cannot sort or filter. Write the value in each row.')
    if (wantsSort && !headings.length) this.warn('is sortable and has no headings. Put a row of <th> in a <thead>.')
    const canSort = wantsSort && !isMerged

    for (const row of table.rows)
      for (const [at, cell] of cellsOf(row).entries()) {
        if (!cell || cell.closest('thead')) continue
        setAttribute(cell, 'data-ubc-label', cell.colSpan === 1 && labels[at] && !cell.matches('tfoot th') ? labels[at] : undefined)
        setAttribute(cell, 'data-number', headings[at]?.hasAttribute('data-number') ? '' : undefined)
      }

    const canSortBy = headings.map((heading, at) => canSort && heading.colSpan === 1 && labels[at] !== '' && !heading.querySelector('a, input, select, button:not(.ubc-sort)'))
    if (this.#sort && !canSortBy[this.#sort.column]) this.#sort = undefined
    headings.forEach((heading, at) => {
      const button = heading.querySelector('.ubc-sort')
      if (canSortBy[at] && !button) {
        const button = Object.assign(document.createElement('button'), { type: 'button', className: 'ubc-sort' })
        button.append(...heading.childNodes)
        heading.append(button)
      } else if (!canSortBy[at] && button) button.replaceWith(...button.childNodes)
      setAttribute(heading, 'aria-sort', this.#sort?.column !== at ? undefined : this.#sort.isDown ? 'descending' : 'ascending')
    })
    this.#drawOrders(labels, canSortBy)

    const data = new Set(dataRows(table))
    for (const body of table.tBodies) {
      const first = this.#firstOrder(body, drawn && body === table.tBodies[0] ? drawn : undefined)
      this.#first.set(body, first)
      const sorted = this.#sorted(first.filter((row) => data.has(row)))
      // A row that is not data, such as the name of a group, keeps its place.
      arrange(body, first.map((row) => (data.has(row) ? sorted.shift()! : row)))
    }
    this.#wasSorted = this.#sort !== undefined

    this.#filterRows(table, wantsFilter && !isMerged)
    this.#search.parentElement!.hidden = !wantsFilter || isMerged
    this.#drawLink(isOnStage)
    this.#needs = 0
    this.#fit(table)
    this.#sizes.observe(table)
    const size = `${table.hasAttribute('data-ubc-stacked')} ${table.textContent}`
    if (size !== this.#size) this.send('ubc-refit', null)
    this.#size = size
  }

  /** The rows in the order of the page or of the data. While a person sorts, the page can still add rows and remove rows. */
  #firstOrder(body: HTMLTableSectionElement, drawn: HTMLTableRowElement[] | undefined): HTMLTableRowElement[] {
    if (drawn) return drawn
    const now = [...body.rows]
    const before = this.#wasSorted ? this.#first.get(body) : undefined
    if (!before) return now
    const known = new Set(before)
    const order = before.filter((row) => row.parentElement === body)
    const last = now.findLastIndex((row) => known.has(row))
    now.forEach((row, at) => {
      if (known.has(row)) return
      // A row that the page adds at the end is last in the first order too. Another one goes after the row above it.
      if (at > last) order.push(row)
      else order.splice(at === 0 ? 0 : order.indexOf(now[at - 1]!) + 1, 0, row)
    })
    return order
  }

  #sorted(rows: HTMLTableRowElement[]): HTMLTableRowElement[] {
    if (!this.#sort) return rows
    const { column, isDown } = this.#sort
    const words = this.#collator()
    const compare = (a: string | number, b: string | number) =>
      typeof a === 'number' ? (typeof b === 'number' ? a - b : -1) : typeof b === 'number' ? 1 : words.compare(a, b)
    return rows
      .map((row) => ({ row, value: valueOf(cellsOf(row)[column]) }))
      .sort((a, b) => a.value === undefined || b.value === undefined
        ? Number(a.value === undefined) - Number(b.value === undefined)
        : compare(a.value, b.value) * (isDown ? -1 : 1))
      .map(({ row }) => row)
  }

  /** The order of words in the language of the page. "Week 2" is before "Week 10". */
  #collator(): Intl.Collator {
    const language = this.closest<HTMLElement>('[lang]')?.lang || undefined
    try {
      return new Intl.Collator(language, { numeric: true })
    } catch {
      return new Intl.Collator(undefined, { numeric: true }) // the page has a language that is not one
    }
  }

  #sortBy(sort: Sort | undefined): void {
    this.#sort = sort
    this.render()
    const table = this.#table
    const heading = sort && table && headingsOf(table)[sort.column]
    setText(this.#status, heading ? `Sorted by ${wordsIn(heading)}, ${sort.isDown ? 'descending' : 'ascending'}` : 'Rows are in their first order')
  }

  #drawOrders(labels: string[], canSortBy: boolean[]): void {
    const orders = [{ value: '', words: 'First order' }]
    labels.forEach((label, at) => {
      if (canSortBy[at]) orders.push({ value: `${at} up`, words: `${label}, ascending` }, { value: `${at} down`, words: `${label}, descending` })
    })
    drawEach(this.#orders, orders, ({ value }) => value, (value) => Object.assign(document.createElement('option'), { value }), (option, { words }) => setText(option, words))
    this.#orders.value = this.#sort ? `${this.#sort.column} ${this.#sort.isDown ? 'down' : 'up'}` : ''
    this.#orders.disabled = orders.length === 1
  }

  /** A person typed in the search box. */
  #find(): void {
    const table = this.#table
    if (!table) return
    this.#filterRows(table, true)
    this.#changes.takeRecords()
    clearTimeout(this.#timer)
    this.#timer = setTimeout(() => setText(this.#status, this.#none.hidden ? this.#count.textContent! : this.#noneWords.textContent!), pause)
  }

  /** Marks the rows that do not match. A row that the page hid is not a row for this. */
  #filterRows(table: HTMLTableElement, isOn: boolean): void {
    const typed = this.#search.value.trim().replace(/\s+/g, ' ')
    const query = isOn ? fold(typed) : ''
    const rows = dataRows(table)
    let shown = 0
    for (const row of rows) {
      let words = this.#words.get(row)
      if (query && !words) this.#words.set(row, words = [...row.cells].filter((cell) => !cell.hidden).map((cell) => fold(wordsIn(cell))))
      const isShown = !query || words!.some((each) => each.includes(query))
      if (isShown) shown++
      row.toggleAttribute('data-ubc-filtered', !isShown)
    }
    // As blocks there are no headings, so with no rows a screen reader would find an empty table.
    this.#box.classList.toggle('empty', shown === 0)
    this.#count.hidden = !isOn || !rows.length
    setText(this.#count, query ? `${shown.toLocaleString('en')} of ${countOf(rows.length)}` : countOf(rows.length))
    this.#none.hidden = shown > 0
    this.#clear.hidden = !rows.length
    setText(this.#noneWords, rows.length ? `No row has “${typed}”.` : 'There are no rows yet.')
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
    const scrolls = this.hasAttribute('scroll')
    let isStacked = !scrolls && space < Math.max(narrow * rem, this.#needs)
    table.toggleAttribute('data-ubc-stacked', isStacked)
    if (!scrolls && !isStacked && table.offsetWidth > space + 1 && !this.closest('ubc-stage')) {
      this.#needs = table.offsetWidth
      isStacked = true
      table.toggleAttribute('data-ubc-stacked', true)
    }
    this.#tools.classList.toggle('stacked', isStacked)
    this.#orders.parentElement!.hidden = !isStacked || this.#orders.disabled
    this.#tools.hidden = [...this.#tools.children].every((part) => (part as HTMLElement).hidden)

    // Only a box that scrolls is a stop for the keyboard.
    const isWide = scrolls && this.#box.scrollWidth > this.#box.clientWidth + 1
    const name = this.getAttribute('aria-label') ?? (table.caption && wordsIn(table.caption))
    setAttribute(this.#box, 'tabindex', isWide ? '0' : undefined)
    setAttribute(this.#box, 'role', isWide ? 'region' : undefined)
    setAttribute(this.#box, 'aria-label', isWide ? name || 'Table' : undefined)
    this.#changes.takeRecords()
  }

  #watch(): void {
    this.#changes.observe(this, { subtree: true, childList: true, characterData: true, attributeFilter: ['hidden', 'data-sort', 'data-number', 'scope', 'rowspan', 'colspan'] })
  }
}
