// The files of one upload: what comes into the list, what leaves it, and what the list of the app says about it.
// Only this part adds a file to the list, or takes one out. The sending and the form change what they know about a file.
import type { Desk, List } from './desk.ts'
import { chosenIn } from './places.ts'
import {
  makeChosenRow,
  isSame,
  limitRows,
  makeRow,
  megabyte,
  markStored,
  storedOf,
  waits,
  type Chosen,
  type Place,
  type Row,
} from './rows.ts'

/** The parts that the list talks to. */
type Needs = Pick<Desk, 'host' | 'server' | 'page' | 'voice' | 'draw' | 'sending' | 'form'>

class ListOfUpload implements List {
  #desk: Needs
  #rows: Row[] = []
  /** The places at the last reading. */
  #places: readonly Place[] = []
  /** The ids that were in the app's list the last time. */
  #listed = new Set<string>()
  /** The ids that the server removed. The app's list can still have them. */
  #removed = new Set<string>()
  /** Files that were sent, and whose input went away. When it comes back with them, a new id would make a second copy. */
  #away: Row[] = []
  #isMissed = false

  constructor(desk: Needs) {
    this.#desk = desk
  }

  get rows(): readonly Row[] {
    return this.#rows
  }

  get counted(): Row[] {
    const { host } = this.#desk
    return this.#rows.filter(
      ({ place: { input } }) => !(input.isConnected ? input.matches(':disabled') : host.isDisabled),
    )
  }

  get waiting(): File[] {
    return this.#rows.flatMap((row) => (waits(row, this.#rows) ? [row.file!] : []))
  }

  get isMissed(): boolean {
    return this.#isMissed
  }

  get isAllFull(): boolean {
    return storedOf(this.#rows) >= this.#desk.page.limit('max-files')
  }

  isFull(place: Place): boolean {
    const stored = this.#rows.filter((row) => row.place === place && row.state === 'stored')
    return (
      (this.#desk.page.layout === 'places' && this.isAllFull) ||
      (stored.length >= place.max && (place.max > 1 || stored.every(({ canRemove }) => !canRemove)))
    )
  }

  read(): void {
    const { page, sending } = this.#desk
    const [before, old] = [this.#places, this.#rows]
    const places = (this.#places = page.places)
    const lines = page.stored()
    const seen = new Set(lines.map(({ id }) => id))
    const inList = lines
      .filter(({ id }) => !this.#removed.has(id))
      .map((line) => markStored(old.find((each) => each.id === line.id) ?? makeRow(line.place, line.id), line))
    // A removed file that comes back in the list later is there again.
    for (const id of this.#removed) if (this.#listed.has(id) && !seen.has(id)) this.#removed.delete(id)
    const others = old.filter((row) => !seen.has(row.id) && !this.#listed.has(row.id) && places.includes(row.place))
    this.#away.push(...old.filter((row) => row.tried && row.file && !places.includes(row.place)))
    this.#rows = [...inList, ...others]
    this.#listed = seen
    for (const row of old) if (!this.#rows.includes(row)) sending.letGo(row) // its place is gone
    // A person can choose files before the script is there.
    for (const place of places) if (!before.includes(place) && place.input.files?.length) this.#takeEarly(place)
    limitRows(places, this.#rows, page.limit('max-files'))
  }

  add(place: Place, chosen: Chosen[]): void {
    const { host, voice, draw, sending, form } = this.#desk
    const fresh = this.#take(place, chosen)
    host.refresh()
    if (!fresh.length) return
    draw.keepInSight()
    form.endPress()
    const first = fresh.find(({ state }) => state === 'ready')
    voice.added(fresh)
    host.tellFiles()
    if (first?.asked) sending.start()
  }

  miss(): void {
    const { page, voice, draw } = this.#desk
    if (!page.open.length) return
    this.#isMissed = true
    voice.missed()
    draw.drawSummary()
  }

  drop(row: Row): void {
    this.#rows = this.#rows.filter((each) => each !== row)
    this.#desk.sending.letGo(row)
  }

  forget(row: Row): void {
    this.#removed.add(row.id)
    this.drop(row)
  }

  forgetGone(): void {
    this.#rows = this.#rows.filter(({ gone, id }) => !gone || this.#listed.has(id))
  }

  /** The files of an input that this part sees for the first time. One that was sent before, from an input that went away, keeps its id. */
  #takeEarly(place: Place): void {
    const { host, sending } = this.#desk
    const fresh = this.#take(place, chosenIn(place.input))
    for (const row of fresh) {
      const at = this.#away.findIndex((each) => isSame(each.file!, row.file!))
      if (at < 0) continue
      const [{ id }] = this.#away.splice(at, 1) as [Row]
      Object.assign(row, { id, tried: true })
    }
    queueMicrotask(() => {
      host.tellFiles()
      if (fresh[0]!.asked) sending.start()
    })
  }

  /** Puts files in the list. A file goes with no new press when files are sent now, or when `at-once` can send it. */
  #take(place: Place, chosen: Chosen[]): Row[] {
    const { host, server, page, form } = this.#desk
    const asked = form.isSending || (host.isOn('at-once') && (host.setting('to') !== null || page.form !== null))
    const most = page.limit('max-mb') * megabyte
    const fresh = chosen.map((each) => makeChosenRow(place, server.newId(), each, most, asked))
    if (!fresh.length) return fresh
    form.filled(place)
    this.#isMissed = false
    if (place.max === 1)
      this.#replace(
        place,
        fresh.find(({ state }) => state === 'ready'),
      )
    this.#rows.push(...fresh)
    return fresh
  }

  /** With a limit of one, the new file takes the place of the others. One that the server can have stays until the server says that it is gone. */
  #replace(place: Place, good: Row | undefined): void {
    for (const row of this.#rows.filter((each) => each.place === place)) {
      if (!good && row.state !== 'refused') continue
      if (row.state !== 'stored' && !row.tried) this.drop(row)
      else if (good && row.canRemove) {
        row.replacedBy = good
        if (row.state === 'sending') this.#desk.sending.stop(row, 'failed')
      }
    }
  }
}

/** Makes the list of one upload. */
export const makeList = (desk: Needs): List => new ListOfUpload(desk)
