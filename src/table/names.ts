// Keeps the column that names the rows in its place while the table scrolls sideways.
import { gridOf, type Line } from './grid.ts'
import { wrap } from './write.ts'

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
