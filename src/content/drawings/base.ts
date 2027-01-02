// What the three elements share: when a drawing begins, and what shows until it is there.
//
// Four parts have a state for each element. The base makes them, and gives each one the face in host.ts. No part imports another of the four:
//   boxes.ts      the boxes that can scroll: a stop for the keyboard, and wide maths on a stage or on paper
//   late-font.ts  maths that has another size when its font comes
//   list.ts       the list in words, and who opened it
//   voice.ts      the words for a screen reader in a label or a button
// The others are helpers: load.ts (draw.ts and the renderers), sheets.ts (the rules of a drawing), faces.ts (the maths font), holder.ts (what
// is around an element), gone.ts (an iframe that is gone), problem.ts (our message), stylesheet.ts (content.css, when a page forgot it) and span.ts.
import { UbcElement } from '../../base.ts'
import type { Kind, Options } from '../draw.ts'
import { Place } from '../numbers.ts'
import { numberOf } from '../settings.ts'
import { Boxes } from './boxes.ts'
import { controls, holderOf, names, tagOf } from './holder.ts'
import type { Host } from './host.ts'
import { LateFont } from './late-font.ts'
import { WordsList } from './list.ts'
import { loadDraw } from './load.ts'
import { makeProblem } from './problem.ts'
import { sheetOf } from './sheets.ts'
import { needStylesheet } from './stylesheet.ts'
import { Voice } from './voice.ts'

/** What our three elements share. Its content is one text, the source, or elements that the server drew. */
export abstract class UbcDrawing extends UbcElement {
  protected static kind: Kind
  #slot = document.createElement('slot')
  #drawn = document.createElement('span')
  /** The source and the settings of the drawing that shows, or that comes next. */
  #key = ''
  /** The source and the settings of the drawing that shows, without those that keep its form. */
  #form = ''
  /** The number of the last drawing that began. An older one that ends later does not count, also when its source is the same. */
  #last = 0
  /** The number of the last one that is there. */
  #done = 0
  #hasEntered = false
  #sheet: CSSStyleSheet | undefined
  #place = new Place(this, (message) => this.warn(message))
  #host = this.#makeHost()
  #boxes = new Boxes(this.#host)
  #font = new LateFont(this.#host)
  #list = new WordsList(this.#host)
  #voice = new Voice(this.#host)

  constructor() {
    super()
    this.#drawn.hidden = true
    this.shadowRoot.append(this.#drawn, this.#slot) // the message of #sayProblem stands before the source
    for (const root of [this, this.shadowRoot]) root.addEventListener('toggle', this.#list.hear, true) // it does not bubble
    // A framework can change the text in place, so this looks at the characters too. An old drawing beside a new source is a wrong one.
    new MutationObserver(() => this.changed()).observe(this, { childList: true, characterData: true, subtree: true })
  }

  #makeHost(): Host {
    return {
      element: this,
      kind: (this.constructor as typeof UbcDrawing).kind,
      drawn: this.#drawn,
      source: () => this.source,
      warn: (message) => this.warn(message),
      refit: () => void this.send('ubc-refit', null),
      resized: () => {
        this.fitted()
        if (this.#list.isOutdated()) this.changed()
      },
      wantsOpen: (list) => this.wantsOpen(list),
      leftOpen: (list) => this.leftOpen(list),
    }
  }

  override connectedCallback(): void {
    this.#hasEntered = true
    super.connectedCallback()
    needStylesheet(this)
    this.#boxes.enter()
    this.#place.enter()
  }

  disconnectedCallback(): void {
    this.#place.leave()
    this.#font.leave()
    this.#boxes.leave()
  }

  /** The settings that only this kind has. */
  protected settings(): Options {
    return {}
  }
  /** Whether the list is open when no person touched it. */
  protected wantsOpen(_list: Element): boolean {
    return false
  }
  /** Whether the server left it open. It knows only the attributes of the element, and not the look around it. */
  protected leftOpen(_list: Element): boolean {
    return false
  }
  /** The drawing is there, or has another size. */
  protected fitted(): void {}

  override attributeChangedCallback(name: string, before: string | null, after: string | null): void {
    // In a page that loads, the attribute is no news.
    if (name === 'open' && before !== after && this.#hasEntered) this.#list.hearApp()
    super.attributeChangedCallback(name, before, after)
  }

  /** The text to draw. A new one draws again. It is empty when the server made the drawing. */
  get source(): string {
    return this.firstElementChild ? '' : (this.textContent ?? '')
  }
  set source(value: string) {
    const text = typeof value === 'string' || typeof value === 'number' ? `${value}` : ''
    if (this.firstElementChild || this.textContent !== text) this.replaceChildren(text)
    else this.changed() // the same source again can be another try
  }

  protected render(): void {
    // The browser is still reading the page, so the source can be half there.
    if (document.readyState === 'loading')
      return void document.addEventListener('DOMContentLoaded', () => this.changed(), { once: true })
    // What a server drew begins with one of these. Any other tag comes from LaTeX such as `x<y`, and the browser made an element of it.
    const first = this.firstElementChild
    if (first && !first.matches('span, div, math')) return this.#sayHolds(first.localName)
    if (!this.source.trim()) {
      this.#key = ''
      this.#last++
      this.#show(false)
      this.#list.open(this)
      this.#watch(this)
      const shown = numberOf(this.querySelector('.ubc-number')?.lastChild?.textContent)
      this.#place.drawn(shown, shown === numberOf(this.getAttribute('number')))
      return
    }
    void this.#drawSource()
  }

  async #drawSource(): Promise<void> {
    const { kind } = this.#host
    const { source } = this
    const options = this.#options()
    const key = JSON.stringify([source, options])
    // The number of the attribute counts now. The one of a \tag comes with the drawing.
    const written = options.block ? numberOf(options.number) : ''
    if (written) this.#place.set(written, true)
    if (key === this.#key) return this.#keep(written)
    this.#key = key
    if (!written) this.#place.isSure = false
    this.#slot.classList.toggle('ubc-waiting', !this.#slot.hidden)
    const number = ++this.#last
    // An old drawing beside a new source looks like the answer to it. A short wait shows nothing, so nothing jumps.
    const slow = setTimeout(() => {
      if (number !== this.#last || this.#drawn.hidden) return
      this.#slot.classList.add('ubc-waiting')
      this.#slot.hidden = !(this.#drawn.hidden = true)
      this.#host.refit()
    }, 300)
    let reason = 'The part that draws it did not load.'
    try {
      const draw = await loadDraw(kind)
      reason = 'It has a mistake.' // `draw` says the same when a renderer throws
      if (number !== this.#last) return // a newer source came
      const { html, ok, message, warnings, isLate, number: shown = '' } = await draw(kind, source, options)
      if (number !== this.#last) return
      if (isLate) this.#key = '' // so it tries again when it is connected again, or gets its source again
      for (const each of warnings) this.warn(each)
      this.#showDrawing(html, JSON.stringify([source, { ...options, current: '', open: false }]))
      this.#done = number
      this.#place.drawn(shown, !!written)
      this.send('ubc-drawn', ok ? { ok } : { ok, message })
      this.#host.refit()
    } catch {
      // Whatever it was, an old drawing never stays beside a new source.
      if (number === this.#last) this.#sayProblem(options.block, written, reason)
    } finally {
      clearTimeout(slow)
    }
  }

  /** What `draw` gets with the source. */
  #options() {
    const { kind } = this.#host
    return {
      name: this.getAttribute('name') ?? '',
      describe: this.getAttribute('describe') ?? '',
      block: kind === 'formula' && this.isOn('block'),
      brief: kind !== 'formula' && (this.isOn('brief') || this.#isHeld()),
      number: kind === 'formula' ? (this.getAttribute('number') ?? '') : '',
      ...this.settings(),
    }
  }

  /** The source and the settings are those of the drawing that is there, or that comes. */
  #keep(written: string): void {
    if (!written && this.#done === this.#last) this.#place.set(this.#place.number, false)
    this.#list.open(this.#drawn) // the look can be new
    this.#watch(this.#drawn) // it can be in another document now, or in a label or on a stage
  }

  /** `html` is what `draw` made. A drawing of the same `form` as the last one keeps the place of the reader. */
  #showDrawing(html: string, form: string): void {
    this.#dress() // before the drawing, so nothing jumps
    const box = () => this.#drawn.querySelector('.ubc-scroll')
    const left = form === this.#form && box()?.scrollLeft
    this.#form = form
    this.#put(html)
    this.#show(true)
    const after = left && box()
    if (after) after.scrollLeft = left // the reader keeps the place
    this.#watch(this.#drawn)
  }

  /** Gives it the rules of its drawing, and `root` the font of maths. A sheet or a font that fails never stops a drawing. */
  #dress(root?: Element): void {
    const { kind } = this.#host
    try {
      const sheet = sheetOf(kind, kind === 'formula' && this.isOn('block'), this.ownerDocument)
      const all = [...this.shadowRoot.adoptedStyleSheets]
      if (sheet && !all.includes(sheet))
        this.shadowRoot.adoptedStyleSheets = [...all.filter((each) => each !== this.#sheet), sheet]
      this.#sheet = sheet
    } catch {
      /* the drawing shows without its rules */
    }
    try {
      if (root?.querySelector('math')) this.#font.wait()
    } catch {
      /* the maths shows in another font */
    }
  }

  /** For what `draw` could not say itself: our words, and then the source as it is, in the slot. */
  #sayProblem(isBlock: boolean, number: string, message: string): void {
    this.#key = '' // the next change tries again
    this.#drawn.replaceChildren(makeProblem(this.#host.kind, isBlock, number, message))
    this.#drawn.hidden = this.#slot.hidden = false
    this.#slot.classList.toggle('ubc-waiting', !this.firstElementChild)
    this.#place.drawn(number, true)
    this.send('ubc-drawn', { ok: false, message })
    this.#host.refit()
  }

  /** The browser read a `<` of the source as a tag. That tag has no end, so it can hold all that comes after it in the page. So nothing in it
   * is hidden or moved: it shows after our message, and a link or a form in it still works. */
  #sayHolds(tag: string): void {
    const isBlock = this.#host.kind === 'formula' && this.isOn('block')
    const number = isBlock ? numberOf(this.getAttribute('number')) : ''
    const key = `<${tag} ${number}`
    if (key === this.#key) return // something in it changed
    this.warn(`holds <${tag.split(/[^\w-]/)[0]}>. In its text, write &lt; for <.`)
    this.#last++
    this.#sayProblem(isBlock, number, 'It has a mistake.')
    this.#watch(this.#drawn)
    this.#key = key
  }

  #isHeld(): boolean {
    const holder = holderOf(this, `${controls}, ubc-stage`)
    if (holder)
      this.warn(`is in ${tagOf(holder)}, where a list to open does not belong. So it is brief here: write brief.`)
    return !!holder
  }

  /** `html` is what `draw` made, and `notAllowed` looked at it. No other HTML ever comes here. */
  #put(html: string): void {
    const parsed = new DOMParser().parseFromString(html, 'text/html')
    const active = this.shadowRoot.activeElement
    const focused = ['summary', '.ubc-scroll'].find((each) => active?.matches(each))
    this.#drawn.replaceChildren(...parsed.body.childNodes)
    this.#list.open(this.#drawn)
    if (!focused) return
    if (focused === '.ubc-scroll') {
      this.#watch(this.#drawn)
      this.#boxes.check() // now, because only a stop can have the focus
    }
    this.#drawn.querySelector<HTMLElement>(focused)?.focus({ preventScroll: true })
  }

  #show(isDrawn: boolean): void {
    this.#slot.hidden = isDrawn
    this.#drawn.hidden = !isDrawn
    if (!isDrawn) {
      this.#slot.classList.remove('ubc-waiting')
      this.#drawn.replaceChildren()
    }
  }

  /** The drawing in `root` is new, or stands in another place now. */
  #watch(root: Element): void {
    this.#boxes.watch(root)
    this.#dress(root)
    const isMaths = this.#host.kind === 'formula'
    const holder = holderOf(this, isMaths ? names : controls)
    this.#boxes.isInControl = !!holder?.matches(controls)
    if (isMaths) this.#voice.sayInHolder(root, holder)
    this.#boxes.checkSoon()
  }
}
