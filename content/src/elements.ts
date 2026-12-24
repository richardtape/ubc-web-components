// The script of a page, built as content.js. It defines the three elements. It takes only types from draw.ts and safe.ts: they are
// a file of their own, which loads with the first source. A page with only drawings of the server never asks for it.
import { UbcElement, define } from '../../src/base.ts'
import type { Draw, Kind, makeDraw, Options, Renderer } from './draw.ts'
import { Place } from './numbers.ts'
import { diagramChoiceOf, faultOfDiagram, faultOfLook, lookOf, numberOf, writtenSwitch } from './settings.ts'
import { blocks, mathsFont, shadowStyles } from './styles.ts'

/** The build writes the names of the files here: draw.ts, each renderer, and the maths font. They stand beside content.js, wherever an app serves them. */
declare const DRAW: string
declare const RENDERERS: Partial<Record<Kind, string>>
declare const FONT: string

const urlOf = (file: string) => new URL(file, import.meta.url).href

/** The styles that came with a renderer, as text. */
const stylesOf = new Map<Kind, string>()
/** One sheet for all elements of a kind. A sheet works only in the document that made it, and an element can move to an iframe. */
const sheets = new WeakMap<Document, Map<Kind, CSSStyleSheet>>()
function sheetOf(kind: Kind, page: Document): CSSStyleSheet | undefined {
  const styles = stylesOf.get(kind)
  if (!styles || !page.defaultView) return
  const own = sheets.get(page) ?? new Map<Kind, CSSStyleSheet>()
  sheets.set(page, own)
  let sheet = own.get(kind)
  if (!sheet) {
    sheet = new page.defaultView.CSSStyleSheet()
    sheet.replaceSync(styles)
    own.set(kind, sheet)
  }
  return sheet
}

async function importRenderer(kind: Kind): Promise<Renderer> {
  const file = RENDERERS[kind]
  if (!file) throw new Error(`This version has no ${kind}`)
  const { default: renderer, styles } = (await import(urlOf(file))) as { default: Renderer; styles?: string }
  if (styles) stylesOf.set(kind, styles)
  return renderer
}

const renderers = new Map<Kind, Promise<Renderer>>()
/** Two calls share one request. WebKit sends two for the same import() when the first is on its way. */
function loadRenderer(kind: Kind): Promise<Renderer> {
  let renderer = renderers.get(kind)
  if (!renderer) {
    renderer = importRenderer(kind)
    renderers.set(kind, renderer)
    renderer.catch(() => renderers.delete(kind)) // so the next drawing tries again
  }
  return renderer
}

let drawing: Promise<Draw> | undefined
/** Loads draw.ts, once. A renderer loads at the same time, and does not wait for it. */
function loadDraw(kind: Kind): Promise<Draw> {
  void loadRenderer(kind) // `draw` asks for it again, and says when it did not load
  if (!drawing) {
    drawing = import(urlOf(DRAW)).then((file: { makeDraw: typeof makeDraw }) => file.makeDraw(loadRenderer))
    drawing.catch(() => { drawing = undefined }) // so the next drawing tries again
  }
  return drawing
}

/** The faces of the maths font that a page has. A shadow root cannot declare one, so they belong to the page: content.css has one, and an app
 * can have its own. When there is none, this adds ours. The browser asks for the file when maths uses it. */
function facesOf(page: Document): FontFace[] {
  const faces = [...page.fonts].filter((face) => face.family.replace(/["']/g, '') === mathsFont)
  if (faces.length || !page.defaultView) return faces
  const face = new page.defaultView.FontFace(mathsFont, `url("${urlOf(FONT)}")`, { display: 'swap' })
  page.fonts.add(face)
  return [face]
}
/** The faces that can still come. Nobody knows which one the browser takes, so it is each of them. */
const lateFaces = (page: Document) => facesOf(page).filter((face) => face.status !== 'loaded')

/** The element around `start` in which a list to open does not belong. It looks through shadow roots. */
function holderOf(start: Element): Element | undefined {
  for (let each: Element | null = start; each; each = each.parentElement ?? each.assignedSlot ?? ((each.getRootNode() as ShadowRoot).host as Element | undefined) ?? null)
    if (each !== start && each.matches('label, button, a, summary, ubc-stage')) return each
  return
}

const span = (name: string, ...inside: (string | Node)[]) => {
  const made = document.createElement('span')
  made.className = name
  made.append(...inside)
  return made
}

/** What our three elements share. Its content is one text, the source, or elements that the server drew. */
abstract class UbcDrawing extends UbcElement {
  static kind: Kind
  #slot = document.createElement('slot')
  #drawn = document.createElement('span')
  /** The source and the settings of the drawing that shows, or that comes next. */
  #key = ''
  /** The number of the last drawing that began. An older one that ends later does not count, also when its source is the same. */
  #last = 0
  /** The number of the last one that is there. */
  #done = 0
  /** The boxes that can scroll, and what is in them. */
  #sizes = new ResizeObserver(() => this.#checkScroll())
  #boxes: HTMLElement[] = []
  #place = new Place(this, (message) => this.warn(message))

  /** The maths that shows before its font, with its size then. The size is empty until the next frame. An element that goes leaves this list. */
  static #waiting = new Map<UbcDrawing, string>()
  static #heard = new WeakSet<FontFace>()
  static #frame = 0
  static #hasFontCome = false
  /** Measures, once in a frame: the new ones, and all of them after a font came. It reads every size first, so there is one layout. */
  static #measure(): void {
    UbcDrawing.#frame ||= requestAnimationFrame(() => {
      const hasCome = UbcDrawing.#hasFontCome
      UbcDrawing.#hasFontCome = false
      UbcDrawing.#frame = 0
      UbcDrawing.#forgetGone()
      const all = [...UbcDrawing.#waiting].filter(([, before]) => hasCome || !before).map(([element, before]) => ({ element, before, now: element.#sizeOfMaths() }))
      for (const { element, before, now } of all) {
        if (lateFaces(element.ownerDocument).length) UbcDrawing.#waiting.set(element, now)
        else if (hasCome) UbcDrawing.#waiting.delete(element) // without `hasCome` the font is there, and we hear it next
        if (hasCome && before !== now) element.send('ubc-refit', null)
      }
    })
  }

  /** An iframe that is gone tells its elements nothing. Its document has no window then. */
  static #forgetGone(): void {
    for (const element of UbcDrawing.#waiting.keys()) if (!element.ownerDocument.defaultView) UbcDrawing.#waiting.delete(element)
  }

  constructor() {
    super()
    this.#drawn.hidden = true
    this.shadowRoot.append(this.#drawn, this.#slot) // the message of #sayProblem stands before the source
    for (const root of [this, this.shadowRoot]) root.addEventListener('toggle', this.#hearList, true) // it does not bubble
    // A framework can change the text in place, so this looks at the characters too. An old drawing beside a new source is a wrong one.
    new MutationObserver(() => this.changed()).observe(this, { childList: true, characterData: true, subtree: true })
  }

  override connectedCallback(): void {
    this.#hasEntered = true
    super.connectedCallback()
    this.#place.enter()
  }

  disconnectedCallback(): void {
    this.#place.leave()
    UbcDrawing.#waiting.delete(this)
  }

  // ---- The list in words: who opened or closed it last
  /** The list that shows, and whether we opened it. */
  #list: HTMLDetailsElement | undefined
  #isOpen = false
  /** A person opened or closed it, so it stays. It is undefined before the first list. */
  #isTheirs: boolean | undefined
  #hasEntered = false

  /** The settings that only this kind has. */
  protected settings(): Options { return {} }
  /** The source and the settings of the drawing that shows, without those that keep its form. */
  #form = ''
  /** Whether the list is open when no person touched it. */
  protected wantsOpen(_list: Element): boolean { return false }
  /** The drawing is there, or has another size. */
  protected fitted(): void {}

  override attributeChangedCallback(name: string, before: string | null, after: string | null): void {
    // The app asks for it now, and that is newer than what the reader did. In a page that loads, the attribute is no news.
    if (name === 'open' && before !== after && this.#hasEntered) {
      this.#hearList() // its event can still come
      this.#isTheirs = false
    }
    super.attributeChangedCallback(name, before, after)
  }

  #hearList = () => {
    if (!this.#list || this.#list.open === this.#isOpen) return
    this.#isOpen = this.#list.open
    this.#isTheirs = true
  }

  /** Opens or closes the list that is in `root` now. A person can open the one of the server before the script comes. */
  #openList(root: Element): void {
    this.#hearList()
    const list = root.querySelector<HTMLDetailsElement>('details.ubc-words') ?? undefined
    this.#list = list
    if (!list) return
    const wants = this.wantsOpen(list)
    if (this.#isTheirs === undefined) {
      this.#isOpen = list.open
      this.#isTheirs = root === this && list.open !== wants && (list.open || this.hasAttribute('open'))
    }
    if (!this.#isTheirs) this.#isOpen = wants
    list.open = this.#isOpen
  }

  /** The text to draw. A new one draws again. It is empty when the server made the drawing. */
  get source(): string { return this.firstElementChild ? '' : this.textContent ?? '' }
  set source(value: string) {
    const text = typeof value === 'string' || typeof value === 'number' ? `${value}` : ''
    if (this.firstElementChild || this.textContent !== text) this.replaceChildren(text)
    else this.changed() // the same source again can be another try
  }

  protected render(): void {
    // The browser is still reading the page, so the source can be half there.
    if (document.readyState === 'loading') return void document.addEventListener('DOMContentLoaded', () => this.changed(), { once: true })
    if (!this.source.trim()) {
      this.#key = ''
      this.#last++
      this.#show(false)
      this.#openList(this)
      this.#watch(this)
      const shown = numberOf(this.querySelector('.ubc-number')?.lastChild?.textContent)
      this.#place.drawn(shown, shown === numberOf(this.getAttribute('number')))
      return
    }
    void this.#drawSource()
  }

  async #drawSource(): Promise<void> {
    const { kind } = this.constructor as typeof UbcDrawing
    const { source } = this
    const options = {
      name: this.getAttribute('name') ?? '', describe: this.getAttribute('describe') ?? '',
      block: kind === 'formula' && this.isOn('block'), brief: kind !== 'formula' && (this.isOn('brief') || this.#isHeld()),
      number: kind === 'formula' ? this.getAttribute('number') ?? '' : '',
      ...this.settings(),
    }
    const key = JSON.stringify([source, options])
    // The number of the attribute counts now. The one of a \tag comes with the drawing.
    const written = options.block ? numberOf(options.number) : ''
    if (written) this.#place.set(written, true)
    if (key === this.#key) {
      if (!written && this.#done === this.#last) this.#place.set(this.#place.number, false)
      this.#dress(kind, this.#drawn) // it can be in another document now, and the look of the list is in these rules
      return this.#openList(this.#drawn)
    }
    this.#key = key
    if (!written) this.#place.isSure = false
    this.#slot.classList.toggle('ubc-waiting', !this.#slot.hidden)
    const number = ++this.#last
    // An old drawing beside a new source looks like the answer to it. A short wait shows nothing, so nothing jumps.
    const slow = setTimeout(() => {
      if (number !== this.#last || this.#drawn.hidden) return
      this.#slot.classList.add('ubc-waiting')
      this.#slot.hidden = !(this.#drawn.hidden = true)
      this.send('ubc-refit', null)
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
      this.#dress(kind) // before the drawing, so nothing jumps
      const form = JSON.stringify([source, { ...options, current: '', open: false }])
      const box = () => this.#drawn.querySelector('.ubc-scroll')
      const left = form === this.#form && box()?.scrollLeft
      this.#form = form
      this.#put(html)
      this.#show(true)
      const after = left && box()
      if (after) after.scrollLeft = left // the reader keeps the place
      this.#watch(this.#drawn)
      this.#done = number
      this.#place.drawn(shown, !!written)
      this.send('ubc-drawn', ok ? { ok } : { ok, message })
      this.send('ubc-refit', null)
    } catch {
      // Whatever it was, an old drawing never stays beside a new source.
      if (number === this.#last) this.#sayProblem(kind, options.block, written, reason)
    } finally {
      clearTimeout(slow)
    }
  }

  /** Gives it the rules of its renderer, and `root` the font of maths. A sheet or a font that fails never stops a drawing. */
  #dress(kind: Kind, root?: Element): void {
    try {
      const sheet = sheetOf(kind, this.ownerDocument)
      const { adoptedStyleSheets } = this.shadowRoot
      if (sheet && !adoptedStyleSheets.includes(sheet)) adoptedStyleSheets.push(sheet)
    } catch { /* the drawing shows without its rules */ }
    try {
      if (root?.querySelector('math')) this.#waitForFont()
    } catch { /* the maths shows in another font */ }
  }

  /** Maths can have another size when its font comes. */
  #waitForFont(): void {
    UbcDrawing.#forgetGone()
    if (!this.isConnected || !this.ownerDocument.defaultView) return // it asks again when it is back
    const faces = lateFaces(this.ownerDocument)
    if (!faces.length) return
    for (const face of faces) {
      if (UbcDrawing.#heard.has(face)) continue
      UbcDrawing.#heard.add(face)
      face.loaded.then(() => { UbcDrawing.#hasFontCome = true; UbcDrawing.#measure() }, () => {}) // without the font, the maths stays as it is
    }
    UbcDrawing.#waiting.set(this, '')
    UbcDrawing.#measure()
  }

  #sizeOfMaths(): string {
    const { width, height } = (this.#drawn.querySelector('math') ?? this.querySelector('math') ?? this).getBoundingClientRect()
    return `${width} ${height}`
  }

  /** For what `draw` could not say itself. Nothing here can clean a source or make a message of HTML. So the source shows as it is, with our words before it.
   * The words are a copy of those of `problem` in safe.ts, and a test compares them. */
  #sayProblem(kind: Kind, isBlock: boolean, number: string, message: string): void {
    this.#key = '' // the next change tries again
    const words = span('ubc-problem', kind === 'formula' && !isBlock ? 'We could not read this maths: '
      : `We could not ${kind === 'formula' ? 'read this maths' : `draw this ${kind}`}. ${message} Here is what was written: `)
    words.lang = 'en'
    const word = span('ubc-word', 'Equation ')
    word.lang = 'en'
    this.#drawn.replaceChildren(isBlock ? span('ubc-equation', ...(number ? [span('ubc-number', word, number)] : []), words) : words)
    this.#drawn.hidden = this.#slot.hidden = false
    this.#slot.classList.add('ubc-waiting')
    this.#place.drawn(number, true)
    this.send('ubc-drawn', { ok: false, message })
    this.send('ubc-refit', null)
  }

  #isHeld(): boolean {
    const holder = holderOf(this)
    if (holder) this.warn(`is in <${holder.localName}>, where a list to open does not belong. So it is brief here: write brief.`)
    return !!holder
  }

  /** `html` is what `draw` made, and `notAllowed` looked at it. No other HTML ever comes here. */
  #put(html: string): void {
    const parsed = new DOMParser().parseFromString(html, 'text/html')
    const focused = this.shadowRoot.activeElement?.matches('summary') ? 'summary' : this.shadowRoot.activeElement?.matches('.ubc-scroll') ? '.ubc-scroll' : ''
    this.#drawn.replaceChildren(...parsed.body.childNodes)
    this.#openList(this.#drawn)
    if (!focused) return
    if (focused === '.ubc-scroll') this.#watch(this.#drawn)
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

  #watch(root: Element): void {
    this.#sizes.disconnect()
    this.#boxes = [...root.querySelectorAll<HTMLElement>('.ubc-scroll')]
    for (const box of this.#boxes) for (const each of [box, box.firstElementChild]) if (each) this.#sizes.observe(each)
    this.#checkScroll()
    this.#dress((this.constructor as typeof UbcDrawing).kind, root)
  }

  /** A box that really scrolls is a stop for the keyboard, with a name. One that fits is not. In a label or a button there is no stop. */
  #checkScroll(): void {
    this.fitted()
    if (this.#list?.isConnected && !this.#isTheirs && this.wantsOpen(this.#list) !== this.#isOpen) this.changed() // something around it has another look
    for (const box of this.#boxes) {
      const scrolls = box.scrollWidth > box.clientWidth + 1 && !holderOf(this)?.matches('label, button, a, summary')
      if (scrolls === box.hasAttribute('tabindex')) continue
      if (!scrolls) for (const each of ['tabindex', 'role', 'aria-label']) box.removeAttribute(each)
      else {
        box.tabIndex = 0
        box.setAttribute('role', 'region')
        box.setAttribute('aria-label', box.querySelector('[role="img"]')?.getAttribute('aria-label') ?? box.previousElementSibling?.textContent ?? 'Equation')
      }
    }
  }
}

/**
 * Maths, written in LaTeX.
 * @element ubc-formula
 * @attr {boolean} block - The maths is on a line of its own.
 * @attr {string} describe - What the maths says, in words.
 * @attr {string} number - The number of the equation, such as 2.2. Write `block` too. A link to `#equation-2.2` finds it. Use each number once.
 * @attr {string} look - Write `lines`, `textbook` or `board`. Write `block` too. With no look, it has the one of `data-formulas` around it, or `lines`.
 * @fires {CustomEvent<{ ok: boolean, message?: string }>} ubc-drawn - The drawing is there, or the message for a wrong source.
 * @fires {CustomEvent<null>} ubc-refit - It needs more or less space than before. `<ubc-stage>` uses this.
 * @slot - The LaTeX as text, or what `formula()` made on the server.
 */
export class UbcFormula extends UbcDrawing {
  static tag = 'ubc-formula'
  static kind = 'formula' as const
  static observedAttributes = ['block', 'describe', 'number', 'look']
  static switches = ['block']
  static styles = shadowStyles()
  #look: string | undefined

  /** A look is only for the styles, so a new one draws nothing again. */
  protected override render(): void {
    const written = this.getAttribute('look')
    const look = lookOf(written)
    const fault = written && faultOfLook(written, this.isOn('block'))
    if (fault) this.warn(fault)
    if (look && look !== written) this.setAttribute('look', look)
    super.render()
    if (this.#look !== undefined && this.#look !== look) this.send('ubc-refit', null)
    this.#look = look
  }
}

/**
 * A molecule, written in SMILES.
 * @element ubc-molecule
 * @attr {string} name - What a person calls it. Every molecule needs one.
 * @attr {string} describe - What the drawing means, in words.
 * @attr {boolean} brief - It has no list to open: for a label, a button or a projector.
 * @fires {CustomEvent<{ ok: boolean, message?: string }>} ubc-drawn - The drawing is there, or the message for a wrong source.
 * @fires {CustomEvent<null>} ubc-refit - It needs more or less space than before. `<ubc-stage>` uses this.
 * @slot - The SMILES as text, or what `molecule()` made on the server.
 */
export class UbcMolecule extends UbcDrawing {
  static tag = 'ubc-molecule'
  static kind = 'molecule' as const
  static observedAttributes = ['name', 'describe', 'brief']
  static switches = ['brief']
  static styles = shadowStyles(blocks.molecule)
}

/** Writes an attribute that says on, off, or nothing. The property of a switch cannot say "off": it removes the attribute. */
function write(element: Element, name: string, value: unknown): void {
  if (value == null) return element.removeAttribute(name)
  const words = value === true ? '' : String(value)
  if (element.getAttribute(name) !== words) element.setAttribute(name, words)
}
/** The words of a projector are never smaller, in px. A half is for rounding. */
const leastOnStage = 23.5
/** The words of a drawing that shows. The small signs on a box do not count. */
const wordsOfBoxes = 'svg text:not(.ubc-dia-number *, .ubc-dia-here *, .ubc-dia-alert *, .ubc-dia-sequenceNumber)'

/**
 * A diagram, written in Mermaid.
 * @element ubc-diagram
 * @attr {string} name - What a person calls it. Every diagram needs one. People see it as the caption.
 * @attr {string} describe - What the drawing means, in words.
 * @attr {boolean} brief - It has no list to open: for a label, a button or a projector.
 * @attr {string} look - Write `figure`, `key` or `board`. With no look, it has the one of `data-diagrams` around it, or `figure`. `key` opens the list in words.
 * @attr {string} current - The box where the reader is, by its id in the source.
 * @attr {string} direction - The way a flowchart runs, in place of what the source says: `down`, `up`, `right` or `left`.
 * @attr {string} fit - Write `turn` or `scroll`. With `turn`, the default, a flowchart that is too wide runs down the page. With `scroll`, it keeps its form and scrolls.
 * @attr {boolean} open - The list in words starts open. `open="false"` keeps it closed in the look `key`.
 * @attr {boolean} words-first - The words come before the drawing.
 * @attr {boolean} caption - `caption="false"` hides the name that people see. With `brief`, `caption` shows it.
 * @fires {CustomEvent<{ ok: boolean, message?: string }>} ubc-drawn - The drawing is there, or the message for a wrong source.
 * @fires {CustomEvent<null>} ubc-refit - It needs more or less space than before. `<ubc-stage>` uses this.
 * @slot - The Mermaid text, or what `diagram()` made on the server. That drawing is finished: later, only `look`, `fit` and `open` change it.
 */
export class UbcDiagram extends UbcDrawing {
  static tag = 'ubc-diagram'
  static kind = 'diagram' as const
  static observedAttributes = ['name', 'describe', 'brief', 'look', 'current', 'direction', 'fit', 'open', 'words-first', 'caption']
  static switches = ['brief', 'words-first']
  static styles = shadowStyles(blocks.diagram)
  /** The look and the fit of the last time. */
  #style: string | undefined
  #soon: ReturnType<typeof setTimeout> | undefined

  /** They are not in `switches`, because "off" is not the same as "not written". */
  get open(): boolean | null { return writtenSwitch(this.getAttribute('open')) ?? null }
  set open(value: boolean | null | undefined) { write(this, 'open', value) }
  get caption(): boolean | null { return writtenSwitch(this.getAttribute('caption')) ?? null }
  set caption(value: boolean | null | undefined) { write(this, 'caption', value) }

  protected override settings(): Options {
    return {
      // `draw` warns for a wrong direction, so it gets what is written.
      direction: (this.getAttribute('direction') ?? '') as NonNullable<Options['direction']>, current: this.getAttribute('current') ?? '', wordsFirst: this.isOn('words-first'),
      open: this.open!, caption: this.caption!, // `draw` reads null as not written
    }
  }

  protected override wantsOpen(list: Element): boolean {
    return this.open ?? getComputedStyle(list).getPropertyValue('--_dia-open').trim() === '1'
  }

  /** The look and the fit are only for the styles, so a new one draws nothing again. */
  protected override render(): void {
    const style = (['look', 'fit'] as const).map((name) => {
      const written = this.getAttribute(name)
      const choice = diagramChoiceOf(name, written)
      const fault = faultOfDiagram(name, written)
      if (fault) this.warn(fault)
      if (choice && choice !== written) this.setAttribute(name, choice)
      return choice
    }).join()
    super.render()
    if (this.#style !== undefined && this.#style !== style) this.send('ubc-refit', null)
    this.#style = style
  }

  /** On a projector, words that are too small tell the author. It waits, because the stage and the other drawings on it can still change their size. */
  protected override fitted(): void {
    clearTimeout(this.#soon)
    if (holderOf(this)?.localName === 'ubc-stage') this.#soon = setTimeout(() => this.#checkWords(), 300)
  }

  #checkWords(): void {
    const view = this.ownerDocument.defaultView
    // In a small window a stage is an ordinary page, with smaller words. The numbers are those of src/elements/stage.ts.
    if (!this.isConnected || !view || !holderOf(this)?.matches(':defined') || view.matchMedia('(width < 48rem) or (height < 30rem)').matches) return
    for (const text of (this.source ? this.shadowRoot : this).querySelectorAll<SVGTextElement>(wordsOfBoxes)) {
      if (!text.getClientRects().length) continue // it is in a drawing for another width
      const { a = 0, b = 0 } = text.getScreenCTM() ?? {}
      if (parseFloat(getComputedStyle(text).fontSize) * Math.hypot(a, b) < leastOnStage) return this.warn('has too many boxes for a projector.')
    }
  }
}

define(UbcFormula, UbcMolecule, UbcDiagram)
