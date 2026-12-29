// The HTML of the app inside ubc-upload: it reads the inputs with their limits, the lists of stored files and what a person
// dropped. It also makes the inputs ready: hidden, not required for the browser, and with the files that wait.
import { isSame, waits, type Chosen, type Place, type Row } from './rows.ts'
import { isOurs } from '../send-file.ts'

/** The looks. More than one place always gives "places". */
export type Layout = (typeof layouts)[number]
const layouts = ['list', 'sheets', 'line', 'places'] as const

/** One line of a list of the app: a file that the server has. */
export type Stored = Required<Pick<Row, 'place' | 'id' | 'name' | 'size' | 'canRemove' | 'from'>>

/** The page of the app, as one upload reads it. */
export type Page = {
  /** The places in the order of the page. There is always one, also when the page has no input. */
  readonly places: readonly Place[]
  readonly layout: Layout
  /** The places where a person can choose a file now. */
  readonly open: Place[]
  /** The form of an input, or the form around the element. */
  readonly form: HTMLFormElement | null
  /** The app wrote an input for files. */
  readonly hasInput: boolean
  /** `max-files` or `max-mb` of the element, or no limit. It warns about a number that is wrong. */
  limit(name: 'max-files' | 'max-mb'): number
  /** The app asks for a file in this place. */
  isRequired(place: Place): boolean
  /** Reads the places again. A place that is still there is the same object as before. */
  read(): void
  /** The lines of the lists of the app, each id once. It warns about a line that it cannot use. */
  stored(): Stored[]
  /** The input of the app gets the files that wait. So a button that posts the form as usual posts them. */
  fill(rows: readonly Row[]): void
  /** The Remove buttons of the app submit nothing. So Enter in a text field never removes a file. */
  keepFromEnter(): void
}

const fileInput = 'input[type="file"]'
const required = new WeakSet<HTMLInputElement>()
const taken = new WeakSet<HTMLInputElement>()

/**
 * Takes `required` away from an input. The browser cannot show its message at an input that nobody sees, and would hold the form.
 * The app still turns it on and off as before. When it is off already, the page shows no change, so this listens at the input itself.
 */
function takeRequired(input: HTMLInputElement): void {
  if (input.hasAttribute('required')) required.add(input)
  Element.prototype.removeAttribute.call(input, 'required')
  if (taken.has(input)) return
  taken.add(input)
  const set = (isOn: unknown) => void (isOn ? required.add(input) : required.delete(input))
  Object.defineProperties(input, {
    required: { configurable: true, get: () => required.has(input), set },
    removeAttribute: {
      configurable: true,
      value(name: string) {
        if (name.toLowerCase() === 'required') set(false)
        Element.prototype.removeAttribute.call(input, name)
      },
    },
  })
}

/** The words of a part, without the parts in it that are something else. */
export function wordsOf(part: Element, others: string): string {
  const copy = part.cloneNode(true) as Element
  for (const other of copy.querySelectorAll(others)) other.remove()
  return copy.textContent.replace(/\s+/g, ' ').trim()
}

/** The files that an input has. */
export const chosenIn = ({ files }: HTMLInputElement): Chosen[] =>
  [...files!].map((file) => ({ name: file.name, file }))

/** What a person dropped. A folder has no file. */
export const droppedIn = ({ dataTransfer }: DragEvent): Chosen[] =>
  [...dataTransfer!.items]
    .filter(({ kind }) => kind === 'file')
    .map((item) => {
      const file = item.getAsFile()
      const entry = item.webkitGetAsEntry()
      return { name: entry?.name ?? file?.name ?? '', file, isFolder: entry?.isDirectory ?? false }
    })

class PageOfUpload implements Page {
  #host: HTMLElement
  #warn: (text: string) => void
  #places: Place[] = []
  #layout: Layout = 'list'

  constructor(host: HTMLElement, warn: (text: string) => void) {
    this.#host = host
    this.#warn = warn
  }

  get places(): readonly Place[] {
    return this.#places
  }

  get layout(): Layout {
    return this.#layout
  }

  get open(): Place[] {
    return this.#places.filter(({ input }) => input.isConnected && !input.matches(':disabled'))
  }

  get form(): HTMLFormElement | null {
    return this.#places.find(({ input }) => input.form)?.input.form ?? this.#host.closest('form')
  }

  get hasInput(): boolean {
    return Boolean(this.#host.querySelector(fileInput))
  }

  limit(name: 'max-files' | 'max-mb'): number {
    return this.#limitOf(name, this.#host)
  }

  isRequired({ input }: Place): boolean {
    return required.has(input)
  }

  read(): void {
    this.#places = this.#findPlaces()
    const [most, needed] = [this.limit('max-files'), this.#places.filter((place) => this.isRequired(place)).length]
    if (most < needed)
      this.#warn(
        `has max-files="${most}" and ${needed} required places, so nobody can fill them all. Write a larger number.`,
      )
  }

  stored(): Stored[] {
    const lines: Stored[] = []
    const seen = new Set<string>()
    for (const place of this.#places) {
      for (const line of place.list?.querySelectorAll('li') ?? []) {
        const button = line.querySelector<HTMLButtonElement>('button[name="remove"]')
        const id = line.dataset.file ?? button?.value
        if (!id) {
          this.#warn(
            'has a line in its list with no data-file, so it does not show it. Write data-file="…" with the id of the file.',
          )
          continue
        }
        if (seen.has(id)) continue
        seen.add(id)
        const from = button?.getAttribute('formaction') ?? null
        if (from && !isOurs(from))
          this.#warn(`has a Remove button with formaction="${from}", and asks only this site, so it removes nothing.`)
        lines.push({
          place,
          id,
          name: wordsOf(line, 'small, button'),
          size: line.querySelector('small')?.textContent.trim() ?? '',
          canRemove: Boolean(button),
          from,
        })
      }
    }
    return lines
  }

  fill(rows: readonly Row[]): void {
    for (const { input } of this.#places) {
      if (!input.isConnected) continue
      const files = rows.flatMap((row) => (row.place.input === input && waits(row, rows) ? [row.file!] : []))
      const now = [...(input.files ?? [])]
      if (files.length === now.length && files.every((file, at) => isSame(file, now[at]!))) continue
      const data = new DataTransfer()
      for (const file of files) data.items.add(file)
      input.files = data.files
    }
  }

  /**
   * Enter in a text field presses the first submit button of the form, also one that nobody sees. That can be the app's
   * Remove, and a file would be gone. So these buttons submit nothing now. With `disabled`, Enter would do nothing at all.
   */
  keepFromEnter(): void {
    for (const button of this.#host.querySelectorAll<HTMLButtonElement>('ul button'))
      if (button.type === 'submit') button.type = 'button'
  }

  /** A limit, or no limit. */
  #limitOf(name: 'max-files' | 'max-mb' | 'data-max-files', from: Element): number {
    const text = from.getAttribute(name)
    if (text === null) return Infinity
    const limit = Number(text)
    if (limit > 0 && (name === 'max-mb' || Number.isInteger(limit))) return limit
    this.#warn(`has ${name}="${text}". Write a number, such as ${name}="5".`)
    return Infinity
  }

  #findPlaces(): Place[] {
    const host = this.#host
    const inputs = [...host.querySelectorAll<HTMLInputElement>(fileInput)]
    const holds = (holder: Element) => inputs.filter((input) => holder.contains(input))
    const children = [...host.children] as HTMLElement[]
    // A <div> with no input is a place too, when it has a list: one that is closed, or handed in. Any other <div> is an introduction.
    const filled = children.filter((child) =>
      child.matches('div') ? child.querySelector(`ul, ${fileInput}`) : holds(child).length,
    )
    const isMany = inputs.length > 1 || filled.filter((child) => child.matches('div')).length > this.#mostDivs()
    this.#layout = this.#findLayout(isMany)
    const holders = isMany ? filled : [host]
    // An app that draws again can make a new input. Then the files stay in the place of the old one.
    const free = this.#places.filter(({ input }) => !inputs.includes(input))
    return holders.flatMap((holder) => {
      const list = holder.querySelector('ul')
      if (list && !list.hidden) list.hidden = true // its files are in the list here
      const own = holds(holder)
      if (own.length) return own.map((input) => this.#findPlace(input, holder, list, free))
      const old = free.find((place) => !place.max && (place.holder === holder || !place.holder.isConnected))
      return [Object.assign(old ?? { input: document.createElement('input'), max: 0 }, { label: holder, list, holder })]
    })
  }

  /** One `<div>` with a list is still one place, unless the app asks for places. */
  #mostDivs(): number {
    return this.#host.getAttribute('layout') === 'places' ? 0 : 1
  }

  #findLayout(isMany: boolean): Layout {
    const layout = this.#host.getAttribute('layout')
    const known = layouts.find((each) => each === layout)
    if (layout && !known) this.#warn(`has no layout "${layout}". It has: ${layouts.join(', ')}.`)
    else if (isMany && layout && layout !== 'places')
      this.#warn(`has layout="${layout}" and more than one place, so it shows places. Write layout="places".`)
    return isMany ? 'places' : (known ?? 'list')
  }

  #findPlace(input: HTMLInputElement, holder: HTMLElement, list: HTMLUListElement | null, free: Place[]): Place {
    const most = this.#mostOf(input, holder)
    if (!input.name) this.#warn('has an input with no name, so the form does not post its files. Write name="file".')
    takeRequired(input)
    if (!input.hidden) input.hidden = true
    input.autocomplete = 'off' // the back button would put files in that we do not show, or that are gone
    const label = input.labels?.[0]
    if (!label) this.#warn('has an input with no label. Put the input in a <label>.')
    if (holder !== this.#host && ((label && !holder.contains(label)) || holder.querySelectorAll(fileInput).length > 1))
      this.#warn('has more than one input, and no <div> for each. Write one for each, with its label, input and list.')
    const at = free.findIndex((place) => place.max && place.input.name === input.name)
    const place = this.#places.find((each) => each.input === input) ?? free.splice(at, at < 0 ? 0 : 1)[0]
    const now = { input, label: label ?? holder, list, holder, max: input.multiple ? most : 1 }
    return place ? Object.assign(place, now) : now
  }

  /** The limit of one input. It makes `multiple` agree with that limit. */
  #mostOf(input: HTMLInputElement, holder: HTMLElement): number {
    const isOfAll = holder === this.#host && !input.hasAttribute('data-max-files')
    const name = isOfAll ? 'max-files' : 'data-max-files'
    const most = this.#limitOf(name, isOfAll ? this.#host : input)
    if (most < Infinity && input.multiple !== most > 1) {
      input.multiple = most > 1
      this.#warn(
        `has ${name}="${most}", so it ${most > 1 ? 'added multiple to' : 'took multiple away from'} its input. Write that in the HTML too, for a page without the script.`,
      )
    }
    return most
  }
}

/** Makes the reader of the page of one upload. `warn` tells the developer what is wrong in the HTML. */
export const makePage = (host: HTMLElement, warn: (text: string) => void): Page => new PageOfUpload(host, warn)
