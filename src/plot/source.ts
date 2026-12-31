// What ubc-plot draws: the data of the app, or the table of the page. Wrong data keeps the last good data.
import type { PlotData } from '../elements/plot.ts'
import { fromData, fromTable, type Kind, type Plotted } from './data.ts'
import type { Desk, Source } from './desk.ts'

type Needs = Pick<Desk, 'host'>

class SourceOfPlot implements Source {
  #desk: Needs
  data: PlotData | undefined
  /** What the plot read from the last data that was right. The app can change its own object. */
  #good: { kind: Kind; p: Plotted } | undefined
  /** Live data can have another wrong value each second. */
  #hasWarned = false

  constructor(desk: Needs) {
    this.#desk = desk
  }

  get isSet(): boolean {
    return this.data !== undefined
  }

  read(kind: Kind, table: HTMLTableElement | null): Plotted | undefined {
    if (!this.isSet) {
      const found = table ? fromTable(table, kind) : undefined
      if (typeof found !== 'string') return found
      this.#desk.host.warn(`cannot read its table: ${found}`)
      return undefined
    }
    const found = fromData(this.data, kind)
    if (typeof found !== 'string') this.#good = { kind, p: found }
    else {
      if (!this.#hasWarned) this.#desk.host.warn(`cannot read its data: ${found}`)
      this.#hasWarned = true
    }
    return this.#good?.kind === kind ? this.#good.p : undefined
  }
}

/** Makes the source of the data of one ubc-plot. */
export const makeSource = (desk: Needs): Source => new SourceOfPlot(desk)
