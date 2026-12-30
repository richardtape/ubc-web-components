// Writes in the table of a page what its author can leave out: the head, the scopes, the roles, the names for the blocks, and the cells that stay in place.
import { gridOf, kindOf, type Column, type Line } from './grid.ts'

/** Sets an attribute only when it is new, so the page and a screen reader see no change that is not one. */
export function setAttribute(part: Element, name: string, value: string | undefined): void {
  if (value === undefined) part.removeAttribute(name)
  else if (part.getAttribute(name) !== value) part.setAttribute(name, value)
}

/** Puts all that is in a cell into a part, and the part into the cell. */
export function wrap(cell: Element, part: Element): void {
  part.append(...cell.childNodes)
  cell.append(part)
}

function roleOf(cell: HTMLTableCellElement): string {
  if (cell.localName === 'td') return 'cell'
  return cell.scope.startsWith('col') ? 'columnheader' : 'rowheader'
}

/** A row as a block is not a table for a browser, so each part says what it is. A role that the page gave stays. */
export function giveRoles(table: HTMLTableElement): void {
  const give = (part: Element, role: string) => {
    if (!part.hasAttribute('role')) part.setAttribute('role', role)
  }
  give(table, 'table')
  for (const part of [table.tHead, ...table.tBodies, table.tFoot]) if (part) give(part, 'rowgroup')
  for (const row of table.rows) {
    give(row, 'row')
    for (const cell of row.cells) give(cell, roleOf(cell))
  }
}

/** Gives a table the parts that its author can forget: a head for its headings, and the scope of each heading. */
export function complete(table: HTMLTableElement): void {
  if (!table.tHead) giveHead(table)
  giveScopes(table)
}

function giveHead(table: HTMLTableElement): void {
  const rows = [...(table.tBodies[0]?.rows ?? [])]
  const first = rows.findIndex((row) => row.querySelector('td') || !row.cells.length)
  const headings = first === -1 ? rows : rows.slice(0, first)
  if (headings.length) table.createTHead().append(...headings)
}

function giveScopes(table: HTMLTableElement): void {
  for (const heading of table.querySelectorAll<HTMLTableCellElement>('thead th:not([scope])'))
    heading.scope = heading.colSpan > 1 ? 'colgroup' : 'col'
  // The heading of a row that is only a heading stays as it is, because its scope then says whether it is a group.
  const width = table.tHead?.rows.length ? Math.max(...[...gridOf(table.tHead).values()].map((row) => row.length)) : 1
  for (const row of table.rows)
    if (!row.closest('thead') && (row.closest('tfoot') || kindOf(row, width) === 'record'))
      for (const cell of row.cells) if (cell.localName === 'th' && !cell.scope) cell.scope = 'row'
}

/** Gives each cell the name of its column, for a row as a block, and marks the cells of a column of numbers. */
export function nameCells(
  table: HTMLTableElement,
  columns: (Column | undefined)[],
  grids: ReturnType<typeof gridOf>[],
): void {
  for (const grid of [...grids, ...(table.tFoot ? [gridOf(table.tFoot)] : [])])
    for (const [row, cells] of grid)
      for (const cell of row.cells) {
        const at = cells.indexOf(cell)
        const names = columns.slice(at, at + cell.colSpan).flatMap((column) => column?.label || [])
        // A cell over the whole row names the row. A cell in a foot that is over more than one column is "Total", or such.
        const hasNames = cell.colSpan === 1 ? !cell.matches('tfoot th') : row.cells.length > 1 && !cell.closest('tfoot')
        setAttribute(cell, 'data-ubc-label', (hasNames && names.join(', ')) || undefined)
        setAttribute(cell, 'data-number', columns[at]?.heading.hasAttribute('data-number') ? '' : undefined)
      }
}

/** Marks the cells that stay in place while the table scrolls: the column that names the rows, with its heading and its foot. `width` is the number of columns. */
export function markNames(table: HTMLTableElement, lines: Line[], width: number, scrolls: boolean): void {
  const isName = (cell: HTMLTableCellElement | undefined) => cell?.scope === 'row' && cell.colSpan === 1
  const rows = [table.tHead, ...table.tBodies, table.tFoot].flatMap((part) =>
    part && scrolls ? [...gridOf(part)] : [],
  )
  const nameAt = lines.find(([, cells]) => scrolls && cells.some(isName))?.[1].findIndex(isName) ?? -1
  // A cell over the whole table stays in view by its words. A cell over the names and some other columns would let the next one cover the names.
  const isWhole = (cell: HTMLTableCellElement) => cell.colSpan > 1 && cell.colSpan >= width
  const canStay =
    nameAt >= 0 && rows.every(([, cells]) => !cells[nameAt] || cells[nameAt].colSpan === 1 || isWhole(cells[nameAt]))
  for (const cell of table.querySelectorAll('[data-ubc-name]')) if (!canStay) cell.removeAttribute('data-ubc-name')
  for (const [row, cells] of rows)
    for (const cell of row.cells) {
      cell.toggleAttribute('data-ubc-name', canStay && cell === cells[nameAt] && cell.colSpan === 1)
      if (canStay && isWhole(cell) && !cell.querySelector(':scope > .ubc-stay'))
        wrap(cell, Object.assign(document.createElement('span'), { className: 'ubc-stay' }))
    }
}
