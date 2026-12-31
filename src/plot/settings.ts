// Reads the settings of ubc-plot from its attributes, and warns about one that it cannot use.
import type { Theirs } from '../language.ts'
import type { Kind, Series } from './data.ts'
import type { Asked, Desk } from './desk.ts'
import type { Settings } from './draw.ts'
import { numberWords, tidy } from './sums.ts'

type Needs = Pick<Desk, 'host'>

class SettingsOfPlot implements Asked {
  #desk: Needs
  /** The ends, `min` or `max`, that a value went over. */
  #short = new Set<string>()

  constructor(desk: Needs) {
    this.#desk = desk
  }

  oneOf(name: string, list: readonly string[]): string {
    const value = this.#desk.host.element.getAttribute(name) ?? list[0]!
    if (list.includes(value)) return value
    this.#warn(`does not know ${name}="${value}". It is one of: ${list.join(', ')}.`)
    return list[0]!
  }

  number(name: string): number | undefined {
    const words = this.#desk.host.element.getAttribute(name)?.trim()
    if (!words) return undefined
    const number = Number(words)
    if (Number.isFinite(number) && (name !== 'bins' || number >= 1)) return number
    this.#warn(`has ${name}="${words}", which is not a number that it can use.`)
    return undefined
  }

  words(name: string): Theirs | undefined {
    const theirs = this.#desk.host.element.getAttribute(name)?.trim()
    return theirs ? { theirs } : undefined
  }

  ends(kind: Kind, series: Series[]): Pick<Settings, 'min' | 'max'> {
    const min = this.number('min')
    const max = this.number('max')
    const isWrong = min !== undefined && max !== undefined && min >= max
    if (kind === 'histogram') {
      if (min !== undefined || max !== undefined) this.#warn('is a histogram, so min and max do nothing.')
    } else if (isWrong) this.#warn('has a min that is not less than its max. The values set the ends.')
    return isWrong ? {} : this.#endsFor(series, min, max)
  }

  /** The ends of the axis that the app gave. One that would hide a value does not count, because the axis always holds all values. */
  #endsFor(series: Series[], min: number | undefined, max: number | undefined): Pick<Settings, 'min' | 'max'> {
    const all = series
      .flatMap(({ points, values, five }) => values ?? five ?? points.flatMap(({ y }) => y ?? []))
      .map(tidy)
    const lowest = all.reduce((a, b) => Math.min(a, b), Infinity)
    const highest = all.reduce((a, b) => Math.max(a, b), -Infinity)
    const check = (name: string, end: number | undefined, value: number, isShort: boolean) => {
      if (!isShort) return end
      // Live data can have another value beyond the end each second.
      if (!this.#short.has(name))
        this.#warn(`has ${name}="${end}", and a value of ${numberWords(value)}. The axis goes on to hold it.`)
      this.#short.add(name)
      return undefined
    }
    return {
      min: check('min', min, lowest, min !== undefined && min > lowest),
      max: check('max', max, highest, max !== undefined && max < highest),
    }
  }

  #warn(text: string): void {
    this.#desk.host.warn(text)
  }
}

/** Makes what reads the settings of one ubc-plot. */
export const makeSettings = (desk: Needs): Asked => new SettingsOfPlot(desk)
