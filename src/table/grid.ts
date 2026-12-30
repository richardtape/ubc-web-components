// Reads the rows of a table: which cell is in which column, what names each column, and which rows are records.
import { dataRows, wordsIn } from '../table.ts'

/** The cell in each column of each row of a head, a body or a foot. A merged cell is in each row and each column that it covers. */
export function gridOf(part: HTMLTableSectionElement): Map<HTMLTableRowElement, HTMLTableCellElement[]> {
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

/** A row, with the cell in each of its columns. */
export type Line = [HTMLTableRowElement, HTMLTableCellElement[]]

/** A column of the table in the page: the heading that names it, and its words. */
export type Column = { heading: HTMLTableCellElement; label: string }

/** The columns of a table: the heading that names each one, and its words. When two have the same words, each has all the words of its headings. */
export function columnsOf(table: HTMLTableElement): (Column | undefined)[] {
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
  const labels = names.map((heading, at) => {
    if (!heading) return ''
    return own[at]!.indexOf(heading) > 0 ? own[at]!.map(wordsIn).join(', ') : wordsIn(heading)
  })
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
export function kindOf(row: HTMLTableRowElement, width: number): 'record' | 'group' | 'unclear' {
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

/** A cell of a body or a foot goes on in the next row. */
export const isMergedDown = (table: HTMLTableElement): boolean =>
  [...table.tBodies, table.tFoot].some((part) =>
    [...(part?.querySelectorAll<HTMLTableCellElement>('[rowspan]') ?? [])].some((cell) => cell.rowSpan !== 1),
  )

/**
 * The rows that a person sorts, finds and counts, and the first row where nobody can tell what it is.
 * `isOurs` says that the rows come from the data of the app, so each one is a record.
 */
export function recordsOf(
  table: HTMLTableElement,
  lines: Line[],
  width: number,
  isOurs: boolean,
): { records: Set<HTMLTableRowElement>; unclear: HTMLTableRowElement | undefined } {
  const kinds = new Map(lines.map(([row]) => [row, isOurs ? 'record' : kindOf(row, width)]))
  const unclear = [...kinds].find(([row, kind]) => kind === 'unclear' && !row.hidden)?.[0]
  const records = new Set(dataRows(table).filter((row) => kinds.has(row) && kinds.get(row) !== 'group'))
  return { records, unclear }
}
