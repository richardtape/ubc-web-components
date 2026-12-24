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

const records = new WeakMap<Node, Set<Place>>()
const waiting = new Set<Node>()
/** A task of its own, so that all elements of one frame are there. */
function decideSoon(root: Node): void {
  if (waiting.has(root)) return
  waiting.add(root)
  setTimeout(() => { waiting.delete(root); decide(root as Document | ShadowRoot) })
}

function decide(root: Document | ShadowRoot): void {
  const places = [...records.get(root)!].filter(({ element }) => !element.id || isOurs(element))
  const ofAuthors = new Set([...root.querySelectorAll('[id^="equation-"]')].filter((each) => !isOurs(each)).map(({ id }) => id))
  const first = new Map<string, Place>()
  for (const place of places) {
    const id = idOf(place.number)
    const other = first.get(id)
    if (!ofAuthors.has(id) && (!other || place.isBefore(other))) first.set(id, place)
  }
  for (const place of places) if (first.get(place.element.id) !== place) release(place.element)
  for (const [id, { element, isDrawn }] of first) {
    if (element.id === id) continue
    element.id = id
    element.setAttribute(mark, id)
    if (isDrawn) goTo(element)
  }
  for (const place of places) {
    const winner = first.get(idOf(place.number))
    // A \tag that is being drawn again can get another number.
    if (winner !== place && place.isSure && winner?.isSure !== false) place.warn(faultOfNumber(place.number))
  }
}

/** The number of one element. */
export class Place {
  number = ''
  /** It comes from the attribute. */
  isWritten = false
  isSure = true
  isDrawn = false
  #root: Node | undefined
  readonly element: HTMLElement
  readonly warn: (message: string) => void

  constructor(element: HTMLElement, warn: (message: string) => void) {
    this.element = element
    this.warn = warn
  }

  /** The element is in a page. */
  enter(): void {
    if (!this.number || !this.element.isConnected) return
    const root = this.#root = this.element.getRootNode()
    if (!records.has(root)) records.set(root, new Set())
    records.get(root)!.add(this)
    decideSoon(root)
  }

  leave(): void {
    if (!this.#root) return
    records.get(this.#root)!.delete(this)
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
    if (isOurs(this.element)) goTo(this.element)
  }

  isBefore(other: Place): boolean {
    return this.isWritten !== other.isWritten ? this.isWritten : !!(this.element.compareDocumentPosition(other.element) & Node.DOCUMENT_POSITION_FOLLOWING)
  }
}

// ---- The address asks for an equation. The browser looked for its `id` before it was there.

const asked = () => {
  const { hash } = location
  try { return hash && document.getElementById(decodeURIComponent(hash.slice(1))) || null } catch { return null } // a broken code
}
/** Where our own scroll ended, the element that it went to, and how many times. The second time is for an id that went to a better element. */
let ours = -1
let went: Element | undefined
let times = 0
/** Whether the page is where we put it, or where the browser puts it for this address. */
const isThere = () => scrollY === ours || Math.abs(asked()?.getBoundingClientRect().top ?? 9) < 2
/** Whether the reader moved, or did something, since the page came or its address changed. Then no drawing that comes late moves the page. */
let hasMoved = scrollY > 0 && !isThere()
for (const name of ['scroll', 'wheel', 'pointerdown', 'keydown']) addEventListener(name, ({ target }) => {
  if (!hasMoved) hasMoved = name !== 'scroll' || (target === document && !isThere()) // a box that scrolls, such as a chat, is not the page
}, { capture: true, passive: true })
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
