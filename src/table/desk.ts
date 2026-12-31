// What the parts of ubc-table give to each other. The element makes the parts, and gives each one the desk: all of them
// together. A part reads another part only when it works. So this page is the map of who owns what.
// draw.ts puts the data of data.ts in the page, and calls its `cellOf`. tools.ts makes the parts in the shadow root, and looks.ts has the styles.
// grid.ts reads a table, complete.ts completes one, names.ts keeps the names in place, and write.ts makes small changes.
// These four have no state, so each part can call them.
import type { Shown, TableColumn, TableRow } from './data.ts'
import type { Column, Line } from './grid.ts'
import type { Tools } from './tools.ts'

/** What the parts need of the element. */
export type Host = {
  /** The element. It gives its width, and the language of its words. */
  readonly element: HTMLElement
  /** The table inside the element. */
  readonly table: HTMLTableElement | null
  /** A setting that is on or off. */
  isOn(name: 'wide'): boolean
  /** Tells the developer what is wrong, in the console. */
  warn(text: string): void
  /** Draws in the next frame. */
  changed(): void
  /** Draws now. */
  render(): void
  /** The page can change its table just before a part reads it. This finds such a change, and forgets the old words of the rows. */
  seeChanges(): void
  /** What changed in the table until now was our own work, so nothing draws for it. */
  dropChanges(): void
}

/** data.ts owns the data of the app. */
export type Data = {
  /** The data in the table now. It is undefined when the page has its own table. */
  readonly shown: Shown | undefined
  /** The last rows were of the wrong shape, and there are no good ones to show. */
  readonly isRefused: boolean
  /** The app gave rows, or the page has its own table. */
  readonly hasRows: boolean
  /** A copy of the last good columns of the app. */
  columns(): TableColumn[]
  /** A copy of the last good rows of the app. */
  rows(): TableRow[]
  /** The app gives columns. Wrong ones warn, and the last good ones stay. */
  giveColumns(value: unknown): void
  /** The app gives rows. Wrong ones warn, and the last good ones stay. */
  giveRows(value: unknown): void
  /** Takes the good parts of what the app gave. Rows wait for their columns, and columns do not wait for good rows. */
  take(): void
  /** The element is out of the page. */
  leave(): void
}

/** sorting.ts owns the column that a person sorts by, and the first order of the rows. */
export type Sorting = {
  /** The column that the rows are sorted by, from 0. It is undefined in the first order. */
  readonly column: number | undefined
  /**
   * Finds the columns that have an order, gives each a button, and puts the rows in their order.
   * `drawn` is the rows in the order of the data, when they come from the app.
   */
  draw(
    table: HTMLTableElement,
    now: {
      columns: (Column | undefined)[]
      lines: Line[]
      records: Set<HTMLTableRowElement>
      drawn: HTMLTableRowElement[] | undefined
      canSort: boolean
    },
  ): void
  /** The person pressed the button of a heading: up, then down, then the first order. */
  press(button: Element): void
  /** The person chose an order in the list. */
  choose(): void
}

/** finding.ts owns the search: the words of each row, and which rows show. */
export type Finding = {
  /** Shows the rows that match, how many they are, and why there are none. */
  draw(table: HTMLTableElement, records: Set<HTMLTableRowElement>, isOn: boolean): void
  /** A person typed in the search box. */
  find(): void
  /** The person asked for all rows again. */
  clear(): void
  /** The words in the table can be other ones now. */
  forgetWords(): void
  /** The element is out of the page. */
  leave(): void
}

/** fit.ts owns the look in a small space: the blocks, and the box that scrolls. */
export type Fit = {
  /** The table can be another one: measures it again. `isMerged` says that a cell goes on in the next row, so there are no blocks. */
  draw(table: HTMLTableElement, isMerged: boolean): void
  /** Shows each row as a block when the table has too little space for its columns. */
  fit(table: HTMLTableElement): void
  /** What had the focus is gone, so the focus goes to another control of this table, or to the table itself. */
  keepFocus(table: HTMLTableElement): void
  /** Shows that there are columns under the names. */
  markScrolled(): void
  /** A mouse or a finger is down, until it goes up. */
  press(): void
  /** Shows all of the part that gets the focus. */
  showWhole(focused: Element): void
}

/** All parts of one table. */
export type Desk = {
  host: Host
  tools: Tools
  data: Data
  sorting: Sorting
  finding: Finding
  fit: Fit
}
