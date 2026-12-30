import { UbcElement, setText, type Setting } from '../base.ts'
import { complete, giveRoles, nameCells } from '../table/complete.ts'
import { markNames } from '../table/names.ts'
import { setAttribute } from '../table/write.ts'
import { makeData, type TableColumn, type TableRow } from '../table/data.ts'
import type { Desk, Host } from '../table/desk.ts'
import { makeDrawData } from '../table/draw.ts'
import { makeFinding } from '../table/finding.ts'
import { makeFit } from '../table/fit.ts'
import { columnsOf, gridOf, isMergedDown, recordsOf } from '../table/grid.ts'
import { tableStyles } from '../table/looks.ts'
import { makeSorting } from '../table/sorting.ts'
import { makeTools } from '../table/tools.ts'
import { wordsIn } from '../table.ts'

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
  static styles = tableStyles

  /** The parts. src/table/desk.ts says what each one owns. */
  #desk = this.#makeDesk()
  #drawData = makeDrawData(this)
  /** What the table was at the last `ubc-refit`. */
  #size = ''
  /** It sees each change that the page makes. This element drops the reports of its own changes. */
  #changes = new MutationObserver(() => {
    this.#desk.finding.forgetWords()
    this.changed()
  })
  #sizes = new ResizeObserver(() =>
    requestAnimationFrame(() => {
      // Not in the report itself, because blocks change the size again, and the browser then reports a loop.
      const table = this.#table
      if (table && this.isConnected) this.#desk.fit.fit(table)
    }),
  )

  constructor() {
    super()
    const { tools, box, none, status } = this.#desk.tools
    this.shadowRoot.append(tools, box, none, status)
    this.#hear()
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#desk.finding.forgetWords() // off the page, it did not see the changes
    this.#watch()
    this.#sizes.observe(this)
  }

  disconnectedCallback(): void {
    this.#changes.disconnect()
    this.#sizes.disconnect()
    this.#desk.finding.leave()
    this.#desk.data.leave()
  }

  /**
   * The columns, from first to last: a list of `{ key, label }`. `key` is the name of the value in each row, and `label` is the heading.
   * Add `name: true` to the column that names its row, and `number: true` to a column of numbers.
   * Add `sort: "startsAt"` to sort a column by another value of the row, such as a date. Give each row that value, or `null` when it has none.
   */
  get columns(): TableColumn[] {
    return this.#desk.data.columns()
  }
  set columns(value: TableColumn[]) {
    this.#desk.data.giveColumns(value)
  }

  /** The rows, from top to bottom: a list of objects with a value for each column. A value is a string, a number, a boolean, a `Date` or `null`. Give all of them each time. Give each row its own `id`, so a person keeps their place when the rows change. */
  get rows(): TableRow[] {
    return this.#desk.data.rows()
  }
  set rows(value: TableRow[]) {
    this.#desk.data.giveRows(value)
  }

  get #table(): HTMLTableElement | null {
    return this.querySelector('table')
  }

  #makeDesk(): Desk {
    // Each part reads another part only when it works, and all of them are here by then.
    const desk = { host: this.#makeHost(), tools: makeTools() } as Desk
    desk.data = makeData(desk)
    desk.sorting = makeSorting(desk)
    desk.finding = makeFinding(desk)
    desk.fit = makeFit(desk)
    return desk
  }

  /** What the parts need of the element. */
  #makeHost(): Host {
    const self = this
    return {
      element: this,
      get table() {
        return self.#table
      },
      isOn: (name) => this.isOn(name),
      warn: (text) => this.warn(text),
      changed: () => this.changed(),
      render: () => this.render(),
      seeChanges: () => {
        if (!this.#changes.takeRecords().length) return
        this.#desk.finding.forgetWords()
        this.changed()
      },
      dropChanges: () => void this.#changes.takeRecords(),
    }
  }

  /** What a person does with the tools and with the table. */
  #hear(): void {
    const { tools, sorting, finding, fit } = this.#desk
    tools.box.addEventListener('scroll', () => fit.markScrolled())
    this.addEventListener('pointerdown', () => fit.press())
    this.addEventListener('focusin', (event) => fit.showWhole(event.target as Element))
    tools.search.addEventListener('input', () => finding.find())
    tools.clear.addEventListener('click', () => finding.clear())
    tools.orders.addEventListener('change', () => sorting.choose())
    this.addEventListener('click', (event) => {
      const button = (event.target as Element).closest('.ubc-sort')
      // A cell can hold another ubc-table, which hears its own buttons.
      if (button?.closest(UbcTable.tag) === this && this.#table?.contains(button)) sorting.press(button)
    })
  }

  protected render(): void {
    const { tools, data, finding } = this.#desk
    if (this.#changes.takeRecords().length) finding.forgetWords()
    data.take()
    const drawn = data.shown && this.#drawData(data.shown)
    const table = this.#table
    tools.tools.hidden = tools.box.hidden = !table
    tools.none.hidden = true
    if (table) this.#improve(table, drawn)
    this.#changes.takeRecords()
  }

  /** `drawn` is the rows in the order of the data, when they come from the app. */
  #improve(table: HTMLTableElement, drawn: HTMLTableRowElement[] | undefined): void {
    const { tools, sorting, finding, fit } = this.#desk
    complete(table)
    giveRoles(table)
    const columns = columnsOf(table)
    const { isOnStage, isMerged, wantsSort, wantsFilter } = this.#readWishes(table, columns)
    const grids = [...table.tBodies].map(gridOf)
    nameCells(table, columns, grids)

    const lines = grids.flatMap((grid) => [...grid])
    const { records, unclear } = recordsOf(table, lines, columns.length, Boolean(drawn))
    if (wantsSort && unclear)
      this.warn(
        `cannot tell whether “${wordsIn(unclear.cells[0]!)}” is a row with no values or the name of a group, so nobody can sort. Write <th scope="row"> for a row, or <th scope="rowgroup"> for a group.`,
      )
    markNames(table, lines, columns.length, this.isOn('wide') && !isMerged && !isOnStage)

    const focused = document.activeElement
    const hadOrders = this.shadowRoot.activeElement === tools.orders
    sorting.draw(table, { columns, lines, records, drawn, canSort: wantsSort && !isMerged && !unclear })
    finding.draw(table, records, wantsFilter && !isMerged)
    this.#drawLink(isOnStage)
    fit.draw(table, isMerged)
    if (hadOrders ? tools.orders.disabled : focused?.matches('.ubc-sort') && !focused.isConnected) fit.keepFocus(table)
    this.#sizes.observe(table)
    this.#tellSize(table)
  }

  /** What the settings ask of this table. On a stage nobody can press a control. The developer hears why a table cannot do it. */
  #readWishes(table: HTMLTableElement, columns: unknown[]) {
    const isOnStage = this.closest('ubc-stage') !== null
    const isMerged = isMergedDown(table)
    const wantsSort = this.isOn('sortable') && !isOnStage
    const wantsFilter = this.isOn('filter') && !isOnStage
    if (isMerged)
      this.warn(
        'has a body cell with rowspan, so it cannot sort, filter or show rows as blocks. Write the value in each row.',
      )
    // With no rows yet, the headings can still come from a script that is late.
    if (wantsSort && !columns.some(Boolean) && [...table.tBodies].some((body) => body.rows.length))
      this.warn('is sortable and has no headings. Put a row of <th> in a <thead>.')
    return { isOnStage, isMerged, wantsSort, wantsFilter }
  }

  /** Tells the stage around it when the table needs more or less space than before. */
  #tellSize(table: HTMLTableElement): void {
    const size = `${table.hasAttribute('data-ubc-stacked')} ${table.textContent}`
    if (size !== this.#size) this.send('ubc-refit', null)
    this.#size = size
  }

  #drawLink(isOnStage: boolean): void {
    const { download } = this.#desk.tools
    const address = this.getAttribute('download')?.trim()
    const url = address && URL.canParse(address, document.baseURI) ? new URL(address, document.baseURI) : null
    const isAddress = url !== null && /^https?:$/.test(url.protocol)
    if (address !== undefined && !isAddress) this.warn('has a download that is not an address, such as "/results.csv".')
    download.hidden = !isAddress || isOnStage
    if (!isAddress) return
    setAttribute(download, 'href', address)
    const kind = /\.(\w{2,5})$/.exec(url.pathname)?.[1]
    setText(download, `Download all rows${kind ? ` (${kind.toUpperCase()})` : ''}`)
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
