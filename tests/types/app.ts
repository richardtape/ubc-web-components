// What a TypeScript app writes. A test compiles this file against the built types, by the name of the package.
import { assetsDir, type CardItem, type ChartRow, type TableColumn, type TableRow, type UbcChart } from 'ubc-web-components'

const folder: string = assetsDir
const rows: ChartRow[] = [{ label: folder, count: 1 }]
const items: CardItem[] = [{ id: 'a', text: 'One' }]
const columns: TableColumn[] = [{ key: 'who', label: 'Who' }]
const people: TableRow[] = [{ who: 'Ada' }]

const chart: UbcChart | null = document.querySelector('ubc-chart')
if (chart) chart.rows = rows
document.querySelector('ubc-cards')!.items = items
Object.assign(document.createElement('ubc-table'), { columns, rows: people })
document.querySelector('ubc-writing')?.clear()

// @ts-expect-error A count is not a date, so the types are not all `any`.
chart!.rows = [{ label: 'One', count: new Date() }]
