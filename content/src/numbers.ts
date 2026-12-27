// Which equation of a page has the `id` of its number, and when the page goes to it. Only content.js uses this file.
//
// Each root, the document or a shadow root, has one record of its equations with a number. After a change, all ids are decided together,
// once. For one number, the attribute `number` comes before a \tag, which a student can write. Then the first in the page has it.
import { faultOfNumber, idOf } from './settings.ts'

/** Beside each `id` that we made, with the same words. So a clone and a saved page know it as ours. Any other `id` is the author's: it stays, and nobody else gets it. */
const mark = 'data-ubc-id'
const isOurs = (element: Element) => !!element.id && element.getAttribute(mark) === element.id
function release(element: Element): void {
  if (isOurs(element)) element.removeAttribute('id')
  element.removeAttribute(mark)
}

type Root = Document | ShadowRoot
type RootRecord = { places: Map<Element, Place>; ids: MutationObserver }
const records = new WeakMap<Node, RootRecord>()
function recordOf(root: Root): RootRecord {
  let record = records.get(root)
  if (!record) {
    const places = new Map<Element, Place>()
    let last = -1000
    let timer: ReturnType<typeof setTimeout> | undefined
    // Other code changed an id, such as a tool that makes the page equal to the HTML of the server. A tool can take the id away
    // each time that it comes. So after the first answer, there is at most one in a second.
    const ids = new MutationObserver((all) => {
      if (timer || !all.some(({ target }) => places.has(target as Element))) return
      timer = setTimeout(
        () => {
          timer = undefined
          last = performance.now()
          decideSoon(root)
        },
        last + 1000 - performance.now(),
      )
    })
    record = { places, ids }
    records.set(root, record)
  }
  return record
}

const waiting = new Set<Root>()
/** A task of its own, so that all elements of one frame are there. */
function decideSoon(root: Root): void {
  if (waiting.has(root)) return
  waiting.add(root)
  setTimeout(() => {
    waiting.delete(root)
    decide(root)
  })
}

function give(element: Element, id: string): void {
  if (element.id === id) return
  element.id = id
  element.setAttribute(mark, id)
}

function decide(root: Root): void {
  const record = recordOf(root)
  const places = [...record.places.values()].filter((each) => each.isFree)
  const ofAuthors = new Set(
    [...root.querySelectorAll('[id^="equation-"]')].filter((each) => !isOurs(each)).map(({ id }) => id),
  )
  const first = new Map<string, Place>()
  for (const place of places) {
    const id = idOf(place.number)
    const other = first.get(id)
    if (!ofAuthors.has(id) && (!other || place.isBefore(other))) first.set(id, place)
  }
  for (const place of places) if (first.get(place.element.id) !== place) release(place.element)
  for (const [id, { element, isDrawn }] of first) {
    give(element, id)
    if (isDrawn) goTo(element)
  }
  record.ids.takeRecords() // our own changes
  for (const place of places) {
    const winner = first.get(idOf(place.number))
    if (winner !== place && place.isSure && winner?.isSure !== false) place.warn(faultOfNumber(place.number))
  }
}

/** The number of one element. */
export class Place {
  number = ''
  /** It comes from the attribute. */
  isWritten = false
  /** False while a \tag is being drawn again, and after the element left its page: the number can be another one now. */
  isSure = true
  isDrawn = false
  #root: Root | undefined
  readonly element: HTMLElement
  readonly warn: (message: string) => void

  constructor(element: HTMLElement, warn: (message: string) => void) {
    this.element = element
    this.warn = warn
  }

  /** It has no `id` of the author. */
  get isFree(): boolean {
    return !this.element.id || isOurs(this.element)
  }

  /** The element is in a page. */
  enter(): void {
    if (!this.number || !this.element.isConnected) return
    const root = (this.#root = this.element.getRootNode() as Root)
    const { places, ids } = recordOf(root)
    places.set(this.element, this)
    ids.observe(this.element, { attributeFilter: ['id'] })
    decideSoon(root)
  }

  leave(): void {
    this.isSure = false
    if (!this.#root) return
    const { places, ids } = recordOf(this.#root)
    places.delete(this.element)
    if (!places.size) ids.disconnect() // it still sees each element that was ever there, also in its new page
    decideSoon(this.#root)
    this.#root = undefined
  }

  set(number: string, isWritten: boolean): void {
    const isSame = number === this.number && isWritten === this.isWritten && this.isSure
    Object.assign(this, { number, isWritten, isSure: true })
    if (!number) {
      this.leave()
      release(this.element)
    } else if (!isSame) this.enter()
  }

  /** The drawing is there, with this number. */
  drawn(number: string, isWritten: boolean): void {
    this.isDrawn = true
    this.set(number, isWritten)
    const id = idOf(number)
    // A decision comes. When nobody has the id, the element gets it now, so it is there with `ubc-drawn`.
    if (this.#root && waiting.has(this.#root)) {
      if (this.isFree && !this.#root.getElementById(id)) give(this.element, id)
      recordOf(this.#root).ids.takeRecords() // ours, and the decision looks at any other
    } else if (isOurs(this.element)) goTo(this.element)
  }

  isBefore(other: Place): boolean {
    return this.isWritten !== other.isWritten
      ? this.isWritten
      : !!(this.element.compareDocumentPosition(other.element) & Node.DOCUMENT_POSITION_FOLLOWING)
  }
}

// ---- The address asks for an equation. The browser looked for its `id` before it was there.

const asked = () => {
  const { hash } = location
  try {
    return (hash && document.getElementById(decodeURIComponent(hash.slice(1)))) || null
  } catch {
    return null
  } // a broken code
}
/** Where our own scroll ended, the element that it went to, and how many times. The second time is for an id that went to a better element. */
let ours = -1
let went: Element | undefined
let times = 0
/** Whether the page is where we put it, or where the browser puts it for this address. */
function isThere(): boolean {
  const target = asked()
  if (scrollY === ours || !target) return scrollY === ours
  const page = document.documentElement
  const padding = getComputedStyle(page).scrollPaddingTop // in px, or in percent of the window
  const top =
    target.getBoundingClientRect().top -
    (parseFloat(padding) || 0) * (padding.endsWith('%') ? page.clientHeight / 100 : 1) -
    parseFloat(getComputedStyle(target).scrollMarginTop)
  return Math.abs(top) < 2 || (top > 0 && scrollY + innerHeight > page.scrollHeight - 2) // the page can end before
}
/** Whether the reader moved, or did something, since the page came or its address changed. Then no drawing that comes late moves the page. */
let hasMoved = scrollY > 0 && !isThere()
for (const name of ['scroll', 'wheel', 'pointerdown', 'keydown'])
  addEventListener(
    name,
    ({ target }) => {
      if (!hasMoved) hasMoved = name !== 'scroll' || (target === document && !isThere()) // a box that scrolls, such as a chat, is not the page
    },
    { capture: true, passive: true },
  )
addEventListener('hashchange', () => {
  hasMoved = !!asked() // the browser went there, or back to where the reader was
  times = 0
  went = undefined
})

function goTo(element: Element): void {
  if (hasMoved || element === went || times > 1 || asked() !== element) return
  times++
  went = element
  element.scrollIntoView({ behavior: 'instant' })
  ours = scrollY
}
