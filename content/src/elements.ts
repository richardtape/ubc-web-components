// The script of a page, built as content.js. It defines the three elements. It takes only types from draw.ts and safe.ts: they are
// a file of their own, which loads with the first source. A page with only drawings of the server never asks for it.
import { UbcElement, define } from '../../src/base.ts'
import type { Draw, Kind, makeDraw, Renderer } from './draw.ts'
import { Place } from './numbers.ts'
import { faultOfLook, faultOfMoleculeLook, isOn, lookOf, moleculeLookOf, numberOf } from './settings.ts'
import { blocks, mathsFont, shadowStyles } from './styles.ts'

type Options = NonNullable<Parameters<Draw>[2]>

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
    // A framework can change the text in place, so this looks at the characters too. An old drawing beside a new source is a wrong one.
    new MutationObserver(() => this.changed()).observe(this, { childList: true, characterData: true, subtree: true })
  }

  override connectedCallback(): void {
    super.connectedCallback()
    this.#place.enter()
  }

  disconnectedCallback(): void {
    this.#place.leave()
    UbcDrawing.#waiting.delete(this)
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
      this.#openList(this.#drawn) // the look can be new
      return this.#dress(kind, this.#drawn) // it can be in another document now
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
      this.#put(html)
      this.#show(true)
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

  /** The settings that only this kind has. */
  protected settings(): Options { return {} }

  /** The list in words, and how we left it. */
  #list: { part: HTMLDetailsElement; left: boolean } | undefined
  /** What the reader did with it. That stays for the next drawings, until the author writes another `open`. */
  #choice: boolean | undefined
  #written: string | null = null

  /** Opens or closes the list in `root`. First counts the reader, then `open`, and then the look, which opens a short list. */
  #openList(root: Element): void {
    const written = this.getAttribute('open')
    if (this.#list && this.#list.part.open !== this.#list.left) this.#choice = this.#list.part.open
    if (written !== this.#written) this.#choice = undefined
    this.#written = written
    const part = root.querySelector<HTMLDetailsElement>('.ubc-words')
    if (!part) return void (this.#list = undefined)
    const isShort = part.matches('.ubc-short')
    // A list of the server that we see for the first time. When it is not as the server left it, a reader used it before the script ran.
    if (root === this && part !== this.#list?.part && part.open !== (written !== null ? isOn(written) : isShort && moleculeLookOf(this.getAttribute('look')) === 'beside'))
      this.#choice = part.open
    part.open = this.#choice ?? (written !== null ? isOn(written) : isShort && getComputedStyle(part).getPropertyValue('--_ubc-mol-open').trim() === '1')
    this.#list = { part, left: part.open }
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
 * @attr {string} describe - What the drawing means, in words. A screen reader always says it, also when `caption` leaves it out. So do not write the answer of a question in it.
 * @attr {boolean} brief - It has no list to open: for a label, a button or a projector.
 * @attr {string} look - Write `figure`, `board` or `beside`. With no look, it has the one of `data-molecules` around it, or `figure`. When only `data-molecules` changes, the list in words opens or closes at the next change of the molecule.
 * @attr {string} mark - The atoms with a band around them, such as `2-4 7`. The numbers are those of the list in words.
 * @attr {boolean} hydrogens - It draws every hydrogen.
 * @attr {boolean} stereo - It writes (R), (S), (E) and (Z), on the drawing and in the words. They can be the answer to a question.
 * @attr {boolean} colors - Oxygen, nitrogen and other elements have a colour. The letters stay.
 * @attr {string} caption - What people see beside the drawing: any of `name formula describe`, or `none`. It is all three, and `none` with `brief`.
 * @attr {string} open - The list in words starts open. Write `open="false"` to keep it closed in `beside`.
 * @fires {CustomEvent<{ ok: boolean, message?: string }>} ubc-drawn - The drawing is there, or the message for a wrong source.
 * @fires {CustomEvent<null>} ubc-refit - It needs more or less space than before. `<ubc-stage>` uses this.
 * @slot - The SMILES as text, or what `molecule()` made on the server.
 */
export class UbcMolecule extends UbcDrawing {
  static tag = 'ubc-molecule'
  static kind = 'molecule' as const
  static observedAttributes = ['name', 'describe', 'brief', 'look', 'mark', 'hydrogens', 'stereo', 'colors', 'caption', 'open']
  static switches = ['brief', 'hydrogens', 'stereo', 'colors']
  static styles = shadowStyles(blocks.molecule)
  #look: string | undefined

  /** `false` is not the same as nothing: it keeps the list closed in `beside`. So this property writes it. */
  get open(): boolean | null {
    const value = this.getAttribute('open')
    return value === null ? null : isOn(value)
  }
  set open(value: unknown) {
    if (value == null) this.removeAttribute('open')
    else if (this.open !== isOn(value)) this.setAttribute('open', isOn(value) ? '' : 'false')
  }

  protected override settings(): Options {
    return {
      mark: this.getAttribute('mark') ?? '', caption: this.getAttribute('caption') ?? '',
      hydrogens: this.isOn('hydrogens'), stereo: this.isOn('stereo'), colors: this.isOn('colors'),
      ...(this.open !== null && { open: this.open }),
    }
  }

  /** A look is only for the styles, so a new one draws nothing again. */
  protected override render(): void {
    const written = this.getAttribute('look')
    const look = moleculeLookOf(written)
    const fault = faultOfMoleculeLook(written)
    if (fault) this.warn(fault)
    if (look && look !== written) this.setAttribute('look', look)
    super.render()
    if (this.#look !== undefined && this.#look !== look) this.send('ubc-refit', null)
    this.#look = look
  }
}

/**
 * A diagram, written in Mermaid.
 * @element ubc-diagram
 * @attr {string} name - What a person calls it. Every diagram needs one.
 * @attr {string} describe - What the drawing means, in words.
 * @attr {boolean} brief - It has no list to open: for a label, a button or a projector.
 * @fires {CustomEvent<{ ok: boolean, message?: string }>} ubc-drawn - The drawing is there, or the message for a wrong source.
 * @fires {CustomEvent<null>} ubc-refit - It needs more or less space than before. `<ubc-stage>` uses this.
 * @slot - The Mermaid text, or what `diagram()` made on the server.
 */
export class UbcDiagram extends UbcDrawing {
  static tag = 'ubc-diagram'
  static kind = 'diagram' as const
  static observedAttributes = ['name', 'describe', 'brief']
  static switches = ['brief']
  static styles = shadowStyles(blocks.diagram)
}

define(UbcFormula, UbcMolecule, UbcDiagram)
