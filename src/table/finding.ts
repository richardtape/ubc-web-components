// The search of ubc-table: which rows have the words of the person, how many there are, and what a screen reader hears of it.
import { setText } from '../base.ts'
import { setWords, type Words } from '../language.ts'
import { wordsIn } from '../table.ts'
import type { Desk, Finding } from './desk.ts'

/** How long a person stops typing before a screen reader hears the number of rows, in ms. */
const pause = 1000

/** Without capital letters and accents, so "jose" finds "José". */
const fold = (words: string) => words.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const countOf = (rows: number) => `${rows.toLocaleString('en')} ${rows === 1 ? 'row' : 'rows'}`

type Needs = Pick<Desk, 'host' | 'tools' | 'data'>

class FindingOfTable implements Finding {
  #desk: Needs
  /** The words of each row, ready to search. A change in the table empties it. */
  #words = new WeakMap<Element, string[]>()
  /** The rows that a person sorts, finds and counts. */
  #records = new Set<HTMLTableRowElement>()
  #whyNone: Words = []
  #timer: ReturnType<typeof setTimeout> | undefined

  constructor(desk: Needs) {
    this.#desk = desk
  }

  forgetWords(): void {
    this.#words = new WeakMap()
  }

  leave(): void {
    clearTimeout(this.#timer)
  }

  draw(table: HTMLTableElement, records: Set<HTMLTableRowElement>, isOn: boolean): void {
    this.#records = records
    this.#filterRows(table, isOn)
    this.#desk.tools.search.parentElement!.hidden = !isOn
  }

  clear(): void {
    const { search } = this.#desk.tools
    search.value = ''
    this.find()
    search.focus()
  }

  find(): void {
    const { host, tools } = this.#desk
    const { table } = host
    if (!table) return
    host.seeChanges()
    this.#filterRows(table, true)
    host.dropChanges()
    clearTimeout(this.#timer)
    setWords(tools.status, []) // so the same words are new words
    this.#timer = setTimeout(
      () => setWords(tools.status, tools.none.hidden ? [tools.count.textContent] : this.#whyNone),
      pause,
    )
  }

  /** Marks the rows that do not match. A row that the page hid is not a row for this. */
  #filterRows(table: HTMLTableElement, isOn: boolean): void {
    const typed = this.#desk.tools.search.value.trim().replace(/\s+/g, ' ')
    const query = isOn ? fold(typed) : ''
    const rows = [...table.rows].filter((row) => this.#records.has(row)) // from top to bottom: in another order, Safari takes 2 s for 500 rows
    let shown = 0
    // All the words first: wordsIn reads styles, and a browser finds those again after each change.
    for (const row of query ? rows : [])
      if (!this.#words.has(row))
        this.#words.set(
          row,
          [...row.cells].filter((cell) => !cell.hidden).map((cell) => fold(wordsIn(cell))),
        )
    for (const row of rows) {
      const isShown = !query || this.#words.get(row)!.some((each) => each.includes(query))
      if (isShown) shown++
      row.toggleAttribute('data-ubc-filtered', !isShown)
    }
    this.#showCount(shown, rows.length, { isOn, isSearch: Boolean(query), typed })
  }

  /** The words on the screen: how many rows there are, or why there are none. */
  #showCount(
    shown: number,
    all: number,
    { isOn, isSearch, typed }: { isOn: boolean; isSearch: boolean; typed: string },
  ) {
    const { data, tools } = this.#desk
    // As blocks there are no headings, so with no rows a screen reader would find an empty table.
    tools.box.classList.toggle('empty', shown === 0)
    tools.count.hidden = !isOn || !all
    setText(tools.count, isSearch ? `${shown.toLocaleString('en')} of ${countOf(all)}` : countOf(all))
    const isWaiting = !all && !data.hasRows && !data.isRefused
    tools.none.hidden = shown > 0 || isWaiting
    tools.clear.hidden = !all
    this.#whyNone = all
      ? ['No row has “', { theirs: typed }, '”.']
      : [data.isRefused ? 'We could not show the rows.' : 'There are no rows yet.']
    setWords(tools.noneWords, this.#whyNone)
  }
}

/** Makes the search of one table. */
export const makeFinding = (desk: Needs): Finding => new FindingOfTable(desk)
