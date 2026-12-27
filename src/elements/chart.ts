import { UbcElement, drawEach, setText, type Setting } from '../base.ts'
import { languageOf, plain, setLanguage, setWords, type Theirs, type Words } from '../language.ts'
import { dataRows, isBroken, numberIn, wordsIn } from '../table.ts'

export type ChartRow = { label: string; count: number; lang?: string }

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0
/** Some databases give a count as text. Text with only digits means one number, and any other text can mean something else. */
const numberOf = (count: unknown) => (typeof count === 'string' && /^\d+$/.test(count) ? Number(count) : count)
/** A label from a database can be a number, such as a year, or nothing. */
const textOf = (label: unknown) => (label === null ? '' : Number.isFinite(label) ? String(label) : label)
const isRow = (row: { label: unknown; count: unknown }): row is ChartRow =>
  typeof row.label === 'string' && isCount(row.count)
const isRows = (rows: { label: unknown; count: unknown }[]): rows is ChartRow[] => rows.every(isRow)

/** A value, as a developer writes it. */
const show = (value: unknown) =>
  typeof value === 'string'
    ? `"${value.length > 80 ? `${value.slice(0, 79)}…` : value}"`
    : Array.isArray(value)
      ? 'a list'
      : typeof value === 'object' && value
        ? 'an object'
        : String(value)
/** What is wrong with a row that is not one. */
function faultOf(row: { label?: unknown; count?: unknown } | null | undefined): string {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) return `is ${show(row)}`
  return typeof textOf(row.label) === 'string' ? `has the count ${show(row.count)}` : `has the label ${show(row.label)}`
}

/** The chart keeps its own rows, so a change that the app makes to a list does not go round the check. */
const copyOf = (rows: ChartRow[]): ChartRow[] => rows.map((row) => ({ ...row }))
/** The language of a row is left out when it has none, or when it is not text. */
const rowOf = (label: unknown, count: unknown, lang: unknown) => ({
  label,
  count,
  ...(typeof lang === 'string' && lang && { lang }),
})

/** The rows of a table with a label and a number in each row, or undefined when a row has something else. */
function rowsIn(table: HTMLTableElement): ChartRow[] | undefined {
  const rows = dataRows(table).map(({ cells }) => {
    const [label, count] = [...cells].filter((cell) => !cell.hidden)
    const holder = label?.closest('[lang]')
    return rowOf(
      label && wordsIn(label),
      count && !isBroken(count) ? numberIn(wordsIn(count)) : undefined,
      label && holder && table.contains(holder) && languageOf(label),
    )
  })
  return isRows(rows) ? rows : undefined
}

const inWords = (count: number) => count.toLocaleString('en')
const nameOf = ({ label }: ChartRow) => (label.trim() ? label : '(no label)')

/** The least time between two announcements, in ms. */
const quietTime = 5000
/** How long a bar takes to move, in ms. */
const moveTime = 200

/**
 * Bars that compare how many people gave each answer. Each bar has its label and its number in the open.
 * On a `<ubc-stage>` the chart fills the space, and its words are as large as the space allows.
 *
 * Give it `rows`, or put a table in it. Do not do both: the chart does not read its table after the app sets `rows`.
 * @element ubc-chart
 * @attr {number} total - The count that makes a full bar, such as the number of people. The default is the sum of the counts. With a total, a screen reader says each count as "5 of 24".
 * @attr {string} unit - What is counted, in the plural. The default is "answers".
 * @fires {CustomEvent<null>} ubc-refit - The chart needs more or less space than before. `<ubc-stage>` uses this.
 * @slot - A table with a label and a number in each row, such as `<tr><th scope="row">Ozone</th><td>1</td></tr>`. It shows when the script does not load. The chart follows each change in it. A caption stays above the bars.
 * @csspart caption - The caption of the table.
 * @csspart row - A row: a bar and its words.
 * @csspart track - The full length behind a bar.
 * @csspart bar - The drawn part of a bar.
 * @csspart label - The label of a row.
 * @csspart count - The number of a row.
 * @csspart none - The words that say that there are no answers yet.
 */
export class UbcChart extends UbcElement {
  static tag = 'ubc-chart'
  static observedAttributes = ['total', 'unit']
  // The settings, as properties. `define` makes them from the attributes.
  declare total: Setting<number>
  declare unit: Setting
  static styles = `
    :host {
      display: flex;
      flex-direction: column;
      position: relative;
      min-inline-size: 0;
      margin-block-end: var(--ubc-space-4);
      font-size: var(--ubc-stage-size, var(--ubc-text-m));
      line-height: 1.25;
      overflow-wrap: anywhere;
    }
    p, ul { margin: 0; padding: 0 }
    ul { flex: 1 0 auto; display: grid; gap: var(--ubc-chart-gap, max(0.3em, 0.5rem)) }
    li {
      position: relative;
      isolation: isolate;
      display: grid;
      grid-template-columns: minmax(0, 1fr) fit-content(60%);
      gap: 0.75em;
      align-items: var(--ubc-chart-words-align, center);
      min-block-size: var(--ubc-chart-row-height, 3rem);
      padding: max(0.25em, 0.5rem) var(--ubc-chart-words-inset, max(0.8em, 1rem));
      padding-block-end: calc(max(0.25em, 0.5rem) + var(--ubc-chart-bar-room, 0px));
    }
    .track {
      position: absolute;
      z-index: -1;
      inset: auto 0 0;
      block-size: var(--ubc-chart-bar-size, 100%);
      overflow: hidden;
      border-radius: var(--ubc-chart-radius, var(--ubc-radius));
      background: var(--ubc-chart-track, var(--ubc-color-page));
      box-shadow: inset 0 0 0 1px var(--ubc-chart-edge, var(--ubc-color-line));
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact; /* paper leaves backgrounds out, and a bar is one */
    }
    .bar {
      position: absolute;
      inset-block: 0;
      inset-inline-start: 0;
      border-radius: var(--ubc-chart-bar-radius, 0px);
      background: var(--ubc-chart-bar, light-dark(color(from oklch(from var(--ubc-color-action) 0.65 min(c * 0.85, 0.145) h) xyz-d65 calc(x * 0.2723 / y) 0.2723 calc(z * 0.2723 / y)), color(from oklch(from var(--ubc-color-action) 0.55 min(c * 1.5, 0.156) h) xyz-d65 calc(x * 0.164 / y) 0.164 calc(z * 0.164 / y))));
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .label { font-weight: var(--ubc-chart-label-weight, 650) }
    .count { font-weight: var(--ubc-chart-count-weight, 800); font-variant-numeric: tabular-nums; text-align: end }
    .caption { padding-block-end: var(--ubc-space-2); color: var(--ubc-color-muted) }
    .none { font-weight: var(--ubc-chart-label-weight, 650) }
    /* Below rows it is a quiet line, so the page changes little when the first answer comes. On a stage it is still 24 px or more. */
    ul:not([hidden]) + .none { padding-block-start: 0.5em; font-size: max(0.6em, min(1em, 24px)); font-weight: 400; color: var(--ubc-color-muted) }

    /* The person's own colours replace ours. So each bar is a line below its words, with an edge around its full length. */
    @media (forced-colors: active) {
      li { align-items: end; padding-block-end: 0.7em }
      .track { block-size: 0.4em; border: 1px solid CanvasText; background: Canvas }
      .bar { background: CanvasText }
    }
  `
  #rows: ChartRow[] | undefined
  /** The app set the rows, so the table does not matter. */
  #isSet = false
  #caption = document.createElement('p')
  #list = document.createElement('ul')
  #none = document.createElement('p')
  /** It shows the table only while there is nothing better to show. */
  #table = document.createElement('slot')
  #status = document.createElement('p')
  /** The words that decide how much space the chart needs. */
  #size = ''
  #latest: Words = []
  #said: string | undefined
  #isQuiet = false
  /** Live data can have another wrong row each second. */
  #hasWarned = false

  constructor() {
    super()
    for (const [name, part] of Object.entries({ caption: this.#caption, none: this.#none })) {
      part.className = name
      part.part.add(name)
    }
    this.#caption.id = 'caption'
    this.#list.setAttribute('role', 'list') // Safari takes the role away from a list with no markers
    this.#status.className = 'voice'
    this.#status.setAttribute('role', 'status')
    this.shadowRoot.append(this.#caption, this.#list, this.#none, this.#table, this.#status)
    new MutationObserver(() => this.changed()).observe(this, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: ['hidden'],
    })
  }

  /**
   * The bars, from top to bottom: a list of `{ label: string, count: number }`. Give all of them each time. A bar moves when its count is new.
   * A row can also have `lang`, the language of its label, such as "ar". A screen reader then reads the label with the right voice.
   * A count is a number of zero or more, or text with only digits, such as "3". The chart gives it back as a number.
   * A label is text. It can also be a number, or `null`, which shows as "(no label)".
   * With any other value, such as the count "1,250", "3.5" or `null`, the chart does not change. The console names the first wrong row.
   */
  get rows(): ChartRow[] {
    return copyOf(this.#rows ?? [])
  }
  set rows(value: { label: string | number | null; count: number | string; lang?: string | null }[]) {
    const rows = Array.isArray(value)
      ? value.map((row) => rowOf(textOf(row?.label), numberOf(row?.count), row?.lang))
      : undefined
    if (!rows || !isRows(rows)) {
      const at = rows?.findIndex((row) => !isRow(row)) ?? -1
      const first = at < 0 ? '' : ` Row ${at + 1} ${faultOf(value[at])}.`
      if (!this.#hasWarned)
        this.warn(
          `rows must be a list of { label: string, count: number }.${first} Each count is zero or more. It can be text with only digits, such as "3".`,
        )
      this.#hasWarned = true
      return
    }
    this.#rows = rows
    this.#isSet = true
    this.changed()
  }

  protected render(): void {
    const table = this.#isSet ? null : this.querySelector('table')
    if (table) {
      const rows = rowsIn(table)
      if (rows) this.#rows = rows
      else this.warn('cannot read its table. Each row must have a label, then a number that is zero or more.')
    } else if (!this.#isSet) this.#rows = undefined

    const rows = this.#rows ?? []
    const ownUnit = this.getAttribute('unit')?.trim()
    const unit = ownUnit ? { theirs: ownUnit } : 'answers'
    const sum = rows.reduce((all, { count }) => all + count, 0)
    const given = this.#total(rows)
    const total = given ?? sum
    const caption = table?.caption ? wordsIn(table.caption) : ''
    const cannotRead = table !== null && !this.#rows

    this.#table.hidden = !cannotRead
    this.#caption.hidden = !caption || cannotRead
    setText(this.#caption, caption)
    setLanguage(this.#caption, table?.caption?.lang)
    if (caption) this.#list.setAttribute('aria-labelledby', 'caption')
    else this.#list.removeAttribute('aria-labelledby')
    this.#list.hidden = rows.length === 0
    this.#none.hidden = sum > 0 || cannotRead
    setWords(this.#none, ['No ', unit, ' yet'])
    drawEach(
      this.#list,
      rows,
      ({ label }) => label,
      makeRow,
      (item, row) => {
        setText(item.querySelector('bdi')!, nameOf(row))
        setLanguage(item.querySelector('bdi')!, row.label.trim() ? row.lang : 'en')
        setText(item.querySelector('.count')!, inWords(row.count))
        // The bar shows a share of the total. When that is not the sum, only the bar says it.
        setText(item.querySelector('.voice')!, given === undefined ? '' : ` of ${inWords(given)}`)
        moveBar(item.querySelector<HTMLElement>('.bar')!, row.count && Math.min(1, row.count / total))
      },
    )

    // Before there is any data, there is nothing to compare the first data with.
    if (this.#rows || this.#said !== undefined)
      this.#announce(
        sum
          ? [
              ownUnit ? { theirs: `${ownUnit[0]!.toUpperCase()}${ownUnit.slice(1)}` } : 'Answers',
              `: ${inWords(sum)}. `,
              ...whoIsFirst(rows),
            ]
          : ['No ', unit, ' yet'],
      )

    const size = JSON.stringify([
      cannotRead,
      caption,
      sum > 0 || (ownUnit ?? ''),
      ...rows.map((row) => [row.label, inWords(row.count).length]),
    ])
    if (size !== this.#size) this.send('ubc-refit', null)
    this.#size = size
  }

  /** The total that the page gives, when it is one. */
  #total(rows: ChartRow[]): number | undefined {
    const words = this.getAttribute('total')
    if (words === null) return undefined
    const total = Number(words)
    if (!words.trim() || !isCount(total)) {
      this.warn('has a total that is not a number of zero or more. The sum of the counts is used.')
      return undefined
    }
    if (rows.some(({ count }) => count > total)) this.warn('has a count that is more than its total. Its bar is full.')
    return total
  }

  /** Says the latest state. It is silent for the first data, and then says something at most once in each quiet time. */
  #announce(words: Words): void {
    this.#latest = words
    if (this.#said === undefined) this.#said = plain(words)
    else if (!this.#isQuiet) this.#say()
  }

  #say(): void {
    if (document.hidden) {
      // A screen reader does not read a tab in the background. So this waits, and then says the latest.
      this.#isQuiet = true
      document.addEventListener('visibilitychange', () => this.#say(), { once: true })
      return
    }
    const words = plain(this.#latest)
    this.#isQuiet = this.#said !== words
    if (!this.#isQuiet) return
    this.#said = words
    setWords(this.#status, this.#latest)
    setTimeout(() => this.#say(), quietTime)
  }
}

function makeRow(): HTMLLIElement {
  const [item, track, bar, label, count] = [
    document.createElement('li'),
    ...['track', 'bar', 'label', 'count'].map((name) => {
      const part = document.createElement('span')
      part.className = name
      part.part.add(name)
      return part
    }),
  ] as [HTMLLIElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement]
  item.part.add('row')
  track.append(bar)
  label.append(document.createElement('bdi')) // words in Arabic or Hebrew keep their own direction, and start beside the bar
  item.append(track, label, count, Object.assign(document.createElement('span'), { className: 'voice', lang: 'en' }))
  return item
}

/** Gives a bar its length, from 0 to 1. A bar that has a length moves from where it is now, also when it moves already. */
function moveBar(bar: HTMLElement, share: number): void {
  const before = bar.style.width
  const now = getComputedStyle(bar).width
  bar.style.width = `${Math.round(share * 1e4) / 100}%`
  if (!before || before === bar.style.width || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  // A transition would stop when its row moves to another place in the list. An animation does not.
  bar.animate([{ width: now }, { width: bar.style.width }], { duration: moveTime, easing: 'ease-out' })
}

/** The row with the most, or the ones that tie. */
function whoIsFirst(rows: ChartRow[]): Words {
  const most = Math.max(...rows.map(({ count }) => count))
  const first = rows.filter(({ count }) => count === most)
  if (first.length > 3) return [`${first.length} tie for first with ${inWords(most)} each.`]
  const names = first.map((row): string | Theirs => {
    const letters = [...nameOf(row)]
    const theirs = letters.length > 80 ? `${letters.slice(0, 80).join('')}…` : nameOf(row)
    return row.label.trim() ? { theirs, lang: row.lang } : theirs
  })
  if (names.length === 1) return [names[0]!, ` is first with ${inWords(most)}.`]
  const between = names.flatMap((name, i) => (i === 0 ? name : [i === names.length - 1 ? ' and ' : ', ', name]))
  return [...between, ` tie for first with ${inWords(most)} each.`]
}
