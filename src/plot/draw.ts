// Draws one panel of ubc-plot as SVG, in real px for the room that it has.
import type { Theirs, Words } from '../language.ts'
import type { Kind, Plotted, Series } from './data.ts'
import { countIn, edgesOf, five, multiples, stepOf, ticks, tidy, type Bin, type Five } from './sums.ts'

export type Options = {
  kind: Kind
  width: number
  height: number
  /** The size of the words, in px. */
  em: number
  /** Draw only this series, on the scale of all. */
  only?: number | undefined
  /** Mark this one of `places`. */
  at?: number | undefined
  /** Draw each value of a box plot as a circle. */
  hasDots?: boolean
  /** Write the names at the ends of the lines. */
  ends: boolean
  font?: string
  /** The size of a point, in px. */
  point?: number
  min?: number | undefined
  max?: number | undefined
  bins?: number | undefined
  /** The whiskers follow the rule of Tukey. */
  isTukey?: boolean
  unit?: string
  x?: Theirs | undefined
  y?: Theirs | undefined
}
/** What a pointer can find: a place on the x axis, a point, a bar or a row. `reach` is how far from it the pointer can be. */
export type Place = { x?: number; y?: number; reach: number; words: () => Words }
export type Picture = SVGSVGElement & { places: Place[] }

const day = 864e5
const dashes = [[], [7, 5], [2, 5], [10, 4, 2, 4]]

export const numberWords = (value: number): string => (Math.abs(value) < 1e4 ? String(value) : value.toLocaleString('en', { maximumFractionDigits: 9 }))
const dateWords = (time: number, options: Intl.DateTimeFormatOptions) => new Date(time).toLocaleString('en', { timeZone: 'UTC', ...options })
export const nameOf = ({ name, lang }: Series): Theirs => ({ theirs: name, lang })

export const valueWriter = (unit = '') => (value: number): string => `${numberWords(value)}${unit && unit !== '%' ? ' ' : ''}${unit}`
/** The value of a series at an x, in words. Two values there are both in it. */
export const valueAt = ({ points }: Series, x: number, write: (value: number) => string): string =>
  points.filter((point) => point.x === x).map(({ y }) => (y === null ? 'no value' : write(y))).join(' and ')
/** Each point of a scatter, from left to right. */
export const dotsOf = <S extends Series>(all: S[]) => all.flatMap((series) => series.points.map(({ x, y }) => ({ series, x, y: y! }))).sort((a, b) => a.x - b.x || a.y - b.y)

/** Each x of the points, from left to right. */
export const xsOf = (p: Plotted): number[] => [...new Set(p.series.flatMap(({ points }) => points.map(({ x }) => x)))].sort((a, b) => a - b)

/** Writes an x in full. A date has its day and its time only when one of the dates has them. */
export function xWriter(p: Plotted): (x: number) => string {
  if (p.x === 'word') return (x) => p.words[x]!
  if (p.x === 'number') return numberWords
  const xs = xsOf(p)
  const options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short' }
  if (xs.some((x) => new Date(x).getUTCDate() > 1 || x % day)) options.day = 'numeric'
  if (xs.some((x) => x % day)) Object.assign(options, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  return (x) => dateWords(x, options)
}

/** The bins of each series. The values of all series share one set of edges. */
export function binsOfEach({ series }: Plotted, count?: number): Bin[][] {
  const edges = edgesOf(series.flatMap(({ values = [] }) => values), count)
  return series.map(({ bins, values = [] }) => bins ?? countIn(values, edges))
}
/** All series together, from left to right. */
export function sumOf(bins: Bin[][]): Bin[] {
  const sums = new Map<number, Bin>()
  for (const bin of bins.flat()) sums.set(bin.from, { ...bin, count: bin.count + (sums.get(bin.from)?.count ?? 0) })
  return [...sums.values()].sort((a, b) => a.from - b.from)
}
/** An edge of a bin, with as many decimals as a hundredth part of the width needs. */
const edgeWords = (edge: number, { from, to }: Bin) => numberWords(Number(edge.toFixed(Math.max(0, Math.ceil(-Math.log10((to - from) / 100))))))
/** The words of a bin. Only the last one has its upper edge. */
export const binWords = (bin: Bin, isLast: boolean): string => `${edgeWords(bin.from, bin)} to ${isLast ? '' : 'under '}${edgeWords(bin.to, bin)}`

type Spread = { five: Five; low: number; high: number; beyond: number[] }
/** The box of a series, where its whiskers end, and the values beyond them, in order. */
export function spreadOf({ five: ready, values = [] }: Series, isTukey?: boolean): Spread | undefined {
  if (!ready && !values.length) return undefined
  const sums = ready ?? five(values)
  const reach = isTukey ? 1.5 * (sums[3] - sums[1]) : Infinity
  const isBeyond = (value: number) => value < sums[1] - reach || value > sums[3] + reach
  const inside = ready ?? values.filter((value) => !isBeyond(value))
  return { five: sums, low: Math.min(...inside), high: Math.max(...inside), beyond: values.filter(isBeyond).sort((a, b) => a - b) }
}

/** How many marks an axis gets: as many as fit, from 2 to `most`. */
const about = (most: number, fits: number) => Math.max(2, Math.min(most, fits))

type Axis = { low: number; high: number; marks: number[] }
/** An axis of values with about `most` marks. Its ends are at half steps, at a near zero, or where the app puts them. */
function axisOf(values: number[], most: number, min?: number, max?: number): Axis {
  let low = min ?? Math.min(...values)
  let high = max ?? Math.max(...values)
  if (high <= low) {
    const middle = min ?? max ?? low
    const room = Math.abs(middle) / 2 || 1
    low = min ?? middle - room
    high = max ?? middle + room
  }
  const step = stepOf((high - low) / most)
  const half = step / 2
  low = min ?? (low > 0 && low <= step ? 0 : Math.floor(tidy(low / half)) * half)
  high = max ?? (high < 0 && high >= -step ? 0 : Math.ceil(tidy(high / half)) * half)
  return { low, high, marks: multiples(Math.ceil(tidy(low / step)), Math.floor(tidy(high / step)), step) }
}

/** Whole minutes, hours, days, months or years, at most about `most`, in short words. */
function dateMarks(from: number, to: number, most: number): { value: number; words: string }[] {
  const span = (to - from) / most
  const step = [1, 5, 15, 30, 60, 180, 360, 720, 1440, 2880, 10080, 20160].map((minutes) => minutes * 6e4).find((each) => each >= span)
  if (step) return multiples(Math.ceil(from / step), Math.floor(to / step), step).map((value) => (
    { value, words: dateWords(value, value % day ? { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } : { month: 'short', day: 'numeric' }) }))
  const months = [1, 3, 6, 12, 24, 60, 120, 240, 600].find((each) => each * 30.4 * day >= span) ?? 1200
  const place = (time: number) => (new Date(time).getUTCFullYear() - 1970) * 12 + new Date(time).getUTCMonth()
  return multiples(Math.ceil(place(from) / months), Math.floor(place(to) / months), months).map((month) => Date.UTC(1970, month)).filter((time) => time >= from)
    .map((value, i) => ({ value, words: dateWords(value, { ...(months < 12 && { month: 'short' }), ...((months >= 12 || !i || !new Date(value).getUTCMonth()) && { year: 'numeric' }) }) }))
}

const pen = document.createElement('canvas').getContext('2d')!
/** How wide words are, in px. `font` is as in CSS. */
export function widthOf(words: string, font: string): number {
  pen.font = font
  return pen.measureText(words).width
}
/** The words, or as many letters of them as fit. The tip and the table have all of them. */
function cut(words: string, room: number, font: string): string {
  const letters = [...words]
  if (widthOf(words, font) <= room) return words
  while (letters.length > 1 && widthOf(`${letters.join('')}…`, font) > room) letters.pop()
  return `${letters.join('').trimEnd()}…`
}

const short = (value: number) => Math.round(value * 100) / 100
/** Adds an SVG part. */
export function add(parent: Element, name: string, attributes: Record<string, string | number>, words = ''): SVGElement {
  const part = document.createElementNS('http://www.w3.org/2000/svg', name)
  for (const [key, value] of Object.entries(attributes)) part.setAttribute(key, String(typeof value === 'number' ? short(value) : value))
  part.textContent = words
  parent.append(part)
  return part
}

/** Adds a point: a circle, a square, a triangle or a diamond, by its series. */
export function addMark(parent: Element, i: number, x: number, y: number, r: number): void {
  const [a, b] = [r * 1.2, r * 1.4].map(short) as [number, number]
  const [left, top] = [short(x), short(y)]
  r = short(r)
  add(parent, 'path', { class: 'mark', d: [
    `M${left - r} ${top}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`,
    `M${left - r} ${top - r}h${r * 2}v${r * 2}h${-r * 2}Z`,
    `M${left} ${top - a}l${a} ${a * 2}h${-a * 2}Z`,
    `M${left} ${top - b}l${b} ${b}l${-b} ${b}l${-b} ${-b}Z`,
  ][i % 4]! })
}
/** Adds a line with the dash of its series. */
export function addLine(parent: Element, i: number, d: string, em: number): void {
  const dash = dashes[i % 4]!.map((length) => short((length * em) / 14)).join(' ')
  add(parent, 'path', { class: 'line', d, ...(dash && { 'stroke-dasharray': dash }) })
}

/** Draws a plot, or one series of it. The picture has the places that a pointer can find. */
export function drawPanel(p: Plotted, o: Options): Picture {
  const { kind, width, height, em, at, unit } = o
  const font = `${em}px ${o.font ?? 'sans-serif'}`
  const bold = `700 ${font}`
  const r = (o.point ?? em * 0.6) / 2
  const isLine = kind === 'line'
  const isAlone = o.only !== undefined
  const all = p.series.map((series, i) => ({ ...series, i }))
  const some = all.filter(({ i }) => !isAlone || i === o.only)
  const svg = add(document.createDocumentFragment() as unknown as Element, 'svg', { viewBox: `0 0 ${width} ${height}`, width, height, role: 'img' }) as Picture
  const places: Place[] = []
  svg.places = places

  const valueWords = valueWriter(unit)
  const named = (series: Series): Words => (p.series.length > 1 && series.name ? [nameOf(series), ' '] : [])
  const off = (i: number) => (at === undefined ? '' : at === i ? ' on' : ' off')

  const top = em * (kind === 'histogram' ? 1.6 : 1)
  const bottom = height - em * 2.1
  let left = em * 0.9
  let right = width - em * 1.3
  const across = (value: number, { low, high }: Axis) => left + ((value - low) / (high - low)) * (right - left)
  /** Room for the marks. What is over an end of the axis is cut. */
  const addArea = () => {
    const [x, y, w, h] = [left - r, top - r, right - left + r * 2, bottom - top + r * 2].map(short) as [number, number, number, number]
    return add(svg, 'svg', { x, y, width: w, height: h, viewBox: `${x} ${y} ${w} ${h}`, overflow: 'hidden' })
  }
  /** Writes the words below the x axis: all of them, or each second one, each third one and so on, so that no two touch. */
  const addWords = (marks: { x: number; words: string }[]) => {
    const wide = marks.map(({ x, words }) => {
      const half = widthOf(words, font) / 2
      return { words, half, x: Math.max(half, Math.min(width - half, x)) }
    })
    let shown = wide
    for (let n = 2; shown.some((mark, i) => i && mark.x - mark.half - shown[i - 1]!.x - shown[i - 1]!.half < em / 2); n++) shown = wide.filter((_, i) => i % n === 0)
    for (const { x, words } of shown) add(svg, 'text', { class: 'tick', x, y: height - em * 0.45, 'text-anchor': 'middle' }, words)
  }

  if (kind === 'box') {
    const spreads = all.map((series) => spreadOf(series, o.isTukey))
    const axis = axisOf(spreads.flatMap((spread) => spread?.five ?? []), about(5, width / em / 5), o.min, o.max)
    const X = (value: number) => across(value, axis)
    for (const mark of axis.marks) add(svg, 'line', { class: 'grid', x1: X(mark), x2: X(mark), y1: top, y2: bottom })
    addWords(axis.marks.map((mark) => ({ x: X(mark), words: numberWords(mark) })))
    const area = addArea()
    const step = (bottom - top) / some.length
    const size = Math.min(em * 1.85, step * 0.4)
    /** How many equal values are before this one. They stand on each other, and none leaves the panel. */
    const under = (values: number[], i: number) => values.slice(0, i).filter((value) => value === values[i]).length
    const most = o.hasDots ? Math.max(...all.flatMap(({ values = [] }) => values.map((_, i) => under(values, i)))) : 0
    some.forEach((series, i) => {
      const y = top + step * (i + 0.5) + (isAlone ? 0 : em * 0.6)
      if (!isAlone) add(svg, 'text', { class: 'name', x: left, y: y - size / 2 - em * 0.45 }, cut(series.name, right - left, bold))
      const spread = spreads[series.i]
      if (!spread) return
      const { five: [lowest, q1, median, q3, highest], low, high, beyond } = spread
      const group = add(area, 'g', { class: `bars${off(i)}${o.hasDots ? ' clear' : ''}` })
      const [a, b, c, d, e] = [low, high, q1, median, q3].map((value) => short(X(value))) as [number, number, number, number, number]
      if (o.hasDots) {
        const low = y + em * 0.6
        const rise = Math.min(em * 0.86, (low - top) / most)
        series.values!.forEach((value, i, values) => addMark(group, 0, X(value), low - under(values, i) * rise, r * 1.2))
        add(group, 'path', { class: 'middle', d: `M${d} ${y - em * 1.7}v${em * 3.4}` })
      } else {
        add(group, 'path', { class: 'whisker', d: `M${a} ${y}H${b}M${a} ${y - size / 4}v${size / 2}M${b} ${y - size / 4}v${size / 2}` })
        add(group, 'rect', { class: 'box', x: c, y: y - size / 2, width: e - c, height: size })
        add(group, 'path', { class: 'middle', d: `M${d} ${y - size / 2}v${size}` })
        for (const value of beyond) addMark(group, 0, X(value), y, r)
      }
      places.push({ y: y - (isAlone ? 0 : em * 0.6), reach: step / 2, words: () => [nameOf(series), `: middle ${valueWords(median)}, half are from ${valueWords(q1)} to ${valueWords(q3)}, all from ${valueWords(lowest)} to ${valueWords(highest)}${beyond.length ? `, beyond: ${beyond.map(valueWords).join(', ')}` : ''}`] })
    })
    return svg
  }

  const bins = kind === 'histogram' ? binsOfEach(p, o.bins) : []
  const bars = isAlone ? bins[o.only!]! : sumOf(bins)
  /** All panels have one scale, and all of them have the counts or none. */
  const each = isAlone ? bins.flat() : bars
  const values = all.flatMap(({ points }) => points.flatMap(({ y }) => y ?? []))
  const most = about(5, (bottom - top) / em / 4)
  const upright = kind === 'histogram'
    ? axisOf([], most, 0, o.max ?? Math.max(1, ...each.map(({ count }) => count)))
    : axisOf(values, most, o.min, o.max)
  // A count is whole.
  if (kind === 'histogram') upright.marks = upright.marks.filter(Number.isInteger)
  const Y = (value: number) => bottom - ((value - upright.low) / (upright.high - upright.low)) * (bottom - top)
  left = Math.max(em * 2.8, ...upright.marks.map((mark) => widthOf(numberWords(mark), font) + em * 0.6))
  if (o.ends) right = width - em - Math.max(...some.map(({ name }) => widthOf(name, bold)))
  for (const mark of upright.marks) {
    add(svg, 'line', { class: mark ? 'grid' : 'grid zero', x1: left, x2: right, y1: Y(mark), y2: Y(mark) })
    add(svg, 'text', { class: 'tick', x: left - em * 0.6, y: Y(mark) + em * 0.35, 'text-anchor': 'end' }, numberWords(mark))
  }

  if (kind === 'histogram') {
    const edges = new Map(bins.flat().flatMap((bin) => [bin.from, bin.to].map((edge) => [edge, edgeWords(edge, bin)])))
    const X = (value: number) => across(value, { low: Math.min(...edges.keys()), high: Math.max(...edges.keys()), marks: [] })
    addWords([...edges].sort(([a], [b]) => a - b).map(([edge, words]) => ({ x: X(edge), words })))
    const area = addArea()
    const isRoomy = each.every(({ from, to, count }) => X(to) - X(from) > widthOf(numberWords(count), bold))
    bars.forEach((bar, i) => {
      const [x, size, y] = [X(bar.from), X(bar.to) - X(bar.from), Y(bar.count)]
      add(add(area, 'g', { class: `bars${off(i)}` }), 'rect', { class: 'bar', x: x + 1, y, width: Math.max(1, size - 2), height: bottom - y })
      if (isRoomy) add(svg, 'text', { class: 'count', x: x + size / 2, y: Math.max(top, y) - em * 0.35, 'text-anchor': 'middle' }, numberWords(bar.count))
      places.push({ x: x + size / 2, reach: size / 2, words: () => [`${binWords(bar, i === bars.length - 1)}: ${valueWords(bar.count)}`] })
    })
    return svg
  }

  const xs = xsOf(p)
  const write = xWriter(p)
  const room = (right - left) / em
  const [first, last] = [xs[0]!, xs.at(-1)!]
  const level: Axis = kind === 'scatter' && p.x === 'number' ? axisOf(xs, about(5, room / 5))
    : first < last ? { low: first, high: last, marks: ticks(first, last, about(5, room / 5)) }
    : { low: first - 1, high: last + 1, marks: [first] }
  // Between the years 2024 and 2025 there is no 2024.5.
  if (xs.every(Number.isInteger)) level.marks = level.marks.filter(Number.isInteger)
  const X = (value: number) => across(value, level)
  addWords(p.x === 'date' ? dateMarks(first, last, about(12, room / 4.5)).map(({ value, words }) => ({ x: X(value), words }))
    : (p.x === 'word' ? xs : level.marks).map((x) => ({ x: X(x), words: cut(write(x), Math.max(em * 6, (room * em) / xs.length), font) })))

  const isIn = (value: number) => value >= upright.low && value <= upright.high
  if (isLine) {
    const x = X(xs[at ?? 0]!)
    add(svg, 'line', { class: 'rule', x1: x, x2: x, y1: top, y2: bottom, visibility: at === undefined ? 'hidden' : 'visible' })
    const area = addArea()
    const each = Math.ceil(xs.length / 8)
    for (const { points, i } of some) {
      const group = add(area, 'g', { class: `s${(i % 4) + 1}` })
      const has = (j: number) => typeof points[j]?.y === 'number'
      const ends = [points.findIndex(({ y }) => y !== null), points.findLastIndex(({ y }) => y !== null)]
      const isFree = (x: number) => ends.every((end) => Math.abs(X(points[end]?.x ?? x) - X(x)) > r * 4)
      addLine(group, i, points.map(({ x, y }, j) => (y === null ? '' : `${has(j - 1) ? 'L' : 'M'}${short(X(x))} ${short(Y(y))}`)).join(''), em)
      points.forEach(({ x, y }, j) => {
        const isShown = at === undefined ? ends.includes(j) || (j % each === 0 && isFree(x)) || !(has(j - 1) || has(j + 1)) : x === xs[at]
        if (y !== null && isIn(y) && isShown) addMark(group, i, X(x), Y(y), at === undefined ? r : r * 1.7)
      })
    }
    for (const x of xsOf({ ...p, series: some })) places.push({ x: X(x), reach: Infinity, words: () => [
      { theirs: write(x) }, ': ', ...some.flatMap((series) => {
        const found = valueAt(series, x, valueWords)
        return found ? [', ', ...named(series), found] : []
      }).slice(1),
    ] })
    if (o.ends) {
      const names = some.flatMap(({ name, points }) => {
        const y = points.findLast((point) => point.y !== null)?.y
        return y == null ? [] : [{ name, y: Y(y) }]
      }).sort((a, b) => a.y - b.y)
      const gap = em * 1.3
      // Each name goes below the one before it. Then the ones that are too low go up.
      names.forEach((name, i) => { name.y = Math.max(name.y, i ? names[i - 1]!.y + gap : top) })
      names.reverse().forEach((name, i) => { name.y = Math.min(name.y, i ? names[i - 1]!.y - gap : bottom) })
      for (const { name, y } of names) add(svg, 'text', { class: 'name', x: right + em * 0.7, y: y + em * 0.35 }, name)
    }
    return svg
  }

  const area = addArea()
  const groups = new Map(some.map(({ i }) => [i, add(area, 'g', { class: `clear s${(i % 4) + 1}${off(-1)}` })]))
  dotsOf(some).forEach(({ series, x, y }, i) => {
    if (!isIn(y)) return
    addMark(groups.get(series.i)!, series.i, X(x), Y(y), r)
    if (i === at) {
      add(svg, 'line', { class: 'rule', x1: X(x), x2: X(x), y1: Y(y), y2: bottom })
      addMark(add(svg, 'g', { class: `s${(series.i % 4) + 1}` }), series.i, X(x), Y(y), r * 2)
    }
    const label = (words?: Theirs): Words => (words ? [words, ' '] : [])
    places.push({ x: X(x), y: Y(y), reach: 24, words: () => [...(p.series.length > 1 ? [nameOf(series), ': '] : []), ...label(o.x), write(x), ', ', ...label(o.y), valueWords(y)] })
  })
  return svg
}
