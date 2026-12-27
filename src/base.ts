// What every element shares. Each element is one file in elements/, and index.ts defines them all.

/** The value of a setting, such as `total`: text or nothing, and what else it takes. */
export type Setting<T = never> = string | T | null | undefined

/** The attributes that every HTML element can have. `aria-*`, `data-*` and event handlers are allowed too.
 * The touch handlers are in this list because a desktop browser can lack them. */
const everywhere = new Set(
  `accesskey autocapitalize autocorrect autofocus class contenteditable dir draggable enterkeyhint exportparts
  headingoffset headingreset hidden id inert inputmode is itemid itemprop itemref itemscope itemtype lang nonce
  ontouchcancel ontouchend ontouchmove ontouchstart part popover role slot
  spellcheck style tabindex title translate virtualkeyboardpolicy writingsuggestions xml:lang xml:space xmlns`.split(
    /\s+/,
  ),
)

/** What other libraries write on an element: HTMX, Alpine, Vue and Angular. */
const ofOthers = /^(aria-|data-|hx-|x-|v-|ng-|_ng|:|@)/

/** theme.css cannot reach inside an element, so these rules are repeated there. The focus shows without theme.css too. */
const sharedStyles = `
  *, ::before, ::after { box-sizing: border-box }
  :host([hidden]:not([hidden="until-found"])), [hidden]:not([hidden="until-found"]) { display: none !important }
  :focus-visible { outline: 3px solid var(--ubc-color-focus, CanvasText); outline-offset: 3px }
  /* Only a screen reader finds these words. The element around them has a position, or a page gets empty room to scroll. */
  .voice { position: absolute; inline-size: 1px; block-size: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap }
`
const sheets = new WeakMap<typeof UbcElement, CSSStyleSheet>()

function sheetOf(element: typeof UbcElement): CSSStyleSheet {
  let sheet = sheets.get(element)
  if (!sheet) {
    sheet = new CSSStyleSheet()
    sheet.replaceSync(sharedStyles + element.styles)
    sheets.set(element, sheet)
  }
  return sheet
}

/**
 * The base of every element.
 *
 * List the attributes in `static observedAttributes = ['total', 'unit']`. That one list makes a change draw again,
 * makes any other attribute warn, and goes into the documentation. Describe each with `@attr` above the class.
 * `define` also makes each one a property, with its name in camelCase: write `declare total: Setting<number>` for its type.
 * List the ones that are only on or off in `static switches = ['sortable']` too, and read them with `isOn`.
 *
 * Make the parts once, in the constructor, and put them in `this.shadowRoot`. Then `render` only changes them.
 * So the focus, the selection and the scroll position stay.
 */
export abstract class UbcElement extends HTMLElement {
  static tag: string
  static styles = ''
  static observedAttributes: readonly string[] = []
  static switches: readonly string[] = []

  /** `observedAttributes` reports only the attributes in the list, so this finds the others. */
  static #watcher = new MutationObserver((records) => {
    for (const { target } of records) (target as UbcElement).#checkAttributes()
  })

  /** The elements that wait for a drawing. A page that goes to the background gets no frame, so they draw at that moment. */
  static #waiting = new Set<UbcElement>()
  static {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) for (const element of UbcElement.#waiting) queueMicrotask(() => element.#draw()) // one by one, so an error stops only its own element
    })
  }

  declare readonly shadowRoot: ShadowRoot
  #warned = new Set<string>()

  constructor() {
    super()
    this.attachShadow({ mode: 'open' }).adoptedStyleSheets = [sheetOf(this.constructor as typeof UbcElement)]
  }

  /** The element moved to the document of a frame. A sheet belongs to one document, so the browser took it away. */
  adoptedCallback(): void {
    const view = this.ownerDocument.defaultView
    if (!view) return
    const sheet = new view.CSSStyleSheet()
    sheet.replaceSync(sharedStyles + (this.constructor as typeof UbcElement).styles)
    this.shadowRoot.adoptedStyleSheets = [sheet]
  }

  /** An element with its own `connectedCallback` calls this one first. */
  connectedCallback(): void {
    this.#takeEarlyProperties()
    this.#checkAttributes()
    UbcElement.#watcher.observe(this, { attributes: true })
    this.changed()
  }

  attributeChangedCallback(_name: string, before: string | null, after: string | null): void {
    if (before !== after) this.changed()
  }

  /** Brings the parts up to date. Read the attributes and the data here. Do not call it: call `changed`. */
  protected abstract render(): void

  /** Asks for one drawing: in the next frame, or at the end of this task when the page is in the background.
   * Without that, words that the app took away could flash when a person comes back. */
  protected changed(): void {
    if (UbcElement.#waiting.has(this) || !this.isConnected) return
    UbcElement.#waiting.add(this)
    if (document.hidden) queueMicrotask(() => this.#draw())
    else requestAnimationFrame(() => this.#draw())
  }

  #draw(): void {
    if (UbcElement.#waiting.delete(this) && this.isConnected) this.render()
  }

  /** Whether a setting is on. In HTML, `moderate="false"` and `moderate="0"` are on, and then a class sees hidden words. So here they are off. */
  protected isOn(name: string): boolean {
    const value = this.getAttribute(name)
    if (!isOff(value)) return value !== null
    this.warn(`has ${name}="${value!.trim().toLowerCase()}", so it is off. To turn it off, remove the attribute.`)
    return false
  }

  /** Sends an event to the page. It returns false when a listener called `preventDefault`. The name has the prefix of the tag. */
  protected send<T>(name: `${string}-${string}`, detail: T): boolean {
    return this.dispatchEvent(new CustomEvent<T>(name, { detail, bubbles: true, composed: true, cancelable: true }))
  }

  /** Tells the developer about a mistake, in the console. The same message appears once for each element. */
  protected warn(message: string): void {
    if (this.#warned.has(message)) return
    this.#warned.add(message)
    console.warn(`<${this.localName}> ${message}`, this)
  }

  /** A property that was set before the element was defined hides the setter. This gives its value to the setter. */
  #takeEarlyProperties(): void {
    for (const [name, value] of Object.entries(this)) {
      if (!(name in Object.getPrototypeOf(this))) continue
      Reflect.deleteProperty(this, name)
      Reflect.set(this, name, value)
    }
  }

  #checkAttributes(): void {
    const own = (this.constructor as typeof UbcElement).observedAttributes
    for (const { name, value } of this.attributes) {
      if (own.includes(name) || everywhere.has(name) || ofOthers.test(name)) continue
      if (name.startsWith('on') && name in this) continue
      if (Object.getOwnPropertyDescriptor(Object.getPrototypeOf(this), name)?.set) {
        this.warn(`${name} is a property: set it in a script.`)
        continue
      }
      const near = nearest(name, own)
      const help = near
        ? `The nearest is "${near}": write <${this.localName} ${near}${value && '="…"'}>.`
        : own.length
          ? `It has: ${own.join(', ')}.`
          : 'It has none of its own.'
      this.warn(`has no attribute "${name}". ${help}`)
    }
  }
}

/** What means "off" for a setting that is only on or off. SQLite gives 0 for false. */
const isOff = (value: string | null) => value !== null && /^\s*(false|0)\s*$/i.test(value)

/** The name of the property of an attribute: `sign-in` is `signIn`. */
const propertyOf = (attribute: string) => attribute.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())

/**
 * Makes each attribute of an element a property too, because a script and a framework set properties. `true` is the empty
 * attribute. `false`, `null` and `undefined` remove it, and so does the number 0 when the setting is only on or off.
 * Any other value is its text. It writes only what is new, because
 * an app can set the same value each time it draws, and each write is a change for the observers of an element.
 */
function addSettings(element: typeof UbcElement): void {
  for (const name of element.observedAttributes) {
    const property = propertyOf(name)
    if (property in element.prototype) continue // it is a property already, of this element or of every element
    const isSwitch = element.switches.includes(name)
    const isOn = (value: string | null) => value !== null && !isOff(value)
    Object.defineProperty(element.prototype, property, {
      configurable: true,
      enumerable: true,
      get(this: UbcElement) {
        const value = this.getAttribute(name)
        return isSwitch ? isOn(value) : value
      },
      set(this: UbcElement, value: unknown) {
        const now = this.getAttribute(name)
        if (value === false || value == null || (isSwitch && (value === 0 || value === 0n))) this.removeAttribute(name)
        else if (value === true ? !(isSwitch ? isOn(now) : now === '') : now !== String(value))
          this.setAttribute(name, value === true ? '' : String(value))
      },
    })
  }
}

/** Defines each element. It skips a name that is already defined, so a page can load the script twice. */
export function define(...elements: (typeof UbcElement)[]): void {
  for (const element of elements) {
    if (customElements.get(element.tag)) continue
    addSettings(element) // first, because the browser makes the elements of the page in the next line
    customElements.define(element.tag, element as unknown as CustomElementConstructor)
  }
}

/** Sets the words of a part, only when they are new. So a selection stays, and a screen reader does not say them again. */
export function setText(part: Element, words: string): void {
  if (part.textContent !== words) part.textContent = words
}

/** A page has one main landmark. This part is it, unless the page wrote its own `<main>`. It does not look inside other elements' shadow roots. */
export function mainUnlessThePageHasOne(part: Element): void {
  if (document.querySelector('main, [role="main"]')) part.removeAttribute('role')
  else part.setAttribute('role', 'main')
}

const drawn = new WeakMap<Element, Map<string, HTMLElement>>()

/**
 * Draws one child of `parent` for each item, in order. It keeps the child of each key from the last time. It moves as
 * few of them as it can, because a child that moves loses a text selection inside it. It never moves the child that has the focus.
 * `make` runs once for a key, so it gets only the key. `update` runs each time, and puts in everything else.
 * `parent` must hold nothing else.
 */
export function drawEach<T, E extends HTMLElement>(
  parent: Element,
  items: readonly T[],
  keyOf: (item: T, index: number) => string,
  make: (key: string) => E,
  update: (child: E, item: T) => void,
): void {
  arrange(parent, childrenFor(parent, items, keyOf, make, update))
}

/** Children that are in the page already, such as those that the server wrote, by their key. Call it once, before the first drawing. */
export const adopt = (parent: Element, children: ReadonlyMap<string, HTMLElement>): void =>
  void drawn.set(parent, new Map(children))

/** The first half of `drawEach`: it makes and updates the children, and removes the old ones. It returns them, and `arrange` puts them in place. */
export function childrenFor<T, E extends HTMLElement>(
  parent: Element,
  items: readonly T[],
  keyOf: (item: T, index: number) => string,
  make: (key: string) => E,
  update: (child: E, item: T) => void,
): E[] {
  const before = drawn.get(parent) as Map<string, E> | undefined
  const now = new Map<string, E>()
  items.forEach((item, index) => {
    const key = keyOf(item, index)
    let name = key
    while (now.has(name)) name += '+' // two items with one key are both drawn
    const child = before?.get(name) ?? make(key)
    update(child, item)
    now.set(name, child)
  })
  drawn.set(parent, now)
  for (const [key, child] of before ?? []) if (!now.has(key)) child.remove()
  return [...now.values()]
}

/** The second half of `drawEach`: it puts these children in this order. Other children of `parent` stay where they are, and these come before `end`. */
export function arrange(parent: Element, children: readonly Element[], end: Element | null = null): void {
  const focused = (parent.getRootNode() as Document | ShadowRoot).activeElement
  const still = inOrder(
    children,
    [...parent.children],
    children.find((child) => child.contains(focused)),
  )
  let next = end
  for (const child of [...children].reverse()) {
    if (!still.has(child)) parent.insertBefore(child, next)
    next = child
  }
}

/** The most children that are in the right order already, so they can stay where they are. `keep` is always one of them. */
function inOrder(children: readonly Element[], before: Element[], keep: Element | undefined): Set<Element> {
  type Run = { child: Element; at: number; rest: Run | undefined }
  const places = new Map(before.map((child, at) => [child, at]))
  const keepAt = keep && places.get(keep)
  /** For each length, the run of that length that ends first in the old order. The next child can go after the most runs then. */
  const runs: Run[] = []
  let isAfterKeep = false
  for (const child of children) {
    const at = places.get(child)
    if (at === undefined) continue // it is new
    if (child === keep) isAfterKeep = true
    else if (keepAt !== undefined && at > keepAt !== isAfterKeep) continue // it goes to the other side of `keep`
    let length = runs.length
    while (length > 0 && runs[length - 1]!.at > at) length--
    runs[length] = { child, at, rest: runs[length - 1] }
  }
  const still = new Set<Element>()
  for (let run = runs.at(-1); run; run = run.rest) still.add(run.child)
  return still
}

/** The name that needs the fewest changes to become this one, if that is at most half of its letters. */
function nearest(name: string, names: readonly string[]): string | undefined {
  const [best] = names.map((each) => ({ each, far: distance(name, each) })).sort((a, b) => a.far - b.far)
  return best && best.far <= name.length / 2 ? best.each : undefined
}

/** How many letters to add, remove or replace to make one word from the other. */
function distance(from: string, to: string): number {
  let row = Array.from({ length: to.length + 1 }, (_, i) => i)
  for (let i = 1; i <= from.length; i++) {
    const next = [i]
    for (let j = 1; j <= to.length; j++)
      next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (from[i - 1] === to[j - 1] ? 0 : 1)))
    row = next
  }
  return row[to.length]!
}
