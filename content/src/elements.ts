// The script of a page, built as content.js. It defines the three elements. It takes only types from draw.ts and safe.ts: they are
// a file of their own, which loads with the first source. A page with only drawings of the server never asks for it.
import { UbcElement, define } from '../../src/base.ts'
import type { Draw, Kind, makeDraw, Renderer } from './draw.ts'
import { faultOfLook, idOf, lookOf, numberOf } from './settings.ts'
import { blocks, mathsFont, shadowStyles } from './styles.ts'

/** The build writes the names of the files here: draw.ts, each renderer, and the maths font. They stand beside content.js, wherever an app serves them. */
declare const DRAW: string
declare const RENDERERS: Partial<Record<Kind, string>>
declare const FONT: string

const urlOf = (file: string) => new URL(file, import.meta.url).href

/** The styles that came with a renderer: one sheet for all elements of its kind. */
const sheets = new Map<Kind, CSSStyleSheet>()

async function importRenderer(kind: Kind): Promise<Renderer> {
  const file = RENDERERS[kind]
  if (!file) throw new Error(`This version has no ${kind}`)
  const { default: renderer, styles } = (await import(urlOf(file))) as { default: Renderer; styles?: string }
  if (styles) {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(styles)
    sheets.set(kind, sheet)
  }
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
/** Loads draw.ts, once. The first renderer loads at the same time, and does not wait for it. */
function loadDraw(kind: Kind): Promise<Draw> {
  if (!drawing) {
    void loadRenderer(kind) // `draw` asks for it again, and says when it did not load
    drawing = import(urlOf(DRAW)).then((file: { makeDraw: typeof makeDraw }) => file.makeDraw(loadRenderer))
    drawing.catch(() => { drawing = undefined }) // so the next drawing tries again
  }
  return drawing
}

/** The maths font. A shadow root cannot declare one, so it belongs to the page. It is there already when the page has content.css.
 * The browser asks for the file when maths uses it, and until then the maths shows in another font. */
function fontOfMaths(): FontFace {
  for (const face of document.fonts) if (face.family.replace(/["']/g, '') === mathsFont) return face
  const face = new FontFace(mathsFont, `url("${urlOf(FONT)}")`, { display: 'swap' })
  document.fonts.add(face)
  return face
}

/** The element around `start` in which a list to open does not belong. It looks through shadow roots. */
function holderOf(start: Element): Element | undefined {
  for (let each: Element | null = start; each; each = each.parentElement ?? each.assignedSlot ?? ((each.getRootNode() as ShadowRoot).host as Element | undefined) ?? null)
    if (each !== start && each.matches('label, button, a, summary, ubc-stage')) return each
  return
}

/** Whether the reader moved, or did something, since the page came or its address changed. Then no drawing that comes late moves the page. */
let hasMoved = scrollY > 0
for (const name of ['scroll', 'wheel', 'pointerdown', 'keydown']) addEventListener(name, ({ target }) => {
  if (name !== 'scroll' || target === document) hasMoved = true // a box that scrolls, such as a chat, is not the page
}, { capture: true, passive: true })
addEventListener('hashchange', () => { hasMoved = false })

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
  /** The boxes that can scroll, and what is in them. */
  #sizes = new ResizeObserver(() => this.#checkScroll())
  #boxes: HTMLElement[] = []
  #waitsForFont = false
  /** The `id` that came from the number. Any other is the author's, and stays. */
  #ownId = ''

  constructor() {
    super()
    this.#drawn.hidden = true
    this.shadowRoot.append(this.#drawn, this.#slot) // the message of #sayNotLoaded stands before the source
    // A framework can change the text in place, so this looks at the characters too. An old drawing beside a new source is a wrong one.
    new MutationObserver(() => this.changed()).observe(this, { childList: true, characterData: true, subtree: true })
  }

  /** The text to draw. A new one draws again. It is empty when the server made the drawing. */
  get source(): string { return this.firstElementChild ? '' : this.textContent ?? '' }
  set source(value: string) {
    const text = String(value ?? '')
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
      this.#watch(this)
      this.#link(numberOf(this.querySelector('.ubc-number')?.lastChild?.textContent))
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
    }
    const key = JSON.stringify([source, options])
    if (key === this.#key) return
    this.#key = key
    this.#slot.classList.toggle('ubc-waiting', !this.#slot.hidden)
    const number = ++this.#last
    // An old drawing beside a new source looks like the answer to it. A short wait shows nothing, so nothing jumps.
    const slow = setTimeout(() => {
      if (number !== this.#last || this.#drawn.hidden) return
      this.#slot.classList.add('ubc-waiting')
      this.#slot.hidden = !(this.#drawn.hidden = true)
      this.send('ubc-refit', null)
    }, 300)
    const draw = await loadDraw(kind).catch(() => undefined)
    const result = number === this.#last ? await draw?.(kind, source, options) : undefined
    clearTimeout(slow)
    if (number !== this.#last) return // a newer source came
    if (!result) return this.#sayNotLoaded(kind, options.block, numberOf(options.number))
    const { html, ok, message, warnings, isLate, number: shown } = result
    if (isLate) this.#key = '' // so it tries again when it is connected again, or gets its source again
    for (const each of warnings) this.warn(each)
    // The rules are there before the drawing, so nothing jumps.
    const sheet = sheets.get(kind)
    const { adoptedStyleSheets } = this.shadowRoot
    if (sheet && !adoptedStyleSheets.includes(sheet)) adoptedStyleSheets.push(sheet)
    this.#put(html)
    this.#show(true)
    this.#watch(this.#drawn)
    this.#link(shown)
    this.send('ubc-drawn', ok ? { ok } : { ok, message })
    this.send('ubc-refit', null)
  }

  /** Without draw.ts nothing here can clean a source or make a message of HTML. So the source stays as it is, with our words before it. */
  #sayNotLoaded(kind: Kind, isBlock: boolean, number: string): void {
    this.#key = '' // the next change tries again
    const message = 'The part that draws it did not load.'
    const words = span('ubc-problem', kind === 'formula' && !isBlock ? 'We could not read this maths: '
      : `We could not ${kind === 'formula' ? 'read this maths' : `draw this ${kind}`}. ${message} Here is what was written: `)
    words.lang = 'en'
    const word = span('ubc-word', 'Equation ')
    word.lang = 'en'
    this.#drawn.replaceChildren(isBlock ? span('ubc-equation', ...(number ? [span('ubc-number', word, number)] : []), words) : words)
    this.#drawn.hidden = false
    if (isBlock) this.#link(number)
    this.send('ubc-drawn', { ok: false, message })
    this.send('ubc-refit', null)
  }

  /** Makes a place to link to from the number of the equation. The first element with a number has it. */
  #link(number: string | undefined): void {
    let id = idOf(number)
    if (this.id && this.id !== this.#ownId && this.id !== id) return
    const first = id && (this.getRootNode() as Document).getElementById?.(id)
    if (first && first !== this) {
      this.warn(`has the number ${number}, but id="${id}" is there already. So a link does not find this one.`)
      id = ''
    }
    this.#ownId = id
    if (id === this.id) return
    if (!id) return this.removeAttribute('id')
    this.id = id
    // The browser looked for this id before it was there. `URL` writes it as the address does.
    if (hasMoved || new URL(`#${id}`, location.href).hash !== location.hash || document.getElementById(id) !== this) return
    hasMoved = true
    this.scrollIntoView()
  }

  #isHeld(): boolean {
    const holder = holderOf(this)
    if (holder) this.warn(`is in <${holder.localName}>, where a list to open does not belong. So it is brief here: write brief.`)
    return !!holder
  }

  /** `html` is what `draw` made, and `notAllowed` looked at it. No other HTML ever comes here. */
  #put(html: string): void {
    const parsed = new DOMParser().parseFromString(html, 'text/html')
    const before = this.#drawn.querySelector('details')
    const focused = this.shadowRoot.activeElement?.matches('summary') ? 'summary' : this.shadowRoot.activeElement?.matches('.ubc-scroll') ? '.ubc-scroll' : ''
    this.#drawn.replaceChildren(...parsed.body.childNodes)
    const after = this.#drawn.querySelector('details')
    if (before && after) after.open = before.open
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
    if (root.querySelector('math')) this.#useFont()
  }

  /** Maths has another size when its font comes. */
  #useFont(): void {
    const face = fontOfMaths()
    if (face.status === 'loaded' || this.#waitsForFont) return
    this.#waitsForFont = true
    face.loaded.then(() => { if (this.isConnected) this.send('ubc-refit', null) }, () => {}) // without the font, the maths stays as it is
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
