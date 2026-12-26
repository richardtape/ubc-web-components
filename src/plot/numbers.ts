// The numbers of ubc-plot as a table, when the page has none.
import { setWords, type Theirs } from '../language.ts'
import type { Plotted } from './data.ts'
import { binsOfEach, binWords, nameOf, numberWords, sumOf, xsOf, xWriter, type Options } from './draw.ts'
import { five } from './sums.ts'

type Cell = string | number | Theirs | null | undefined

/** Fills a table with the points, or with the sums that the picture shows: the count of each bin, or the five numbers. */
export function fillTable(table: HTMLTableElement, p: Plotted, { kind, x, y, bins }: Pick<Options, 'kind' | 'x' | 'y' | 'bins'>): void {
  const rows: Cell[][] = []
  const names = p.series.map(nameOf)
  const write = xWriter(p)
  if (kind === 'line') {
    rows.push([x ?? 'Place', ...names])
    for (const at of xsOf(p)) rows.push([{ theirs: write(at) }, ...p.series.map(({ points }) => points.find((point) => point.x === at)?.y)])
  } else if (kind === 'scatter') {
    rows.push(['Group', x ?? 'x', y ?? 'y'])
    p.series.forEach(({ points }, i) => points.forEach((point) => rows.push([names[i], write(point.x), point.y])))
  } else if (kind === 'histogram') {
    const each = binsOfEach(p, bins)
    rows.push([x ?? 'From', ...names, 'All'])
    sumOf(each).forEach((sum, i, { length }) => rows.push([binWords(sum, i === length - 1), ...each.map((list) => list.find(({ from }) => from === sum.from)?.count), sum.count]))
  } else {
    rows.push(['Group', 'Lowest', 'Quarter', 'Middle', 'Three quarters', 'Highest'])
    p.series.forEach((series, i) => rows.push([names[i], ...(series.five ?? (series.values?.length ? five(series.values) : []))]))
  }
  table.replaceChildren(...rows.map((cells, i) => {
    const row = document.createElement('tr')
    row.append(...cells.map((words, j) => {
      const cell = document.createElement(i && j ? 'td' : 'th')
      if (!(i && j)) (cell as HTMLTableCellElement).scope = i ? 'row' : 'col'
      setWords(cell, [typeof words === 'number' ? numberWords(words) : words ?? ''])
      return cell
    }))
    return row
  }))
}
