// Makes the rows of a table as long as each other.
import type { Node } from './mathml.ts'

/** Makes each row as long as the longest. Temml shares one style between the cells that it adds, so a rule would stand in a wrong place. */
export function fillRows(table: Node): void {
  const rows = table.children!
  // Temml leaves no space after a rule at the left edge, and it does at the right.
  for (const { children: [first] = [] } of rows) if (first?.style?.borderLeft) first.style.paddingLeft = '0.4em'
  const isAdded = (cell: Node) => 'level' in cell.style!
  const width = Math.max(0, ...rows.map((row) => row.children!.length))
  const full = rows.find((row) => row.children!.length === width && !row.children!.some(isAdded))
  if (!full || rows.every((row) => row.children!.length === width && !row.children!.some(isAdded))) return
  const Cell = full.children![0]!.constructor as new (type: string) => Node
  const take = (from: Node, names: string[]) =>
    Object.fromEntries(names.filter((name) => name in from.style!).map((name) => [name, from.style![name]]))
  for (const row of rows) {
    if (row === full) continue
    const [first] = row.children!
    row.children = full.children!.map((model, i) => {
      const old = row.children![i]
      const cell = old && !isAdded(old) ? old : new Cell('mtd')
      if (cell !== old) cell.style = take(first!, ['borderTop', 'borderBottom', 'paddingTop', 'paddingBottom'])
      for (const name of ['borderLeft', 'borderRight', 'paddingLeft', 'paddingRight']) delete cell.style![name]
      Object.assign(cell.style!, take(model, ['borderLeft', 'borderRight', 'paddingLeft', 'paddingRight']))
      return cell
    })
  }
}
