import { UbcElement, setText, type Setting } from '../base.ts'
import { setLanguage, setWords, type Theirs } from '../language.ts'
import { wordsIn } from '../table.ts'
import { fromData, fromTable, headsOf, isPlot, type Kind, type Plotted, type Series } from '../plot/data.ts'
import {
  add,
  addLine,
  addMark,
  drawPanel,
  lookOf,
  move,
  nameOf,
  setAll,
  widthOf,
  type Picture,
  type Place,
  type Settings,
} from '../plot/draw.ts'
import { fillTable } from '../plot/numbers.ts'
import { makePart, makeReader } from '../plot/reader.ts'
import { numberWords, tidy } from '../plot/sums.ts'
import { quietButton } from '../quiet.ts'

export type PlotX = number | string
/** `points` is for a line and a scatter, and `values` for a histogram and a box. */
export type PlotSeries = {
  name: string
  points?: [x: PlotX, y: number | string | null][]
  values?: (number | string | null)[]
  lang?: string
}
export type PlotData = { series: PlotSeries[] }

const kinds: readonly string[] = ['line', 'scatter', 'histogram', 'box']
const layouts: readonly string[] = ['plain', 'reader', 'panels']

/**
 * A line, scatter, histogram or box plot. It always has its numbers as a table, under "The numbers".
 *
 * Put a table in it, or give it `data`. Do not do both: the plot does not read the rows of its table after the app sets `data`.
 * The caption of the table is the name of the picture, also with `data`.
 *
 * Before there is data, it keeps the room of the picture and of "The numbers". The first data can still add a key, the words of an axis
 * from a heading, or room for many groups. Give `x-label`, `y-label` and `unit` to have those words from the start.
 *
 * A quartile is between two values, by linear interpolation, as in `QUARTILE.INC` of Excel. A bin has its lower edge and not
 * its upper one, and the last bin has both. A bar for one whole number has that number only.
 * @element ubc-plot
 * @attr {"line"|"scatter"|"histogram"|"box"} kind - What it draws. The default is "line".
 * @attr {"plain"|"reader"|"panels"} layout - How it stands. The default is "plain".
 * @attr {string} x-label - The words below the x axis. The default is the heading of the first column, when it says that.
 * @attr {string} y-label - The words above the y axis. The default is the heading of the only column of values.
 * @attr {string} unit - The unit of the values, such as "°C". In a histogram it is what is counted, such as "students".
 * @attr {number} min - The low end of the axis of values. The axis always holds each value, so it can start lower. On a histogram it does nothing: that always starts at 0.
 * @attr {number} max - The high end of the axis of values. The axis always holds each value, so it can end higher. On a histogram it does nothing.
 * @attr {number} bins - How many bins a histogram has, from 1 to 100. Without it, whole numbers with less than 20 from the lowest to the highest have a bar for each number. For all else, the default follows the number of values.
 * @attr {"all"|"1.5"} whiskers - Where the whiskers of a box end. "all" is the default: at the lowest and the highest value. With "1.5" they end within 1.5 times the length of the box, and each value beyond is a point.
 * @fires {CustomEvent<null>} ubc-refit - The plot needs more or less space than before. `<ubc-stage>` uses this.
 * @slot - A table with a row for each place, and a column for each series. It shows when the script does not load. The plot follows each change in it.
 * @csspart caption - The caption of the table.
 * @csspart key - The names of the series, each with its line and its shape.
 * @csspart picture - The box with the picture.
 * @csspart tip - The values near the pointer.
 * @csspart numbers - The part that opens to show the table.
 */
export class UbcPlot extends UbcElement {
  static tag = 'ubc-plot'
  static observedAttributes = ['kind', 'layout', 'x-label', 'y-label', 'unit', 'min', 'max', 'bins', 'whiskers']
  // The settings, as properties. `define` makes them from the attributes.
  declare kind: Kind | null | undefined
  declare layout: 'plain' | 'reader' | 'panels' | null | undefined
  declare xLabel: Setting
  declare yLabel: Setting
  declare unit: Setting
  declare min: Setting<number>
  declare max: Setting<number>
  declare bins: Setting<number>
  declare whiskers: 'all' | '1.5' | null | undefined
  static styles = `
    :host { display: block; min-inline-size: 0; margin-block-end: var(--ubc-space-4); font-size: var(--ubc-stage-size, var(--ubc-text-m)); line-height: 1.5; overflow-wrap: anywhere }
    /* A container has no width of its own. In a row of other parts it asks for the second width. */
    .all { container-type: inline-size; contain-intrinsic-inline-size: min(30rem, 80vw); display: flex; flex-direction: column }
    p, ul, dl, dd { margin: 0; padding: 0 }
    .caption { margin-block-end: 0.5em }
    .caption, .x, .y, .none, dt, label { color: var(--ubc-color-muted) }
    .x, .y, .picture { font-size: 0.875em }
    .x { text-align: center }
    .key { display: flex; flex-wrap: wrap; gap: 0.25em 1.25em; margin-block-end: 0.5em; list-style: none; font-weight: 650 }
    .key li { display: flex; align-items: center; gap: 0.5em }
    .key svg { flex: none; inline-size: 2.125em; block-size: 1em }
    .key path { font-size: 14px } /* it is as large as the picture of 34 by 16 */

    /* The picture never changes the size of its box, or it would draw again and again. */
    .picture { position: relative; block-size: 21.4em }
    @container (width > 32.5em) { .picture { block-size: 28.5em } }
    .picture svg[role] { position: absolute; inset: 0; max-inline-size: 100%; direction: ltr }
    .probe { position: absolute; inline-size: 1em; block-size: var(--ubc-plot-point-size, 0.6em); visibility: hidden }
    .none { position: absolute; inset: 0; display: grid; place-content: center }
    text { fill: var(--ubc-color-muted) }
    .name, .count { fill: var(--ubc-color-text); font-weight: 700 }
    .name { paint-order: stroke; stroke: var(--ubc-color-page); stroke-width: 0.5em; stroke-linejoin: round } /* a line stops before the letters */
    .grid { stroke: var(--ubc-plot-grid, var(--ubc-color-line)) }
    .zero { stroke: var(--ubc-color-control) }
    .rule { stroke: var(--ubc-color-text) }
    .s1 { color: var(--ubc-plot-1, var(--ubc-color-action)) }
    .s2 { color: var(--ubc-plot-2, light-dark(#d4580a, #e76624)) }
    .s3 { color: var(--ubc-plot-3, light-dark(#00a088, #00a888)) }
    .s4 { color: var(--ubc-plot-4, light-dark(#8a3ffc, #c77dff)) }
    .bars { color: var(--ubc-plot-bar, var(--ubc-plot-1, var(--ubc-color-action))) }
    .mark, .bar { fill: currentColor }
    .line, .whisker, .box { fill: none; stroke: currentColor; stroke-width: 0.15em }
    .line { stroke-width: var(--ubc-plot-line-width, calc(1.5px + 0.07em)); stroke-linejoin: round }
    .clear .mark, .reader .line ~ .mark, .off :is(.mark, .bar) { fill-opacity: 0.45; stroke: currentColor; stroke-width: 0.11em } /* points that cover each other both show */
    .box { fill: color-mix(in oklab, currentColor 30%, var(--ubc-color-page)) }
    .middle { stroke: var(--ubc-color-text); stroke-width: 0.3em }
    /* In the reader the place has a full fill, and all else keeps its edge. */
    .off :is(.mark, .bar) { fill-opacity: 0.2 }
    .off .box { fill: var(--ubc-color-page) }
    .on .box { fill: currentColor }
    .on .middle { stroke: var(--ubc-color-page) }

    /* A small plot for each series, all on one scale. */
    .panels > .picture { display: grid; block-size: auto }
    .small { display: grid; gap: 1.25em 2em }
    .panel { display: flex; flex-direction: column; min-inline-size: 0; break-inside: avoid; color: var(--ubc-color-text) }
    .title { font-size: 1.285em; font-weight: 700 }
    .plot { position: relative; flex: 1 0 var(--high) }

    ${quietButton}
    .reader > .picture { block-size: 18.6em }
    @container (width > 32.5em) { .reader > .picture { block-size: 24.3em } }
    .read, dl { display: flex; flex-wrap: wrap; align-items: end; gap: 0.5em 1.75em }
    .read { min-block-size: 4.5em; margin-block-end: 0.75em }
    .now { min-inline-size: 4.5ch; font-size: 2.25em; font-weight: 800; line-height: 1.1 }
    dt { display: flex; align-items: center; gap: 0.375em }
    dt svg { flex: none; inline-size: 1.125em; block-size: 1em }
    dd { font-size: 1.375em; font-weight: 700; font-variant-numeric: tabular-nums }
    /* The longest words of all places hold the room. */
    .now, dd { display: grid }
    :is(.now, dd) > span, :is(.now, dd)::after { grid-area: 1 / 1 }
    :is(.now, dd)::after { content: attr(data-most); visibility: hidden }
    .slide { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 0.75em; margin-block: 0.75em; direction: ltr } /* as the picture */
    .slide button { flex: none; min-inline-size: clamp(44px, 16cqi, 3rem); padding: 0; font-size: 1.375em }
    [aria-disabled="true"] { opacity: 0.55; cursor: not-allowed }
    @container (width < 20em) { label { order: -1; flex: 0 0 100% } }
    input { flex: 1; min-inline-size: 4em; min-block-size: max(44px, 2.75rem); margin: 0; accent-color: var(--ubc-color-action); cursor: pointer }

    .tip { position: absolute; z-index: 1; inline-size: max-content; max-inline-size: min(17rem, 90vw); padding: 0.5rem 0.75rem; border: 1px solid transparent; border-radius: var(--ubc-radius); background: var(--ubc-color-text); color: var(--ubc-color-page); line-height: 1.4 }
    .tip::before { content: ""; position: absolute; z-index: -1; inset: 0 -14px } /* the pointer can cross the space to the line */

    summary { display: flex; align-items: center; inline-size: fit-content; min-block-size: max(44px, 2.75rem); margin-block-start: 0.5em; color: var(--ubc-color-action); font-weight: 700; cursor: pointer }
    summary::-webkit-details-marker { display: none }
    summary::before { content: ""; inline-size: 0.4em; block-size: 0.6em; margin-inline-end: 0.6em; background: currentColor; clip-path: polygon(0 0, 100% 50%, 0 100%); forced-color-adjust: none }
    [open] > summary::before { rotate: 90deg }
    .numbers { overflow-x: auto }
    table { margin-block-end: 1em; border-collapse: collapse; overflow-wrap: normal; font-variant-numeric: tabular-nums }
    th, td { padding: 0.5em 0.75em; border-block-end: 1px solid var(--ubc-color-line); text-align: end }
    :first-child:is(th, td) { padding-inline-start: 0; text-align: start }

    /* The words stop at a size for the back row, and the picture gets the rest of the height. */
    :host(:state(stage)) { flex: 1 0 auto; display: flex; flex-direction: column; margin: 0; font-size: min(var(--ubc-stage-size, var(--ubc-text-m)), max(24px, 3.4vh)); line-height: 1.25 }
    :host(:state(stage)) :is(.all, .picture) { flex: 1 0 auto }
    :host(:state(stage)) .picture { block-size: auto; min-block-size: 11em }
    :host(:state(stage)) :is(.picture, .x, .y, .caption) { font-size: 1em }
    :host(:state(stage)) .caption { order: 1 }
    :host(:state(stage)) :is(.read, .slide) { min-block-size: 0; margin-block: 0.25em }

    @media (forced-colors: active) {
      .s1, .s2, .s3, .s4, .bars { color: CanvasText }
      .rule, .middle, .grid { stroke: CanvasText }
      .grid { stroke-dasharray: 1 3 }
      text, .name, .count { fill: CanvasText }
      .name { stroke: Canvas }
      .box, .off .box { fill: Canvas }
      .on .middle { stroke: Canvas }
    }
  `
  #data: PlotData | undefined
  /** What the plot read from the last data that was right. The app can change its own object. */
  #good: { kind: Kind; p: Plotted } | undefined
  /** The app set the data, so the rows of the table do not matter. */
  get #isSet() {
    return this.#data !== undefined
  }
  /** Live data can have another wrong value each second. */
  #hasWarned = false
  /** The ends, `min` or `max`, that a value went over. */
  #short = new Set<string>()
  #caption = makePart('caption')
  #key = makePart('key', 'ul')
  #y = makePart('y')
  #picture = makePart('picture', 'div')
  #none = makePart('none')
  #panels = makePart('small', 'div')
  #note = makePart('note')
  #probe = makePart('probe', 'div')
  #tip = makePart('tip', 'div')
  #x = makePart('x')
  #reader = makeReader(() => this.#paint())
  /** What it draws now. */
  #layout = 'plain'
  #all = makePart('all', 'div')
  #details = document.createElement('details')
  #numbers = makePart('numbers', 'div')
  #made = document.createElement('table')
  #slot = document.createElement('slot')
  #states = this.attachInternals().states
  #plotted: Plotted | undefined
  #options: Settings = { kind: 'line' }
  /** One picture, or one for each panel. */
  #svgs: Picture[] = []
  #name = ''
  /** When it drew. */
  #last = 0
  /** Where the pointer was when the tip came. */
  #pointer = { clientX: 0, clientY: 0 }
  #found: Place | undefined
  /** The words that decide how much space the plot needs. */
  #size = ''
  /** The probe is as large as one letter, because a stage changes the size of the words and not of the box. */
  #sizes = new ResizeObserver(() => this.#paint())

  constructor() {
    super()
    for (const part of [this.#caption, this.#key, this.#picture, this.#tip]) part.part.add(part.className)
    this.#details.part.add('numbers')
    this.#key.setAttribute('role', 'list') // Safari takes the role away from a list with no markers
    setWords(this.#none, ['No data yet'])
    setWords(this.#note, ['Each circle is one value. The line is the middle.'])
    const summary = document.createElement('summary')
    setWords(summary, ['The numbers'])
    this.#numbers.tabIndex = 0
    this.#numbers.role = 'region'
    this.#numbers.ariaLabel = 'The numbers'
    this.#numbers.append(this.#made, this.#slot)
    this.#tip.hidden = true
    this.#picture.append(this.#probe, this.#none, this.#panels, this.#tip)
    this.#details.append(summary, this.#numbers)
    this.#all.append(
      this.#caption,
      this.#reader.read,
      this.#key,
      this.#y,
      this.#picture,
      this.#x,
      this.#note,
      this.#reader.slide,
      this.#details,
    )
    this.shadowRoot.append(this.#all)
    for (const name of ['pointermove', 'pointerdown'] as const)
      this.#picture.addEventListener(name, (event) => {
        if (!event.composedPath().includes(this.#tip)) this.#point(event)
      })
    // A finger leaves at the end of each tap, and the tip stays.
    this.#picture.addEventListener('pointerleave', ({ pointerType }) => {
      if (pointerType !== 'touch') this.#hide()
    })
    new MutationObserver(() => this.changed()).observe(this, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: ['hidden'],
    })
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#sizes.observe(this.#picture)
    this.#sizes.observe(this.#probe)
  }

  disconnectedCallback(): void {
    this.#sizes.disconnect()
    this.#hide()
  }

  /**
   * The data, as `{ series: [{ name, points }] }` for a line and a scatter, and `{ series: [{ name, values }] }` for a histogram and a box. Give all of it each time.
   * A point is `[x, y]`. The x is a number, an ISO date such as "2026-03-02", or a word. A y of `null` breaks the line.
   * A series can also have `lang`, the language of its name, such as "ar".
   * When a value is wrong, the plot keeps the last good data of this kind. The console names the first wrong value.
   */
  get data(): PlotData | undefined {
    return this.#data
  }
  set data(value: PlotData | null | undefined) {
    this.#data = value ?? undefined
    this.changed()
  }

  protected render(): void {
    const kind = this.#oneOf('kind', kinds) as Kind
    const layout = this.#oneOf('layout', layouts)
    const isStage = !!this.closest('ubc-stage')
    this.#states[isStage ? 'add' : 'delete']('stage')
    const table = this.querySelector('table')
    const p = this.#read(kind, table)
    const cannotRead = !this.#isSet && !!table && !p
    const { series = [] } = p ?? {}
    const count = series.reduce(
      (sum, { points, values, bins, five }) =>
        sum + (values ?? bins ?? five ?? points.filter(({ y }) => y !== null)).length,
      0,
    )
    const isEmpty = !count
    this.#plotted = isEmpty ? undefined : p
    if (count > 2000)
      this.warn('has more than 2,000 values, so it can be slow. Give it fewer, such as the mean of each day.')
    const isMany = isPlot(kind) && series.length > 4
    if (isMany && layout !== 'panels')
      this.warn(`has ${series.length} series, and only four looks. Use layout="panels".`)
    this.#layout = isMany ? 'panels' : layout
    this.#all.className = `all ${isEmpty ? '' : this.#layout}`
    const isReader = this.#layout === 'reader'
    const isPanels = this.#layout === 'panels'
    const isTukey = this.#oneOf('whiskers', ['all', '1.5']) === '1.5'
    if (isTukey && kind === 'box' && series.some(({ five }) => five))
      this.warn('has five numbers for a group, so whiskers="1.5" does nothing. It needs each value.')

    const min = this.#number('min')
    const max = this.#number('max')
    const isWrong = min !== undefined && max !== undefined && min >= max
    if (kind === 'histogram') {
      if (min !== undefined || max !== undefined) this.warn('is a histogram, so min and max do nothing.')
    } else if (isWrong) this.warn('has a min that is not less than its max. The values set the ends.')
    const ends = isWrong ? {} : this.#endsFor(series, min, max)
    const bins = this.#number('bins')
    const unit = this.#own('unit')?.theirs ?? ''
    const heads = table && !this.#isSet ? headsOf(table) : []
    const [x, y] = this.#labels(kind, series, heads)
    const hasDots = kind === 'box' && isPanels && series.every(({ values }) => values && values.length <= 40)
    this.#note.hidden = !hasDots || isEmpty
    this.#options = { kind, hasDots, isTukey, unit, x, y, bins, ...ends }

    const caption = table?.caption
    setText(this.#caption, caption ? wordsIn(caption) : '')
    setLanguage(this.#caption, caption?.lang)
    const across = kind === 'box' // its values are on the x axis
    const withUnit = (words: Theirs | undefined, hasUnit: boolean) => [
      ...(words ? [words] : []),
      ...(hasUnit && unit ? [words ? ', ' : '', { theirs: unit }] : []),
    ]
    setWords(this.#x, withUnit(x, across))
    setWords(this.#y, withUnit(y, !across))
    const list = (words: (string | null)[]) => words.filter(Boolean).join(', ')
    this.#name =
      this.#caption.textContent ||
      list([this.#y.textContent, this.#x.textContent]) ||
      list(series.map(({ name }) => name)) ||
      'Plot'

    for (const part of [this.#caption, this.#x, this.#y]) part.hidden = !part.textContent || cannotRead
    this.#picture.hidden = cannotRead
    this.#picture.style.minBlockSize =
      across && !isPanels ? `${isStage ? series.length + 7 : series.length * 3.4 + 3}em` : '' // each group has room for its name and its box
    this.#none.hidden = !isEmpty
    this.#details.hidden = isStage || cannotRead
    this.#reader.read.hidden = this.#reader.slide.hidden = !isReader || cannotRead
    // Their room stays, so the first data does not move the page.
    for (const part of [this.#reader.read, this.#reader.slide, this.#details])
      part.style.visibility = isEmpty ? 'hidden' : ''
    // The x axis of a box has its values, so the heading of its groups is another one.
    const place = across ? series[0]?.five && heads[0]?.name && nameOf(heads[0]) : x
    if (isReader && !isEmpty)
      this.#reader.update(
        p!,
        this.#options,
        [place || (across ? 'Group' : 'Place')],
        `700 16px ${getComputedStyle(this).fontFamily}`,
      )
    // In the reader, the names of the lines are with their values.
    this.#key.replaceChildren(
      ...(isPlot(kind) && series.length > 1 && !isPanels && !(isReader && kind === 'line')
        ? series.map((each, i) => {
            const [item, name] = [document.createElement('li'), document.createElement('bdi')]
            const svg = add(item, 'svg', {
              viewBox: '0 0 34 16',
              class: `${kind === 'scatter' ? 'clear ' : ''}${lookOf(i)}`,
              'aria-hidden': 'true',
            })
            if (kind === 'line') addLine(svg, i, 'M0 8H34', 14)
            addMark(svg, i, 17, 8, 5)
            name.textContent = each.name
            setLanguage(name, each.lang)
            item.append(name)
            return item
          })
        : []),
    )

    this.#key.hidden = !this.#key.childElementCount

    // A screen reader does not find the sums in the picture, so raw values get a table of them too.
    const hasMade = this.#isSet || series.some(({ values }) => values)
    this.#made.hidden = !hasMade
    if (hasMade && p) fillTable(this.#made, p, this.#options)
    this.#slot.hidden = this.#isSet
    // A wrong table shows in the open, in the same box that scrolls.
    const home = cannotRead ? this.#details.parentElement! : this.#details
    if (this.#numbers.parentElement !== home) home.append(this.#numbers)
    this.#paint(true)

    const size = JSON.stringify([
      kind,
      hasDots,
      this.#layout,
      cannotRead,
      isEmpty,
      this.#caption.textContent,
      this.#x.textContent,
      this.#y.textContent,
      series.map(({ name }) => name),
    ])
    if (size !== this.#size) this.send('ubc-refit', null)
    this.#size = size
  }

  /** The data of the app, or of the table. When it is wrong, it warns. */
  #read(kind: Kind, table: HTMLTableElement | null): Plotted | undefined {
    if (!this.#isSet) {
      const found = table ? fromTable(table, kind) : undefined
      if (typeof found !== 'string') return found
      this.warn(`cannot read its table: ${found}`)
      return undefined
    }
    const found = fromData(this.#data, kind)
    if (typeof found !== 'string') this.#good = { kind, p: found }
    else {
      if (!this.#hasWarned) this.warn(`cannot read its data: ${found}`)
      this.#hasWarned = true
    }
    return this.#good?.kind === kind ? this.#good.p : undefined
  }

  /** A setting with a list of values. The first is the default. */
  #oneOf(name: string, list: readonly string[]): string {
    const value = this.getAttribute(name) ?? list[0]!
    if (list.includes(value)) return value
    this.warn(`does not know ${name}="${value}". It is one of: ${list.join(', ')}.`)
    return list[0]!
  }

  #number(name: string): number | undefined {
    const words = this.getAttribute(name)?.trim()
    if (!words) return undefined
    const number = Number(words)
    if (Number.isFinite(number) && (name !== 'bins' || number >= 1)) return number
    this.warn(`has ${name}="${words}", which is not a number that it can use.`)
    return undefined
  }

  /** The ends of the axis that the app gave. One that would hide a value does not count, because the axis always holds all values. */
  #endsFor(
    series: Series[],
    min: number | undefined,
    max: number | undefined,
  ): { min?: number | undefined; max?: number | undefined } {
    const all = series
      .flatMap(({ points, values, five }) => values ?? five ?? points.flatMap(({ y }) => y ?? []))
      .map(tidy)
    const lowest = all.reduce((a, b) => Math.min(a, b), Infinity)
    const highest = all.reduce((a, b) => Math.max(a, b), -Infinity)
    const check = (name: string, end: number | undefined, value: number, isShort: boolean) => {
      if (!isShort) return end
      // Live data can have another value beyond the end each second.
      if (!this.#short.has(name))
        this.warn(`has ${name}="${end}", and a value of ${numberWords(value)}. The axis goes on to hold it.`)
      this.#short.add(name)
      return undefined
    }
    return {
      min: check('min', min, lowest, min !== undefined && min > lowest),
      max: check('max', max, highest, max !== undefined && max < highest),
    }
  }

  #own(name: string): Theirs | undefined {
    const theirs = this.getAttribute(name)?.trim()
    return theirs ? { theirs } : undefined
  }

  /** The words of the two axes: from the app, or from a heading that says it. */
  #labels(kind: Kind, series: Series[], heads: Series[]): (Theirs | undefined)[] {
    const [only] = series.length === 1 ? series : []
    const isRaw = kind === 'box' || (kind === 'histogram' && !series[0]?.bins)
    const isGrouped = kind === 'scatter' && heads.length === 3 && heads[1]!.name !== series[0]?.name
    const x = !isRaw ? heads[0] : kind === 'histogram' ? only : undefined
    const y = isGrouped ? heads[1] : isRaw ? undefined : only
    const words = (name: string, head: Series | undefined) => this.#own(name) ?? (head?.name ? nameOf(head) : undefined)
    return [words('x-label', x), words('y-label', y)]
  }

  /** Draws the picture for the room that it has now. All words are the new ones at once. After new data, the marks can move for 200 ms. */
  #paint(isNew = false): void {
    // Read first. An empty picture makes the page short, and a read then moves a person who scrolled down.
    const { clientWidth } = this.#picture
    const look = getComputedStyle(this.#probe)
    const em = parseFloat(look.fontSize)
    const p = this.#plotted
    // A picture that is younger than a move can still be moving. Then the new one is there at once.
    const now = Date.now()
    const old = isNew && now > this.#last + 200 && !matchMedia('(prefers-reduced-motion)').matches ? this.#svgs : []
    this.#last = now
    for (const svg of this.#svgs) svg.remove()
    this.#svgs = []
    this.#panels.replaceChildren()
    if (!p || !clientWidth) return this.#hide()
    const { series } = p
    // On a stage this does not depend on the size of the words, or the key would come and go while the stage fits them.
    const isStage = this.matches(':state(stage)')
    const isWider = (letters: number) => clientWidth > (isStage ? 600 : em * letters)
    const ends =
      this.#layout === 'plain' &&
      this.#options.kind === 'line' &&
      series.length > 1 &&
      isWider(37) &&
      series.every(({ name }) => widthOf(name, `700 ${em}px ${look.fontFamily}`) < em * 10)
    this.#key.hidden = ends || !this.#key.childElementCount
    const isPanels = this.#layout === 'panels'
    const rooms = isPanels ? this.#addPanels(p, isWider(50), isStage) : [this.#picture]
    this.#svgs = rooms.map((room, i) => {
      const svg = drawPanel(p, {
        ...this.#options,
        only: isPanels ? i : undefined,
        at: this.#layout === 'reader' ? this.#reader.at : undefined,
        width: room.clientWidth,
        height: room.clientHeight,
        em,
        ends,
        isBeside: isStage && !isPanels,
        font: look.fontFamily,
        point: parseFloat(look.blockSize),
      })
      const { name, lang } = (isPanels && series[i]) || { name: '', lang: this.#caption.lang }
      svg.ariaLabel = name || this.#name
      setLanguage(svg, lang)
      room.prepend(svg)
      return svg
    })
    this.#found = undefined
    if (!this.#tip.hidden) this.#point(this.#pointer)
    move(old, this.#svgs)
  }

  /** Makes a place for the plot of each series: four stand two by two, and the others up to four in a row. */
  #addPanels({ series }: Plotted, isWide: boolean, isStage: boolean): HTMLElement[] {
    const { length } = series
    const columns = !isWide ? 1 : length === 4 ? 2 : length % 4 ? Math.min(length, 3) : 4
    const { style } = this.#panels
    style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`
    style.setProperty(
      '--high',
      `${isStage && isWide ? 5 : this.#options.kind === 'box' ? 7.9 : isWide ? 17.9 : 12.9}em`,
    )
    return series.map(({ name, lang }) => {
      const [panel, title, room] = [makePart('panel', 'div'), makePart('title'), makePart('plot', 'div')]
      title.textContent = name
      setLanguage(title, lang)
      panel.append(title, room)
      this.#panels.append(panel)
      return room
    })
  }

  /** Shows the values that are nearest to the pointer. */
  #point({ clientX, clientY }: { clientX: number; clientY: number }): void {
    const picture = this.#picture.getBoundingClientRect()
    const svg = this.#svgs.find((each) => {
      const { left, right, top, bottom } = each.getBoundingClientRect()
      return clientX >= left && clientX <= right && clientY >= top && clientY <= bottom
    })
    if (!svg) return this.#hide()
    const { left, top } = svg.getBoundingClientRect()
    let found: Place | undefined
    let nearest = Infinity
    svg.places.forEach((place) => {
      const { x = clientX - left, y = clientY - top, reach } = place
      const far = Math.hypot(x - clientX + left, y - clientY + top)
      if (far <= reach && far < nearest) [found, nearest] = [place, far]
    })
    if (!found) return this.#hide()
    this.#pointer = { clientX, clientY }
    // At the same place the tip stays where it is, so the pointer can go to it.
    if (found === this.#found) return
    this.#found = found
    const { x, words } = found
    const isLine = this.#options.kind === 'line'
    setWords(this.#tip, words())
    this.#tip.hidden = false
    const { style } = this.#tip
    const { clientWidth } = document.documentElement
    // The tip of a line stands beside it, on the side with more room, so the values there stay in sight.
    const line = left + (x ?? 0)
    const room = Math.max(line, clientWidth - line) - 18
    const isBeside = isLine && room > parseFloat(getComputedStyle(this.#tip).fontSize) * 9
    style.maxInlineSize = isBeside ? `min(17rem, ${room}px)` : ''
    const { offsetWidth, offsetHeight } = this.#tip
    const middle = isBeside ? line + (offsetWidth / 2 + 12) * (line * 2 > clientWidth ? -1 : 1) : clientX
    const above = (isLine ? top + 6 : clientY) - offsetHeight - 12
    style.left = `${Math.max(6, Math.min(clientWidth - offsetWidth - 6, middle - offsetWidth / 2)) - picture.left}px`
    style.top = `${(isBeside ? Math.max(6, top) : above < 6 ? clientY + 12 : above) - picture.top}px`
    this.#hideRules()
    const rule = isLine && this.#layout !== 'reader' && svg.querySelector('.rule')
    if (rule) setAll(rule, { x1: x!, x2: x!, visibility: 'visible' })
    document.addEventListener('keydown', this.#leave)
    document.addEventListener('pointerdown', this.#leave)
  }

  /** Escape, or a press at another place. */
  #leave = (event: Event) => {
    if (event instanceof KeyboardEvent ? event.key === 'Escape' : !event.composedPath().includes(this.#picture))
      this.#hide()
  }

  /** The upright lines that follow the pointer. In the reader the line marks the place, and stays. */
  #hideRules(): void {
    if (this.#layout !== 'reader')
      for (const svg of this.#svgs) svg.querySelector('.rule')?.setAttribute('visibility', 'hidden')
  }

  #hide(): void {
    this.#found = undefined
    this.#tip.hidden = true
    this.#hideRules()
    document.removeEventListener('keydown', this.#leave)
    document.removeEventListener('pointerdown', this.#leave)
  }
}
