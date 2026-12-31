// Decides what ubc-plot shows, from its data and its settings. It warns when the two do not go together.
import { headsOf, isPlot, type Kind, type Series } from './data.ts'
import type { Desk, View } from './desk.ts'
import type { Settings } from './draw.ts'
import { labelsOf } from './labels.ts'

type Needs = Pick<Desk, 'host' | 'asked'>
/** What the element found: the first settings, the table of the page, and the data. */
type Found = Pick<View, 'kind' | 'layout' | 'isStage' | 'isSet' | 'p'> & { table: HTMLTableElement | null }

/** How many values there are. */
const countOf = (series: Series[]): number =>
  series.reduce(
    (sum, { points, values, bins, five }) =>
      sum + (values ?? bins ?? five ?? points.filter(({ y }) => y !== null)).length,
    0,
  )

/** More than four lines or groups of points are always panels. */
function layoutFor({ host }: Needs, kind: Kind, layout: string, series: Series[]): string {
  const isMany = isPlot(kind) && series.length > 4
  if (isMany && layout !== 'panels') host.warn(`has ${series.length} series, and only four looks. Use layout="panels".`)
  return isMany ? 'panels' : layout
}

/** The settings of the picture. */
function optionsOf(
  { host, asked }: Needs,
  { kind, layout, series, heads }: Pick<View, 'kind' | 'layout' | 'series' | 'heads'>,
): Settings {
  const isTukey = asked.oneOf('whiskers', ['all', '1.5']) === '1.5'
  if (isTukey && kind === 'box' && series.some(({ five }) => five))
    host.warn('has five numbers for a group, so whiskers="1.5" does nothing. It needs each value.')
  const ends = asked.ends(kind, series)
  const bins = asked.number('bins')
  const unit = asked.words('unit')?.theirs ?? ''
  const [x, y] = labelsOf(kind, series, heads, (name) => asked.words(name))
  const hasDots = kind === 'box' && layout === 'panels' && series.every(({ values }) => values && values.length <= 40)
  return { kind, hasDots, isTukey, unit, x, y, bins, ...ends }
}

/** What the plot shows now. */
export function chooseView(desk: Needs, { table, ...found }: Found): View {
  const { kind, isSet, p } = found
  const { series = [] } = p ?? {}
  const count = countOf(series)
  if (count > 2000)
    desk.host.warn('has more than 2,000 values, so it can be slow. Give it fewer, such as the mean of each day.')
  const layout = layoutFor(desk, kind, found.layout, series)
  const heads = table && !isSet ? headsOf(table) : []
  const options = optionsOf(desk, { kind, layout, series, heads })
  return { ...found, layout, series, isEmpty: !count, cannotRead: !isSet && !!table && !p, heads, options }
}
