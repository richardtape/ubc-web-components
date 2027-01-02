// What a TypeScript app writes. A test compiles this file against the built types, by the name of the package.
import {
  assetsDir,
  joinCode,
  markdownToHtml,
  notesToHtml,
  quoteIsIn,
  readNumber,
  startReply,
  turnsToHtml,
  type CardItem,
  type ChartRow,
  type Place,
  type ProseOptions,
  type Reading,
  type Source,
  type TableColumn,
  type TableRow,
  type Turn,
  type UbcChart,
  type UbcFormula,
} from 'ubc-web-components'

const folder: string = assetsDir
const picture: string = joinCode('https://poll.example.ca/KMPT', 'QR code for poll.example.ca, code KMPT')
const reading: Reading = readNumber('3,14')
export const mark: number | undefined = reading.problem ? undefined : reading.number
const rows: ChartRow[] = [{ label: folder, count: picture.length }]
const items: CardItem[] = [{ id: 'a', text: 'One' }]
const columns: TableColumn[] = [{ key: 'who', label: 'Who' }]
const people: TableRow[] = [{ who: 'Ada' }]

const chart: UbcChart | null = document.querySelector('ubc-chart')
if (chart) chart.rows = rows
// Each setting is a property too.
if (chart) chart.total = 24
document.querySelector('ubc-app')!.signIn = '/login'
document.querySelector('ubc-message')!.kind = 'failed'
document.querySelector('ubc-table')!.wide = true
document.querySelector('ubc-writing')!.max = 500
document.querySelector('ubc-cards')!.items = items
Object.assign(document.createElement('ubc-table'), { columns, rows: people })
document.querySelector('ubc-writing')?.clear()

const equation: UbcFormula = document.createElement('ubc-formula')
equation.block = true
equation.source = 'x^2'
document.querySelector('ubc-molecule')!.name = 'Ethanol'
document.querySelector('ubc-diagram')!.wordsFirst = true

const place: Place = {
  page: '14',
  quote: 'Ice reflects sunlight.',
  checked: quoteIsIn('Ice reflects sunlight.', 'the words of the source'),
}
document.querySelector('ubc-cite')!.place = 2
const sources: Source[] = [{ id: 'week3', title: 'Week 3 notes', known: true, places: [place] }]
const options: ProseOptions = { links: ['/notes'], heading: 4, sources, key: 'm12', from: 'model' }
const html: string = markdownToHtml('Ice.[^week3]', options)
document.title = html + notesToHtml('Ice.[^week3]', options)
document.querySelector('ubc-sources')!.for = 'answer'
const prose = document.querySelector('ubc-prose')!
prose.sources = sources
prose.writing = true
prose.add('More words')

const turns: Turn[] = [
  { id: 'm1', from: 'me', text: 'Hello' },
  { id: 'm2', from: 'model', by: 'Climate tutor', text: 'Hello.', state: 'done', sources },
]
document.body.title = turnsToHtml(turns, { by: 'Climate tutor', links: ['/notes'] })
const chat = document.querySelector('ubc-chat')!
chat.layout = 'study'
chat.turns = turns
chat.addEventListener('ubc-send', (event) => {
  const { detail } = event as CustomEvent<import('ubc-web-components').Send>
  void detail.answer(fetch('/chat', detail.request))
})
document.querySelector('ubc-turn')!.state = 'cut'
export const answer = (response: Parameters<typeof startReply>[0]) =>
  startReply(response, { ids: { sent: 'm1', reply: 'm2' } }).end()

// @ts-expect-error A count is not a date, so the types are not all `any`.
chart!.rows = [{ label: 'One', count: new Date() }]
// @ts-expect-error There is no such kind.
document.querySelector('ubc-message')!.kind = 'worse'
// @ts-expect-error This one is on or off.
document.querySelector('ubc-table')!.sortable = 'yes'
