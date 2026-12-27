// The script of a page, built as content.js. It defines the three elements. It takes only types from draw.ts and safe.ts: they are
// a file of their own, which loads with the first source. A page with only drawings of the server never asks for it.
import { UbcElement, define } from '../../src/base.ts'
import type { Draw, Kind, Options, Renderer } from './draw.ts'
import { fitPaper, moreOf, paperName, setMore, unfit } from './more.ts'
import { Place } from './numbers.ts'
import {
  diagramChoiceOf,
  faultOfDiagram,
  faultOfLook,
  faultOfMoleculeLook,
  isOn,
  lookOf,
  moleculeLookOf,
  numberOf,
  writtenSwitch,
} from './settings.ts'
import { blocks, firstStyles, mathsFont } from './styles.ts'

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
    sheet.replaceSync(
      (drawFile?.styles[kind] ?? '') + (stylesOf.get(kind) ?? '') + (isBlock ? (drawFile?.styles.look ?? '') : ''),
    )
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
    drawing.catch(() => {
      drawing = undefined
    }) // so the next drawing tries again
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
  for (
    let each: Element | null = start;
    each;
    each =
      each.parentElement ??
      each.assignedSlot ??
      ((each.getRootNode() as ShadowRoot).host as Element | undefined) ??
      null
  )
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
      const all = [...UbcDrawing.#waiting]
        .filter(([, before]) => hasCome || !before)
        .map(([element, before]) => ({ element, before, now: element.#sizeOfMaths() }))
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
    for (const root of [this, this.shadowRoot]) root.addEventListener('toggle', this.#hearList, true) // it does not bubble
    // A framework can change the text in place, so this looks at the characters too. An old drawing beside a new source is a wrong one.
    new MutationObserver(() => this.changed()).observe(this, { childList: true, characterData: true, subtree: true })
  }

  override connectedCallback(): void {
    this.#hasEntered = true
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

  // ---- The list in words: who opened or closed it last
  /** The list that shows, and whether we opened it. */
  #list: HTMLDetailsElement | undefined
  #isOpen = false
  /** A person opened or closed it, so it stays. It is undefined before the first list. */
  #isTheirs: boolean | undefined
  #hasEntered = false

  /** The settings that only this kind has. */
  protected settings(): Options {
    return {}
  }
  /** The source and the settings of the drawing that shows, without those that keep its form. */
  #form = ''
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
      this.#isTheirs = root === this && list.open !== wants && list.open !== this.leftOpen(list)
    }
    if (!this.#isTheirs) this.#isOpen = wants
    list.open = this.#isOpen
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
      name: this.getAttribute('name') ?? '',
      describe: this.getAttribute('describe') ?? '',
      block: kind === 'formula' && this.isOn('block'),
      brief: kind !== 'formula' && (this.isOn('brief') || this.#isHeld()),
      number: kind === 'formula' ? (this.getAttribute('number') ?? '') : '',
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

  #sheet: CSSStyleSheet | undefined
  /** Gives it the rules of its drawing, and `root` the font of maths. A sheet or a font that fails never stops a drawing. */
  #dress(kind: Kind, root?: Element): void {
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
      if (root?.querySelector('math')) this.#waitForFont()
    } catch {
      /* the maths shows in another font */
    }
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
      face.loaded.then(
        () => {
          UbcDrawing.#hasFontCome = true
          UbcDrawing.#measure()
        },
        () => {},
      ) // without the font, the maths stays as it is
    }
    UbcDrawing.#waiting.set(this, '')
    UbcDrawing.#measure()
  }

  #sizeOfMaths(): string {
    const { width, height } = (
      this.#drawn.querySelector('math') ??
      this.querySelector('math') ??
      this
    ).getBoundingClientRect()
    return `${width} ${height}`
  }

  /** For what `draw` could not say itself. Nothing here can clean a source or make a message of HTML. So the source shows as it is, with our words before it.
   * The words are a copy of those of `problem` in safe.ts, and a test compares them. */
  #sayProblem(kind: Kind, isBlock: boolean, number: string, message: string): void {
    this.#key = '' // the next change tries again
    const words = span(
      'ubc-problem',
      kind === 'formula' && !isBlock
        ? 'We could not read this maths: '
        : `We could not ${kind === 'formula' ? 'read this maths' : `draw this ${kind}`}. ${message} Here is what was written: `,
    )
    words.lang = 'en'
    const word = span('ubc-word', 'Equation ')
    word.lang = 'en'
    this.#drawn.replaceChildren(
      isBlock ? span('ubc-equation', ...(number ? [span('ubc-number', word, number), ' '] : []), words) : words,
    )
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
    if (holder)
      this.warn(`is in ${tagOf(holder)}, where a list to open does not belong. So it is brief here: write brief.`)
    return !!holder
  }

  /** `html` is what `draw` made, and `notAllowed` looked at it. No other HTML ever comes here. */
  #put(html: string): void {
    const parsed = new DOMParser().parseFromString(html, 'text/html')
    const focused = this.shadowRoot.activeElement?.matches('summary')
      ? 'summary'
      : this.shadowRoot.activeElement?.matches('.ubc-scroll')
        ? '.ubc-scroll'
        : ''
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
    if (stage && !drawFile)
      loadDrawFile().then(
        () => this.#checkSoon(),
        () => {},
      ) // without it, wide maths only scrolls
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
    const own = (what: string) =>
      [...root.querySelectorAll(what)].find((each) => (each.closest('ubc-formula') ?? this) === this)
    const math = own('math')
    if (!math) return
    // Our own words have a mark. Others are those of draw.ts.
    const mark = 'data-ubc-voice'
    const voice = own('.ubc-voice')
    if (!voice || voice.hasAttribute(mark) || isNew) {
      const words = describe || (holder ? math.querySelector('annotation')?.textContent || this.source : '')
      if (holder && !describe)
        this.warn(
          `has no describe, and stands in a ${tagOf(holder)}. A screen reader then hears only the LaTeX. Write describe="…".`,
        )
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
    if (!UbcDrawing.#toCheck.size)
      requestAnimationFrame(() => {
        const all = [...UbcDrawing.#toCheck]
        UbcDrawing.#toCheck.clear()
        UbcDrawing.#check(all.filter((each) => each.isConnected))
      })
    UbcDrawing.#toCheck.add(this)
  }

  /** For a diagram: its size, or the look around it, can be another one. */
  #look(): void {
    this.fitted()
    if (this.#list?.isConnected && !this.#isTheirs && this.wantsOpen(this.#list) !== this.#isOpen) this.changed()
  }

  /** A box that really scrolls is a stop for the keyboard, with a name. One that fits is not. In a label or a button there is no stop.
   * All elements of one frame come together. It reads every size first, and then it writes, so there is one layout. */
  static #check(all: UbcDrawing[]): void {
    for (const stage of new Set(all.map((each) => UbcDrawing.#stages.get(each)))) {
      if (!stage) continue
      const own = [...UbcDrawing.#stages].filter(([, each]) => each === stage).map(([element]) => element)
      drawFile?.fitOnStage(
        stage,
        own.flatMap((each) => each.#boxes),
        () => own[0]!.send('ubc-refit', null),
      )
      all.push(...own)
    }
    for (const each of new Set(all)) each.#look()
    const found = [...new Set(all)].flatMap((element) =>
      element.#boxes.map((box) => ({ box, more: moreOf(box), scrolls: !element.#isInControl })),
    )
    for (const { box, more, scrolls } of found) {
      setMore(box, more)
      if ((scrolls && !!more) === box.hasAttribute('tabindex')) continue
      if (!more || !scrolls) for (const each of ['tabindex', 'role', 'aria-label']) box.removeAttribute(each)
      else {
        box.tabIndex = 0
        box.setAttribute('role', 'region')
        box.setAttribute(
          'aria-label',
          box.querySelector('[role="img"]')?.getAttribute('aria-label') ??
            box.previousElementSibling?.textContent ??
            'Equation',
        )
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
 * @attr {string} look - Write `figure`, `board` or `beside`. With no look, it has the one of `data-molecules` around it, or `figure`. When only `data-molecules` changes, the list in words opens or closes at once.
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
  static observedAttributes = [
    'name',
    'describe',
    'brief',
    'look',
    'mark',
    'hydrogens',
    'stereo',
    'colors',
    'caption',
    'open',
  ]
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
      mark: this.getAttribute('mark') ?? '',
      caption: this.getAttribute('caption') ?? '',
      hydrogens: this.isOn('hydrogens'),
      stereo: this.isOn('stereo'),
      colors: this.isOn('colors'),
      ...(this.open !== null && { open: this.open }),
    }
  }

  /** The look opens only a short list. */
  protected override wantsOpen(list: Element): boolean {
    return (
      this.open ??
      (list.matches('.ubc-short') && getComputedStyle(list).getPropertyValue('--_ubc-mol-open').trim() === '1')
    )
  }
  protected override leftOpen(list: Element): boolean {
    return this.open ?? (list.matches('.ubc-short') && moleculeLookOf(this.getAttribute('look')) === 'beside')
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
  static observedAttributes = [
    'name',
    'describe',
    'brief',
    'look',
    'current',
    'direction',
    'fit',
    'open',
    'words-first',
    'caption',
  ]
  static switches = ['brief', 'words-first']
  static styles = firstStyles(blocks.diagram)
  /** The look and the fit of the last time. */
  #style: string | undefined
  #soon: ReturnType<typeof setTimeout> | undefined

  /** They are not in `switches`, because "off" is not the same as "not written". */
  get open(): boolean | null {
    return writtenSwitch(this.getAttribute('open')) ?? null
  }
  set open(value: boolean | null | undefined) {
    write(this, 'open', value)
  }
  get caption(): boolean | null {
    return writtenSwitch(this.getAttribute('caption')) ?? null
  }
  set caption(value: boolean | null | undefined) {
    write(this, 'caption', value)
  }

  protected override settings(): Options {
    return {
      // `draw` warns for a wrong direction, so it gets what is written.
      direction: (this.getAttribute('direction') ?? '') as NonNullable<Options['direction']>,
      current: this.getAttribute('current') ?? '',
      wordsFirst: this.isOn('words-first'),
      open: this.open!,
      caption: this.caption!, // `draw` reads null as not written
    }
  }

  protected override wantsOpen(list: Element): boolean {
    return this.open ?? getComputedStyle(list).getPropertyValue('--_dia-open').trim() === '1'
  }
  protected override leftOpen(): boolean {
    return this.open ?? diagramChoiceOf('look', this.getAttribute('look')) === 'key'
  }

  /** The look and the fit are only for the styles, so a new one draws nothing again. */
  protected override render(): void {
    const style = (['look', 'fit'] as const)
      .map((name) => {
        const written = this.getAttribute(name)
        const choice = diagramChoiceOf(name, written)
        const fault = faultOfDiagram(name, written)
        if (fault) this.warn(fault)
        if (choice && choice !== written) this.setAttribute(name, choice)
        return choice
      })
      .join()
    super.render()
    if (this.#style !== undefined && this.#style !== style) this.send('ubc-refit', null)
    this.#style = style
  }

  /** On a projector, words that are too small tell the author. It waits, because the stage and the other drawings on it can still change their size. */
  protected override fitted(): void {
    clearTimeout(this.#soon)
    if (holderOf(this, 'ubc-stage')) this.#soon = setTimeout(() => this.#checkWords(), 300)
  }

  #checkWords(): void {
    const view = this.ownerDocument.defaultView
    // In a small window a stage is an ordinary page, with smaller words. The numbers are those of src/elements/stage.ts.
    if (
      !this.isConnected ||
      !view ||
      !holderOf(this, 'ubc-stage')?.matches(':defined') ||
      view.matchMedia('(width < 48rem) or (height < 30rem)').matches
    )
      return
    for (const text of (this.source ? this.shadowRoot : this).querySelectorAll<SVGTextElement>(wordsOfBoxes)) {
      if (!text.getClientRects().length) continue // it is in a drawing for another width
      const { a = 0, b = 0 } = text.getScreenCTM() ?? {}
      if (parseFloat(getComputedStyle(text).fontSize) * Math.hypot(a, b) < leastOnStage)
        return this.warn('has too many boxes for a projector.')
    }
  }
}

define(UbcFormula, UbcMolecule, UbcDiagram)
