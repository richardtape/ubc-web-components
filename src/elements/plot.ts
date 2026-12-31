import { UbcElement, type Setting } from '../base.ts'
import { showNumbers, showParts, updateReader, writeWords } from '../plot/around.ts'
import { chooseView } from '../plot/choose.ts'
import type { Kind } from '../plot/data.ts'
import type { Desk, Host, View } from '../plot/desk.ts'
import { drawKey } from '../plot/key.ts'
import { plotStyles } from '../plot/looks.ts'
import { makeParts } from '../plot/parts.ts'
import { makePictures } from '../plot/pictures.ts'
import { makeReader } from '../plot/reader.ts'
import { makeSettings } from '../plot/settings.ts'
import { makeSource } from '../plot/source.ts'
import { makeTip } from '../plot/tip.ts'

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
  static styles = plotStyles

  #states = this.attachInternals().states
  /** The parts. src/plot/desk.ts says what each one owns. */
  #desk = this.#makeDesk()
  /** The words that decide how much space the plot needs. */
  #size = ''
  /** The probe is as large as one letter, because a stage changes the size of the words and not of the box. */
  #sizes = new ResizeObserver(() => this.#desk.pictures.draw())

  constructor() {
    super()
    const { parts, tip } = this.#desk
    this.shadowRoot.append(parts.all)
    tip.listen()
    new MutationObserver(() => this.changed()).observe(this, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: ['hidden'],
    })
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#sizes.observe(this.#desk.parts.picture)
    this.#sizes.observe(this.#desk.parts.probe)
  }

  disconnectedCallback(): void {
    this.#sizes.disconnect()
    this.#desk.tip.hide()
  }

  /**
   * The data, as `{ series: [{ name, points }] }` for a line and a scatter, and `{ series: [{ name, values }] }` for a histogram and a box. Give all of it each time.
   * A point is `[x, y]`. The x is a number, an ISO date such as "2026-03-02", or a word. A y of `null` breaks the line.
   * A series can also have `lang`, the language of its name, such as "ar".
   * When a value is wrong, the plot keeps the last good data of this kind. The console names the first wrong value.
   */
  get data(): PlotData | undefined {
    return this.#desk.source.data
  }
  set data(value: PlotData | null | undefined) {
    this.#desk.source.data = value ?? undefined
    this.changed()
  }

  protected render(): void {
    const { parts, pictures } = this.#desk
    const table = this.querySelector('table')
    const view = this.#look(table)
    parts.all.className = `all ${view.isEmpty ? '' : view.layout}`
    const name = writeWords(parts, view, table?.caption)
    showParts(this.#desk, view)
    updateReader(this.#desk, view)
    drawKey(parts.key, view)
    showNumbers(parts, view)
    pictures.show(view, name)
    this.#tellStage(view)
  }

  /** Reads the settings and the data. */
  #look(table: HTMLTableElement | null): View {
    const { asked, source } = this.#desk
    const kind = asked.oneOf('kind', kinds) as Kind
    const layout = asked.oneOf('layout', layouts)
    const isStage = !!this.closest('ubc-stage')
    this.#states[isStage ? 'add' : 'delete']('stage')
    const p = source.read(kind, table)
    return chooseView(this.#desk, { kind, layout, isStage, isSet: source.isSet, p, table })
  }

  /** Says that the plot needs another space, only when it does. */
  #tellStage({ kind, layout, options, cannotRead, isEmpty, series }: View): void {
    const { caption, x, y } = this.#desk.parts
    const size = JSON.stringify([
      kind,
      options.hasDots,
      layout,
      cannotRead,
      isEmpty,
      caption.textContent,
      x.textContent,
      y.textContent,
      series.map(({ name }) => name),
    ])
    if (size !== this.#size) this.send('ubc-refit', null)
    this.#size = size
  }

  #makeDesk(): Desk {
    // Each part reads another part only when it works, and all of them are here by then.
    const reader = makeReader(() => this.#desk.pictures.draw())
    const host: Host = { element: this, warn: (text) => this.warn(text) }
    const desk = { host, reader, parts: makeParts(reader) } as Desk
    desk.asked = makeSettings(desk)
    desk.source = makeSource(desk)
    desk.pictures = makePictures(desk)
    desk.tip = makeTip(desk)
    return desk
  }
}
