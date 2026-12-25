// The script of a page, built as content.js. It defines the three elements. It takes only types from draw.ts and safe.ts: they are
// a file of their own, which loads with the first source. A page with only drawings of the server never asks for it.
import { UbcElement, define } from '../../src/base.ts'
import type { Draw, Kind, Renderer } from './draw.ts'
import { fitPaper, moreOf, paperName, setMore, unfit } from './more.ts'
import { Place } from './numbers.ts'
import { faultOfLook, faultOfMoleculeLook, isOn, lookOf, moleculeLookOf, numberOf } from './settings.ts'
import { blocks, firstStyles, mathsFont } from './styles.ts'

type Options = NonNullable<Parameters<Draw>[2]>

/** The build writes the names of the files here: draw.ts, each renderer, and the maths font. They stand beside content.js, wherever an app serves them. */
declare const DRAW: string
declare const RENDERERS: Partial<Record<Kind, string>>
declare const FONT: string

const urlOf = (file: string) => new URL(file, import.meta.url).href

/** The styles that came with a renderer, as text. */
const stylesOf = new Map<Kind, string>()
type DrawFile = typeof import('./draw.ts')
/** What came with draw.ts. */
let drawFile: DrawFile | undefined
/** One sheet for all elements of a kind, and one for all equations on a line of their own. Another sheet costs each element time. A sheet works
 * only in the document that made it, and an element can move to an iframe. */
const sheets = new WeakMap<Document, Map<string, CSSStyleSheet>>()
function sheetOf(kind: Kind, isBlock: boolean, page: Document): CSSStyleSheet | undefined {
  if (!page.defaultView || !(drawFile || stylesOf.has(kind))) return
  const own = sheets.get(page) ?? new Map<string, CSSStyleSheet>()
  sheets.set(page, own)
  const key = [kind, isBlock, !!drawFile, stylesOf.has(kind)].join() // the two files can come one after the other
  let sheet = own.get(key)
  if (!sheet) {
    sheet = new page.defaultView.CSSStyleSheet()
    sheet.replaceSync((drawFile?.styles[kind] ?? '') + (stylesOf.get(kind) ?? '') + (isBlock ? drawFile?.styles.look ?? '' : ''))
    own.set(key, sheet)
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
/** Loads draw.ts, once. */
function loadDrawFile(): Promise<Draw> {
  if (!drawing) {
    drawing = import(urlOf(DRAW)).then((file: DrawFile) => {
      drawFile = file
      return file.makeDraw(loadRenderer)
    })
    drawing.catch(() => { drawing = undefined }) // so the next drawing tries again
  }
  return drawing
}
/** A renderer loads at the same time, and does not wait for draw.ts. */
function loadDraw(kind: Kind): Promise<Draw> {
  void loadRenderer(kind) // `draw` asks for it again, and says when it did not load
  return loadDrawFile()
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

/** What a person presses or chooses. Each takes its name from the words in it. */
const controls = `label, button, a, summary, [role^=menuitem i], ${'button,tab,radio,checkbox,switch,option,treeitem,link'.replace(/\w+/g, '[role=$& i]')}`
/** And what names another thing: a group of choices, or the cells of a table. */
const names = `${controls}, legend, th, [role$=header i]`
/** How the author wrote it, for a warning. */
const tagOf = (holder: Element) => `<${holder.localName}${holder.role ? ` role="${holder.role}"` : ''}>`
/** The nearest element around `start` that `which` matches. It looks through shadow roots. */
function holderOf(start: Element, which: string): Element | undefined {
  for (let each: Element | null = start; each; each = each.parentElement ?? each.assignedSlot ?? ((each.getRootNode() as ShadowRoot).host as Element | undefined) ?? null)
    if (each !== start && each.matches(which)) return each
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
  #sizes = new ResizeObserver(() => this.#checkSoon())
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
    for (const list of [UbcDrawing.#waiting, UbcDrawing.#stages, UbcDrawing.#all])
      for (const element of list.keys()) if (!element.ownerDocument.defaultView) list.delete(element)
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
    UbcDrawing.#all.add(this)
    this.#place.enter()
  }

  disconnectedCallback(): void {
    this.#place.leave()
    UbcDrawing.#waiting.delete(this)
    UbcDrawing.#stages.delete(this)
    UbcDrawing.#all.delete(this)
    this.#sizes.disconnect() // or a page would hold it. #watch begins again when it is back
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
    // What a server drew begins with one of these. Any other tag comes from LaTeX such as `x<y`, and the browser made an element of it.
    const first = this.firstElementChild
    if (first && !first.matches('span, div, math')) return this.#sayHolds(first.localName)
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
      return this.#watch(this.#drawn) // it can be in another document now, or in a label or on a stage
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

  #sheet: CSSStyleSheet | undefined
  /** Gives it the rules of its drawing, and `root` the font of maths. A sheet or a font that fails never stops a drawing. */
  #dress(kind: Kind, root?: Element): void {
    try {
      const sheet = sheetOf(kind, kind === 'formula' && this.isOn('block'), this.ownerDocument)
      const all = [...this.shadowRoot.adoptedStyleSheets]
      if (sheet && !all.includes(sheet)) this.shadowRoot.adoptedStyleSheets = [...all.filter((each) => each !== this.#sheet), sheet]
      this.#sheet = sheet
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
    this.#drawn.replaceChildren(isBlock ? span('ubc-equation', ...(number ? [span('ubc-number', word, number), ' '] : []), words) : words)
    this.#drawn.hidden = this.#slot.hidden = false
    this.#slot.classList.toggle('ubc-waiting', !this.firstElementChild)
    this.#place.drawn(number, true)
    this.send('ubc-drawn', { ok: false, message })
    this.send('ubc-refit', null)
  }

  /** The browser read a `<` of the source as a tag. That tag has no end, so it can hold all that comes after it in the page. So nothing in it
   * is hidden or moved: it shows after our message, and a link or a form in it still works. */
  #sayHolds(tag: string): void {
    const { kind } = this.constructor as typeof UbcDrawing
    const isBlock = kind === 'formula' && this.isOn('block')
    const number = isBlock ? numberOf(this.getAttribute('number')) : ''
    const key = `<${tag} ${number}`
    if (key === this.#key) return // something in it changed
    this.warn(`holds <${tag.split(/[^\w-]/)[0]}>. In its text, write &lt; for <.`)
    this.#last++
    this.#sayProblem(kind, isBlock, number, 'It has a mistake.')
    this.#watch(this.#drawn)
    this.#key = key
  }

  #isHeld(): boolean {
    const holder = holderOf(this, `${controls}, ubc-stage`)
    if (holder) this.warn(`is in ${tagOf(holder)}, where a list to open does not belong. So it is brief here: write brief.`)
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
    if (focused === '.ubc-scroll') {
      this.#watch(this.#drawn)
      UbcDrawing.#check([this]) // now, because only a stop can have the focus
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

  #watch(root: Element): void {
    const { kind } = this.constructor as typeof UbcDrawing
    this.#sizes.disconnect()
    this.#boxes = [...root.querySelectorAll<HTMLElement>('.ubc-scroll')]
    const stage = kind === 'formula' && this.#boxes.length && this.isConnected && holderOf(this, 'ubc-stage')
    UbcDrawing.#forgetGone()
    if (stage) UbcDrawing.#stages.set(this, stage)
    else {
      UbcDrawing.#stages.delete(this)
      this.#boxes.forEach(unfit)
    }
    for (const box of this.#boxes) {
      for (const each of [box, box.firstElementChild, box.closest('.ubc-equation')]) if (each) this.#sizes.observe(each)
      box.addEventListener('scroll', this.#mark, { passive: true })
    }
    // In a wider window, maths that we made smaller keeps its size, and no size of ours changes.
    if (stage) this.#sizes.observe(this.ownerDocument.documentElement)
    if (stage && !drawFile) loadDrawFile().then(() => this.#checkSoon(), () => {}) // without it, wide maths only scrolls
    this.#dress(kind, root)
    if (kind === 'formula') this.#sayInHolder(root)
    else this.#isInControl = !!holderOf(this, controls)
    this.#checkSoon()
  }

  /** It is in an element that a person presses, so nothing in it is a stop for the keyboard. */
  #isInControl = false
  #described: string | undefined
  /** Chrome gives maths no words in the name of a label, a button or the head of a column, and other browsers read its signs one by one. So there a screen reader
   * gets only words: the author's, or else the LaTeX. A new `describe` also comes to a drawing of the server, which nobody draws again. */
  #sayInHolder(root: Element): void {
    const holder = holderOf(this, names)
    this.#isInControl = !!holder?.matches(controls)
    const describe = this.getAttribute('describe')?.trim() ?? ''
    const isNew = root === this && this.#described !== undefined && this.#described !== describe
    this.#described = describe
    // What stands in another element of ours, inside this one, is its own. Two would change it in turn, for ever.
    const own = (what: string) => [...root.querySelectorAll(what)].find((each) => (each.closest('ubc-formula') ?? this) === this)
    const math = own('math')
    if (!math) return
    // Our own words have a mark. Others are those of draw.ts.
    const mark = 'data-ubc-voice'
    const voice = own('.ubc-voice')
    if (!voice || voice.hasAttribute(mark) || isNew) {
      const words = describe || (holder ? math.querySelector('annotation')?.textContent || this.source : '')
      if (holder && !describe) this.warn(`has no describe, and stands in a ${tagOf(holder)}. A screen reader then hears only the LaTeX. Write describe="…".`)
      // It changes only what is wrong. In a drawing of the server, each change of the content calls this again.
      if (!words) voice?.remove()
      else if (voice?.textContent !== words) {
        const made = span('ubc-voice', words)
        made.setAttribute(mark, '')
        if (voice) voice.replaceWith(made)
        else root.append(made)
      }
    }
    if (holder) math.setAttribute('aria-hidden', 'true')
    else math.removeAttribute('aria-hidden')
  }

  #mark = ({ target }: Event) => setMore(target as HTMLElement, moreOf(target as HTMLElement))

  /** All that are in a page. */
  static #all = new Set<UbcDrawing>()
  static {
    const boxes = () => [...UbcDrawing.#all].flatMap((each) => each.#boxes)
    addEventListener('beforeprint', () => fitPaper(boxes()))
    addEventListener('afterprint', () => boxes().forEach((box) => box.style.removeProperty(paperName)))
  }

  /** The equations on a projector, each with its stage. */
  static #stages = new Map<UbcDrawing, Element>()
  static #toCheck = new Set<UbcDrawing>()
  #checkSoon(): void {
    if (!UbcDrawing.#toCheck.size) requestAnimationFrame(() => {
      const all = [...UbcDrawing.#toCheck]
      UbcDrawing.#toCheck.clear()
      UbcDrawing.#check(all.filter((each) => each.isConnected))
    })
    UbcDrawing.#toCheck.add(this)
  }

  /** A box that really scrolls is a stop for the keyboard, with a name. One that fits is not. In a label or a button there is no stop.
   * All elements of one frame come together. It reads every size first, and then it writes, so there is one layout. */
  static #check(all: UbcDrawing[]): void {
    for (const stage of new Set(all.map((each) => UbcDrawing.#stages.get(each)))) {
      if (!stage) continue
      const own = [...UbcDrawing.#stages].filter(([, each]) => each === stage).map(([element]) => element)
      drawFile?.fitOnStage(stage, own.flatMap((each) => each.#boxes), () => own[0]!.send('ubc-refit', null))
      all.push(...own)
    }
    const found = [...new Set(all)].flatMap((element) => element.#boxes.map((box) => ({ box, more: moreOf(box), scrolls: !element.#isInControl })))
    for (const { box, more, scrolls } of found) {
      setMore(box, more)
      if ((scrolls && !!more) === box.hasAttribute('tabindex')) continue
      if (!more || !scrolls) for (const each of ['tabindex', 'role', 'aria-label']) box.removeAttribute(each)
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
  static styles = firstStyles()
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
  static styles = firstStyles(blocks.molecule)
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
  static styles = firstStyles(blocks.diagram)
}

define(UbcFormula, UbcMolecule, UbcDiagram)
