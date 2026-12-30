// Puts the data of the app into the table of the page. What is its own: which table it filled.
import { childrenFor, drawEach, setText } from '../base.ts'
import { setLanguage } from '../language.ts'
import { setAttribute } from './write.ts'
import { cellOf, type Shown, type TableColumn, type TableRow } from './data.ts'

/** Draws data in the table inside `host`, or in a new one. It returns the rows of the table in the order of the data. */
export type DrawData = (data: Shown) => HTMLTableRowElement[]

/** Makes the drawing of the data of one table. */
export function makeDrawData(host: HTMLElement): DrawData {
  /** The table that this element drew the data in. */
  let drawn: HTMLTableElement | undefined
  return ({ columns, rows }) => {
    let table = host.querySelector('table')
    if (!table) {
      table = document.createElement('table')
      host.append(table)
    }
    if (table !== drawn || !table.tHead || !table.tBodies.length) {
      empty(table)
      drawn = table
    }
    drawHeadings(table.tHead!.rows[0]!, columns)
    return drawRows(table.tBodies[0]!, columns, rows)
  }
}

/** Takes away the rows of the page. The caption and the foot of the page stay. */
function empty(table: HTMLTableElement): void {
  for (const part of [table.tHead, ...table.tBodies]) part?.remove()
  table.createTHead().insertRow()
  table.tHead!.after(document.createElement('tbody'))
}

function drawHeadings(row: HTMLTableRowElement, columns: TableColumn[]): void {
  drawEach(
    row,
    columns,
    ({ key }) => key,
    () => Object.assign(document.createElement('th'), { scope: 'col' }),
    (heading, { label, number }) => {
      setText(heading.querySelector('.ubc-sort') ?? heading, label)
      setAttribute(heading, 'data-number', number ? '' : undefined)
    },
  )
}

function drawRows(body: HTMLTableSectionElement, columns: TableColumn[], rows: TableRow[]): HTMLTableRowElement[] {
  const name = columns.find((column) => column.name)
  const lines = childrenFor(
    body,
    rows,
    (row, i) => String(row.id ?? (name && cellOf(row[name.key])) ?? i),
    () => document.createElement('tr'),
    (line, row) => drawCells(line, columns, row),
  )
  body.append(...lines.filter((line) => line.parentElement !== body)) // they go to their place later, with the others
  return lines
}

/** The part of a cell that has its words. A page can put its own there, such as a link. When it wrote only words, the cell gets a new part. */
function wordsPartOf(cell: HTMLTableCellElement): Element {
  if (cell.firstElementChild) return cell.firstElementChild
  const part = document.createElement('bdi') // words in Arabic or Hebrew keep their own direction
  cell.replaceChildren(part)
  return part
}

function drawCells(line: HTMLTableRowElement, columns: TableColumn[], row: TableRow): void {
  drawEach(
    line,
    columns,
    (column) => `${column.name ? 'th' : 'td'} ${column.key}`,
    (key) => {
      const cell = document.createElement(key.slice(0, 2)) as HTMLTableCellElement
      if (cell.localName === 'th') cell.scope = 'row'
      return cell
    },
    (cell, { key, sort }) => {
      const words = wordsPartOf(cell)
      setText(words, String(cellOf(row[key]) ?? ''))
      setLanguage(words, typeof row[key] === 'boolean' ? 'en' : undefined) // Yes and No are our words
      const order = cellOf(row[sort ?? key])
      const isGiven = sort !== undefined && row[sort] !== undefined
      setAttribute(cell, 'data-sort', isGiven || typeof order === 'number' ? String(order ?? '') : undefined)
    },
  )
}
