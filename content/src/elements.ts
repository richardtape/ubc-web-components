// The script of a page, built as content.js. It defines the three elements.
import { UbcElement, define } from '../../src/base.ts'
import { makeDraw, type Kind, type Renderer } from './draw.ts'
import { blocks, mathsFont, shadowStyles } from './styles.ts'

/** The build writes the file of each renderer here. The files stand beside content.js, wherever an app serves them. */
declare const RENDERERS: Partial<Record<Kind, string>>
/** The file of the maths font, from the build too. */
declare const FONT: string

/** The styles that came with a renderer: one sheet for all elements of its kind. */
const sheets = new Map<Kind, CSSStyleSheet>()

const draw = makeDraw(async (kind) => {
  const file = RENDERERS[kind]
  if (!file) throw new Error(`This version has no ${kind}`)
  const { default: renderer, styles } = (await import(new URL(file, import.meta.url).href)) as { default: Renderer; styles?: string }
  if (styles) {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(styles)
    sheets.set(kind, sheet)
  }
  return renderer
})

/** The maths font. A shadow root cannot declare one, so it belongs to the page. It is there already when the page has content.css.
 * The browser asks for the file when maths uses it, and until then the maths shows in another font. */
function fontOfMaths(): FontFace {
  for (const face of document.fonts) if (face.family.replace(/["']/g, '') === mathsFont) return face
  const face = new FontFace(mathsFont, `url("${new URL(FONT, import.meta.url).href}")`, { display: 'swap' })
  document.fonts.add(face)
  return face
}

/** The element around `start` in which a list to open does not belong. It looks through shadow roots. */
function holderOf(start: Element): Element | undefined {
  for (let each: Element | null = start; each; each = each.parentElement ?? each.assignedSlot ?? ((each.getRootNode() as ShadowRoot).host as Element | undefined) ?? null)
    if (each !== start && each.matches('label, button, a, summary, ubc-stage')) return each
  return
}

/** What our three elements share. Its content is one text, the source, or elements that the server drew. */
abstract class UbcDrawing extends UbcElement {
  static kind: Kind
  #slot = document.createElement('slot')
  #drawn = document.createElement('span')
  /** The source and the settings of the drawing that shows, or that comes next. */
  #key = ''
  /** The boxes that can scroll, and what is in them. */
  #sizes = new ResizeObserver(() => this.#checkScroll())
  #boxes: HTMLElement[] = []
  #waitsForFont = false

  constructor() {
    super()
    this.#drawn.hidden = true
    this.shadowRoot.append(this.#slot, this.#drawn)
    // A framework can change the text in place, so this looks at the characters too. An old drawing beside a new source is a wrong one.
    new MutationObserver(() => this.changed()).observe(this, { childList: true, characterData: true, subtree: true })
  }

  /** The text to draw. A new one draws again. It is empty when the server made the drawing. */
  get source(): string { return this.firstElementChild ? '' : this.textContent ?? '' }
  set source(value: string) {
    const text = String(value ?? '')
    if (this.firstElementChild || this.textContent !== text) this.replaceChildren(text)
  }

  protected render(): void {
    // The browser is still reading the page, so the source can be half there.
    if (document.readyState === 'loading') return void document.addEventListener('DOMContentLoaded', () => this.changed(), { once: true })
    if (!this.source.trim()) {
      this.#key = ''
      this.#show(false)
      this.#watch(this)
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
    }
    const key = JSON.stringify([source, options])
    if (key === this.#key) return
    this.#key = key
    this.#slot.classList.toggle('ubc-waiting', !this.#slot.hidden)
    const { html, ok, message, warnings } = await draw(kind, source, options)
    if (key !== this.#key) return // a newer source came
    for (const each of warnings) this.warn(each)
    // The rules are there before the drawing, so nothing jumps.
    const sheet = sheets.get(kind)
    const { adoptedStyleSheets } = this.shadowRoot
    if (sheet && !adoptedStyleSheets.includes(sheet)) adoptedStyleSheets.push(sheet)
    this.#put(html)
    this.#show(true)
    this.#watch(this.#drawn)
    this.send('ubc-drawn', ok ? { ok } : { ok, message })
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
        box.setAttribute('aria-label', box.querySelector('[role="img"]')?.getAttribute('aria-label') ?? 'Equation')
      }
    }
  }
}

/**
 * Maths, written in LaTeX.
 * @element ubc-formula
 * @attr {boolean} block - The maths is on a line of its own.
 * @attr {string} describe - What the maths says, in words.
 * @fires {CustomEvent<{ ok: boolean, message?: string }>} ubc-drawn - The drawing is there, or the message for a wrong source.
 * @fires {CustomEvent<null>} ubc-refit - It needs more or less space than before. `<ubc-stage>` uses this.
 * @slot - The LaTeX as text, or what `formula()` made on the server.
 */
export class UbcFormula extends UbcDrawing {
  static tag = 'ubc-formula'
  static kind = 'formula' as const
  static observedAttributes = ['block', 'describe']
  static switches = ['block']
  static styles = shadowStyles()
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
