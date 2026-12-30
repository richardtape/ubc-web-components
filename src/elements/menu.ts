import { UbcElement, setText, type Setting } from '../base.ts'
import { languageOf, setWords, type Theirs } from '../language.ts'
import * as card from '../menu/card.ts'
import * as sheet from '../menu/sheet.ts'
import * as strip from '../menu/strip.ts'
import { addSheet } from '../sheet.ts'

/** What a layout gets. The panel holds the list, or the question. The element made it, and it is in the page. */
export type Menu = {
  host: HTMLElement
  button: HTMLButtonElement
  panel: HTMLElement
  /** Closes the menu. The focus goes to the button, unless the person pressed another control. */
  close(): void
}
export type Layout = (menu: Menu) => {
  open(): void
  /** The panel shows other things now: the question in place of the list. */
  changed(): void
  close(): void
}
/** The detail of the event `ubc-menu-ask`. `go` sends the action with `asked=yes`, once. */
export type MenuAsk = { action: string; about: string; go(): void }

const layouts: Record<string, { layout: Layout; styles: string }> = { sheet, card, strip }

/** The links and buttons stay in the page, so these styles go there too. A layout adds its own after them. */
const sharedStyles = `
  .ubc-menu-button {
    /* The size of the <summary> in theme.css, so the page does not jump when the script comes. In a table, its place is there too. */
    position: relative; /* for the words that only a screen reader finds */
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5em;
    inline-size: fit-content;
    min-inline-size: max(44px, 2.75rem);
    min-block-size: max(44px, 2.75rem);
    margin: 0;
    padding: 0.25rem 0.75rem;
    overflow-wrap: normal;
    border-color: transparent;
    color: var(--ubc-color-action);
  }
  .ubc-menu-button::after { content: ""; flex: none; inline-size: 0.6em; block-size: 0.4em; background: currentColor; clip-path: polygon(0 0, 100% 0, 50% 100%); forced-color-adjust: none }
  .ubc-menu-button[aria-expanded="true"] { border-color: var(--ubc-color-action); background: var(--ubc-color-action); color: var(--ubc-color-on-action) }
  .ubc-menu-button[aria-expanded="true"]::after { rotate: 180deg }
  @media (forced-colors: active) { .ubc-menu-button::after { background: ButtonText } }
  .ubc-menu-button > .voice, ubc-menu[button="dots"] .ubc-menu-word { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap }
  ubc-menu[button="dots"] > .ubc-menu-button { padding: 0 }
  ubc-menu[button="dots"] > .ubc-menu-button::after { inline-size: 1.25rem; block-size: 0.25rem; clip-path: none; mask: radial-gradient(circle, #000 0.11rem, #0000 0.13rem) 0 / 33.34% 100% }
  .ubc-menu-panel {
    box-sizing: border-box;
    inline-size: 20rem;
    max-inline-size: calc(100% - 1rem);
    padding: 0.375rem;
    border: 1px solid var(--ubc-control-edge, var(--ubc-color-control));
    border-radius: var(--ubc-surface-radius, var(--ubc-radius));
    background: var(--ubc-color-page);
    color: var(--ubc-color-text);
    font-size: var(--ubc-text-m);
    font-weight: 400;
    text-align: start;
    white-space: normal; /* a cell of a table can have its own */
    overflow-wrap: anywhere;
    overflow: auto;
    overscroll-behavior: contain;
  }
  .ubc-menu-panel::backdrop { background: none }
  .ubc-menu-panel [hidden] { display: none } /* also in the shadow root of an app, with no theme.css */
  .ubc-menu-panel ul { margin: 0; padding: 0; list-style: none }
  .ubc-menu-panel li { max-inline-size: none; margin: 0 }
  .ubc-menu-panel li > :is(a, button) {
    display: block;
    box-sizing: border-box;
    inline-size: 100%;
    min-block-size: max(44px, 2.75rem);
    margin: 0;
    padding: 0.625rem 0.75rem;
    border: 0;
    background: none;
    color: inherit;
    font-weight: 600;
    line-height: 1.4;
    text-align: start;
    text-decoration: none;
  }
  .ubc-menu-panel li > :is(a, button):not([aria-disabled="true"]):hover { background: var(--ubc-color-surface) }
  .ubc-menu-panel li > :focus-visible { outline-offset: -3px }
  .ubc-menu-panel li > [aria-disabled="true"] { color: var(--ubc-color-muted); font-weight: 400; cursor: default }
  .ubc-menu-panel small { display: block; font-size: var(--ubc-text-s); font-weight: 400 }
  .ubc-menu-panel li > [data-asks] { color: var(--ubc-color-bad) }
  .ubc-menu-panel li:not(:has(> [data-asks])) + li:has(> [data-asks]) { margin-block-start: 0.375rem; padding-block-start: 0.375rem; border-block-start: 1px solid var(--ubc-color-line) }
  .ubc-menu-ask { display: flex; gap: 0.625rem; padding: 0.625rem }
  .ubc-menu-ask > * { margin: 0 }
  .ubc-menu-ask > :is(p:first-child, .ubc-menu-why) { font-weight: 650 }
  .ubc-menu-ask > [data-waits] { background: none; color: var(--ubc-color-bad) }
  @media (forced-colors: active) { .ubc-menu-ask > [data-waits] { border-style: dashed } }
`
const pageStyles =
  sharedStyles +
  Object.values(layouts)
    .map(({ styles }) => styles)
    .join('')

/** The menu that is open. A page has one at most. */
let current: UbcMenu | undefined

/** A press on yes that begins this soon after the question shows can be the second press of a double press, in ms. A finger gives no other sign. */
const slip = 500
/** And this soon after a press that did not count, it can be the next one of the same hurry. */
const calm = 300
/** What a person can press in the list. */
const pressable = 'a, button, input:is([type="submit"], [type="image"])'
const control = 'a, button, input, select, textarea, summary, label, [tabindex]:not([tabindex^="-"]), [contenteditable]'

function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  name: string,
  ...inside: Node[]
): HTMLElementTagNameMap[K] {
  const part = document.createElement(tag)
  if (name) part.className = `ubc-menu-${name}`
  part.append(...inside)
  return part
}

// A field with the name `action` or `elements` hides that part of its form. So these come from the class, and no name can hide them.
const formParts = HTMLFormElement.prototype
const { addEventListener: addTo, removeEventListener: removeFrom } = EventTarget.prototype

/** The words of an action, without the reason that it is not available. */
const wordsOf = (line: HTMLButtonElement) =>
  [...line.childNodes]
    .filter((part) => part.nodeName !== 'SMALL')
    .map((part) => part.textContent)
    .join('')
    .trim() ||
  line.ariaLabel ||
  line.value

/** Nobody can send it any more. */
const isGone = (line: HTMLButtonElement) =>
  !line.isConnected || !line.form || line.matches(':disabled, [aria-disabled="true"]')

/** The whole address, and how the form sends. The address of the page is a part of it, and a script can change that. */
const addressOf = (line: HTMLButtonElement) => [
  line.hasAttribute('formaction') ? line.formAction : line.form && Reflect.get(formParts, 'action', line.form),
  line.hasAttribute('formmethod') ? line.formMethod : line.form && Reflect.get(formParts, 'method', line.form),
]

/** What the fields of the form send. The app does not hear this look at them, because it can add something new each time. */
function dataOf({ form }: HTMLButtonElement): unknown[] {
  if (!form) return []
  const quiet = (event: Event) => event.stopImmediatePropagation()
  const root = Node.prototype.getRootNode.call(form)
  root.addEventListener('formdata', quiet, true)
  try {
    return [...new FormData(form)].map(([name, value]) => [
      name,
      typeof value === 'string' ? value : value.name && [value.name, value.size, value.lastModified],
    ])
  } finally {
    root.removeEventListener('formdata', quiet, true)
  }
}

/**
 * A button that opens a short list of actions about one thing.
 * @element ubc-menu
 * @attr {string} about - The name of the thing. The button is then "Actions for Ice core data" for a screen reader.
 * @attr {'sheet' | 'card' | 'strip'} layout - How the actions show. The default is "sheet".
 * @attr {'dots'} button - Three dots in place of the word.
 * @attr {string} close - The word of the Close button of "sheet". The default is "Close".
 * @attr {string} again - What it says when it asks again, because the app changed something under the question. The default is "Something changed. Look again before you answer."
 * @fires {CustomEvent<MenuAsk>} ubc-menu-ask - A person chose a dangerous action. After `preventDefault()` the element does not ask, and `event.detail.go()` sends the action.
 * @slot - A `<details>` with a `<summary>` and a list of links and buttons, in a form.
 */
export class UbcMenu extends UbcElement {
  static tag = 'ubc-menu'
  static observedAttributes = ['about', 'layout', 'button', 'close', 'again']
  static styles = `:host { display: block }`
  declare about: Setting
  declare layout: Setting
  declare button: Setting
  declare close: Setting
  declare again: Setting

  #button: HTMLButtonElement | undefined
  #panel!: HTMLElement
  /** The name of the thing and a Close button, for a layout that shows them. It is made at the first opening. */
  #head: HTMLElement | undefined
  #ask: HTMLElement | undefined
  #yes: HTMLElement | undefined
  #layout!: ReturnType<Layout>
  /** It ends what an open menu listens to. A closed menu has none, so 200 of them listen to nothing outside themselves. */
  #open: AbortController | undefined
  /** From this time on, a press on yes counts. Before the browser painted the question, it is never. */
  #waits = Infinity
  /** The start of the last press. A page that was busy hears a press late, but the time in the event is true. */
  #down: PointerEvent | undefined
  /** The parts around the menu when it opened. When its row goes, the focus goes to the nearest one that is still there. */
  #around: HTMLElement[] = []
  /** An app can write new lines, or a new `<details>`, at any time. */
  #changes = new MutationObserver(() => this.changed())

  constructor() {
    super()
    this.shadowRoot.append(document.createElement('slot'))
    // It hears a press before the scripts of the app do. So no script deletes something before the question.
    this.addEventListener('click', (event) => this.#press(event), true)
    this.addEventListener('keydown', (event) => this.#key(event))
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#changes.observe(this, { childList: true, subtree: true, attributeFilter: ['disabled'] })
  }

  disconnectedCallback(): void {
    this.#changes.disconnect()
    this.#shut()
  }

  protected render(): void {
    const wanted = this.getAttribute('layout') || 'sheet'
    const layout = Object.hasOwn(layouts, wanted) ? wanted : 'sheet'
    if (layout !== wanted) this.warn(`has no layout "${wanted}". It has: ${Object.keys(layouts).join(', ')}.`)
    const details = this.querySelector<HTMLDetailsElement>(':scope > details')
    if (
      details ||
      this.#button?.parentNode !== this ||
      this.#panel.parentNode !== this ||
      this.#panel.dataset.layout !== layout
    )
      this.#build(details, layout)
    if (!this.#button) return
    addSheet(this, pageStyles)

    const about = this.getAttribute('about') ?? ''
    if (!about.trim()) this.warn('needs about="…", the name of the thing. Without it, all menus sound the same.')
    let [word, voice] = this.#button.children as unknown as HTMLElement[]
    if (!word?.matches('.ubc-menu-word') || !voice) {
      // it is new, or the app wrote other words in it
      word = make('span', 'word', ...this.#button.childNodes)
      voice = Object.assign(make('span', ''), { className: 'voice' })
      this.#button.append(word, voice)
    }
    if (!word.childElementCount && !word.textContent.trim()) setWords(word, ['Actions'])
    setWords(voice, about.trim() && !this.#button.ariaLabel ? [' for ', this.#theirs(about)] : [])
    this.#panel.ariaLabel = this.#button.ariaLabel ?? this.#button.textContent
    if (this.#head) this.#writeHead()

    for (const line of this.#panel.querySelectorAll<HTMLButtonElement>(
      ':scope li button:is([disabled], [aria-disabled="true"])',
    )) {
      // A disabled button takes no focus, so a person with a keyboard would never meet the reason. It becomes a part of the name.
      line.removeAttribute('disabled')
      line.ariaDisabled = 'true'
      const why = line.parentElement!.querySelector(':scope > small')
      if (why) line.append(' ', why)
      // The attribute is gone, so the browser would not see that an app sets the property to false.
      Object.defineProperty(line, 'disabled', {
        configurable: true,
        get: () => line.ariaDisabled === 'true',
        set: (isOff: boolean) => {
          line.ariaDisabled = isOff ? 'true' : null
        },
      })
    }
    if (this.#panel.querySelector('a[data-asks]'))
      this.warn('asks only for a button, and not for a link with data-asks.')
    const lists = this.#lists()
    for (const list of lists) {
      list.hidden = !!this.#ask
      list.role = 'list' // Safari forgets it, because the list has no marks
    }
    const lines = lists.flatMap((list) => [...list.children])
    const last = lines.filter((line) => line.querySelector('[data-asks]'))
    if (last.some((line, i) => line !== lines.at(i - last.length))) lists.at(-1)!.append(...last)
    this.#changes.takeRecords() // these changes are ours
  }

  /** As `closest`, but only inside this element. The menu can stand in a list of the app. */
  #near = <E extends HTMLElement>(part: Element | null, selector: string): E | undefined => {
    const found = part?.closest?.<E>(selector)
    return found && found !== (this as Element) && this.contains(found) ? found : undefined
  }

  /** The lists that are in the panel now. An app can write new ones at any time, so nothing remembers them. */
  #lists = (from: Element = this.#panel) =>
    [...from.querySelectorAll<HTMLElement>('ul, ol')].filter((list) => !this.#near(list.parentElement, 'ul, ol'))

  /** Makes the button and the panel from `<details>`. Without it, this element is a clone, or has a new layout: then the old parts give the words and the lists. */
  #build(details: HTMLDetailsElement | null, layout: string): void {
    this.#shut()
    const lists = this.#lists(details ?? this)
    if (!lists.length) {
      if (document.readyState !== 'loading')
        this.warn('needs a <details> with a <summary> and a <ul> of links and buttons.')
      this.#button = undefined
      return
    }
    const summary = details?.querySelector('summary')
    const old = this.querySelector<HTMLButtonElement>(':scope > .ubc-menu-button')
    const focused = this.#focused()
    const hadFocus = details?.contains(focused)
    const button = (!details && old) || make('button', '', ...(summary?.childNodes ?? []))
    if (button !== old) {
      for (const { name, value } of summary?.attributes ?? []) button.setAttribute(name, value)
      button.type = 'button'
      button.classList.add('quiet', 'ubc-menu-button')
    }
    button.ariaExpanded = 'false'
    const panel = make(layout === 'sheet' ? 'dialog' : 'div', 'panel', ...lists)
    panel.dataset.layout = layout
    panel.hidden = true
    panel.tabIndex = -1 // Safari gives a pressed button no focus, and this part gets it then. Without it, the focus leaves the menu
    if (layout !== 'sheet') panel.role = 'group'
    if (details) {
      // A hidden field with a token must post as before. So what is not a list stays in the form, out of sight.
      summary?.remove()
      const rest = make('div', 'rest', ...details.childNodes)
      rest.hidden = true
      if (rest.textContent.trim() || rest.querySelector('a, button, img, select, textarea, input:not([type="hidden"])'))
        this.warn('shows only lists of links and buttons. It hides the other words and fields in <details>.')
      this.querySelector(':scope > .ubc-menu-rest')?.remove()
      if (rest.childElementCount) this.prepend(rest)
    }
    for (const part of this.querySelectorAll(':scope > :is(details, .ubc-menu-button, .ubc-menu-panel)'))
      if (part !== button) part.remove()
    if (button !== old) this.append(button)
    button.after(panel)
    this.#head = undefined
    this.#button = button
    this.#panel = panel
    this.#layout = layouts[layout]!.layout({ host: this, button, panel, close: () => this.#shut() })
    if (details?.open) this.#show() // the person opened it before the script came
    if (hadFocus) (focused === summary ? button : focused)?.focus({ preventScroll: true })
  }

  /** The part of this page, or of the shadow root around the element, that has the focus. */
  #focused = () => (this.getRootNode() as Document | ShadowRoot).activeElement as HTMLElement | null
  #isHere = () => this.contains(this.#focused())

  /** Words of the app have the language of the page around the element. The part itself says "en" after its first drawing. */
  #theirs = (words: string): Theirs => ({ theirs: words, lang: languageOf(this) })

  #writeHead(): void {
    if (this.#head?.parentNode !== this.#panel) {
      this.#head = make('div', 'head', make('h2', ''), Object.assign(make('button', 'close'), { type: 'button' }))
      this.#head.hidden = true
      this.#panel.prepend(this.#head)
    }
    const [name, button] = this.#head.children as unknown as [HTMLElement, HTMLElement]
    const close = this.getAttribute('close')
    setText(name, this.getAttribute('about') ?? '')
    setWords(button, [close ? this.#theirs(close) : 'Close'])
  }

  #show(): void {
    if (this.#open || !this.#button) return
    if (current) current.#shut(false)
    current = this
    this.#open = new AbortController()
    const { signal } = this.#open
    this.#writeHead()
    this.#around = []
    for (let part = this.parentElement; part && part !== document.body; part = part.parentElement)
      this.#around.push(part)
    this.#button.ariaExpanded = 'true'
    this.#button.focus({ preventScroll: true }) // Safari gives a button no focus from a press, and then the keys do nothing
    this.#panel.hidden = false
    this.#layout.open()

    const options = { signal, capture: true }
    addEventListener(
      'pointerdown',
      (event) => {
        if (event.isPrimary) this.#down = event
      },
      options,
    ) // not a second finger
    for (const type of ['mousedown', 'click'] as const)
      addEventListener(type, (event) => this.#anywhere(event), options)
    addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || event.isComposing) return
        // Not for a dialog of the app around it.
        event.preventDefault()
        event.stopPropagation()
        this.#shut()
      },
      options,
    )
    // Tab went on to the next thing, and a panel over the page could cover that. A press does not close it here: see #anywhere.
    addEventListener(
      'keyup',
      (event) => {
        if (event.key === 'Tab' && !this.#isHere() && this.#panel.matches(':popover-open')) this.#shut()
      },
      options,
    )
    // The row of the menu can go behind a filter, or become a block. No event says so.
    const blocks = this.closest('[data-ubc-stacked]')
    const look = () => {
      if (signal.aborted) return
      if (performance.now() >= this.#waits) this.#yes?.removeAttribute('data-waits')
      if (this.#button!.checkVisibility() && this.closest('[data-ubc-stacked]') === blocks) requestAnimationFrame(look)
      else this.#shut()
    }
    requestAnimationFrame(look)
  }

  /** Closes the menu. Without `takeFocus`, the focus stays where the person put it. */
  #shut(takeFocus = true): void {
    if (!this.#open) return
    this.#open.abort()
    this.#open = undefined
    current = undefined
    this.#button!.ariaExpanded = 'false'
    this.#layout.close()
    this.#panel.hidden = true
    this.#ask?.remove()
    this.#ask = this.#yes = undefined
    for (const list of this.#lists()) list.hidden = false
    if (!takeFocus) return
    /** Nothing has the focus, or a part of this element that nobody sees any more. */
    const isLost = () =>
      document.activeElement === document.body || (this.#isHere() && !this.#focused()!.checkVisibility())
    if (isLost()) this.#button!.focus({ preventScroll: true })
    // The button can be out of the page now, or hidden. The app may be about to put it back, or to move the focus itself.
    queueMicrotask(() => {
      for (const part of [this.#button!, ...this.#around]) {
        if (!isLost()) return
        if (!part.isConnected || !part.checkVisibility()) continue
        if (part !== this.#button && !part.hasAttribute('tabindex')) {
          part.tabIndex = -1
          part.addEventListener('blur', () => part.removeAttribute('tabindex'), { once: true })
        }
        part.focus({ preventScroll: true })
      }
    })
  }

  /** Any press in the window while the menu is open. A press with a key, or of a script, has the detail 0, and it always counts. */
  #anywhere(event: MouseEvent): void {
    const path = event.composedPath()
    const isInside = path.includes(this)
    // Quick presses can be right on a part of a layout that only scrolls. A layout can also say that a press is its own.
    let isSlip =
      event.detail > 1 && !this.#down?.defaultPrevented && (!isInside || !!this.#near(path[0] as Element, pressable))
    if (event.type === 'click' && event.detail) {
      const began = (this.#down ?? event).timeStamp // a click of a tool can come with no pointer, and then its own time is right
      this.#down = undefined
      // Only yes can do harm, and only time stops it. All else that a person can press here is safe, so its first press counts at once.
      if (this.#yes && path.includes(this.#yes)) isSlip = began < this.#waits
      if (isSlip) {
        this.#waits = Math.max(this.#waits, began + calm)
        if (this.#yes) this.#yes.dataset.waits = '' // what looks ready counts, so it cannot look ready now
      }
    }
    if (event.type === 'mousedown' && event.detail > 1) event.preventDefault() // it takes no focus away from the question
    if (isSlip) {
      // the question can be smaller than the list, so the second press of a double press can be on the page too
      event.preventDefault()
      event.stopImmediatePropagation()
    } else if (event.type === 'click' && !isInside) {
      const isControl = !!(path[0] as Element).closest?.(control)
      this.#shut(!isControl)
      if (!isControl) this.#button!.focus({ preventScroll: true }) // ubc-app around it can have the focus from this press
    }
  }

  #press(event: MouseEvent): void {
    const pressed = this.#near<HTMLButtonElement>(event.target as Element, pressable)
    if (!pressed) return
    if (pressed === this.#button) {
      if (event.detail > 1) return
      return this.#open ? this.#shut() : this.#show()
    }
    // Only the button that was pressed says if it asks. The app can have written it a moment ago, and nothing has read it yet.
    const asks = pressed.matches('[data-asks]:not(a)')
    if (asks || pressed.ariaDisabled === 'true') {
      event.preventDefault()
      event.stopPropagation()
      if (pressed.ariaDisabled !== 'true') this.#choose(pressed)
    } else if (this.#panel?.contains(pressed) && this.#near(pressed, 'ul, ol, .ubc-menu-close')) this.#shut() // before the app hears it, so the app can move the focus
  }

  #key(event: KeyboardEvent): void {
    if (event.key === 'Enter' && event.repeat) return event.preventDefault() // a key that is held is one press
    if (!this.#open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const lines = [...this.#panel.querySelectorAll<HTMLElement>(`li > :is(${pressable}), .ubc-menu-ask button`)].filter(
      (line) => line.checkVisibility(),
    )
    const at = lines.indexOf(this.#focused()!)
    const to = { ArrowDown: at + 1, ArrowUp: at < 0 ? -1 : at - 1, Home: 0, End: -1 }[event.key]
    if (to === undefined) return
    event.preventDefault()
    lines.at(to % lines.length)?.focus()
  }

  /** A dangerous action. The app can ask in its own dialog, or the element asks here. */
  #choose(line: HTMLButtonElement): void {
    this.render() // it can be new
    if (!this.#button) return
    if (!line.form) this.warn('has no form around it, so a yes sends nothing.')
    const action = (line: HTMLButtonElement) =>
      JSON.stringify([this.getAttribute('about'), line.value, addressOf(line)])
    const before = action(line)
    let isSent = false
    /** The app asked, so the fields can be new: a reason, for example. */
    const go = () => {
      this.#shut()
      if (isSent) return
      const now = this.#lineNow(line)
      if (!now || action(now) !== before) return this.#sentNothing()
      isSent = true
      this.#sendIt(now)
    }
    // A dialog of the app gives the focus back to what had it. The line is hidden then, and the button is not.
    if (this.#open) this.#button.focus({ preventScroll: true })
    if (!this.send<MenuAsk>('ubc-menu-ask', { action: line.value, about: this.getAttribute('about') ?? '', go }))
      return this.#shut()
    if (isSent) return
    if (!this.#open) {
      // Enter in a field of the form can press Delete, and the menu can be far away. Below the top edge, a bar of the app can cover it.
      const { top, bottom } = this.#button.getBoundingClientRect()
      this.#button.scrollIntoView({
        block: top < 0 || bottom > innerHeight ? 'center' : 'nearest',
        behavior: 'instant',
      })
      this.#show()
    }
    this.#question(line)
  }

  /** This action, as it is in the page now. An app can write the same list again, so what counts is what a line says and sends, and not which node it is. */
  #lineNow(line: HTMLButtonElement): HTMLButtonElement | undefined {
    if (!isGone(line)) return line
    if (line.isConnected) return // it is there, and nobody can send it
    const nameOf = ({ name, value, formAction }: HTMLButtonElement) => JSON.stringify([name, value, name || formAction])
    return [...this.#panel.querySelectorAll<HTMLButtonElement>('[data-asks]:not(a)')].find(
      (each) => !isGone(each) && nameOf(each) === nameOf(line),
    )
  }

  /** Puts the question in the place of the list. When the thing changed before the yes, it asks `again`, about the thing of now. */
  #question(line: HTMLButtonElement, again = false): void {
    const { asks, note, yes, no } = line.dataset
    /** All that the person read, and all that the form sends. An app can use the same parts for another thing while the question shows. */
    const thing = (line: HTMLButtonElement) =>
      JSON.stringify([
        this.getAttribute('about'),
        wordsOf(line),
        addressOf(line),
        dataOf(line),
        ...['name', 'value', 'data-asks', 'data-note', 'data-yes'].map((name) => line.getAttribute(name)),
      ])
    const [before, form] = [thing(line), line.form]
    const words = wordsOf(line)
    const [question, more, why, sure, keep] = [
      make('p', ''),
      make('p', ''),
      make('p', 'why'),
      make('button', ''),
      make('button', ''),
    ]
    // Only one menu asks at a time, so one id is enough.
    question.id = 'ubc-menu-asks'
    question.textContent = asks || `${words}?`
    more.id = 'ubc-menu-note'
    more.textContent = note ?? ''
    more.hidden = !note
    why.id = 'ubc-menu-why'
    why.hidden = !again
    sure.type = keep.type = 'button'
    sure.className = 'danger'
    sure.dataset.waits = '' // it looks paler. It is not disabled, because a key or a switch counts at once
    sure.textContent = yes || words
    keep.className = 'quiet'
    // The focus goes to this new button, so a screen reader says all of it, once.
    keep.setAttribute(
      'aria-describedby',
      [why, question, more]
        .filter((part) => !part.hidden)
        .map((part) => part.id)
        .join(' '),
    )
    sure.addEventListener('click', () => {
      const now = this.#lineNow(line)
      if (!now) {
        this.#shut()
        return this.#sentNothing()
      }
      const isSame = () => now.form === form && thing(now) === before
      if (!isSame()) return this.#question(now, true)
      this.#shut()
      if (!isGone(now) && isSame()) return this.#sendIt(now)
      // The focus came back to the button, and a script of the app that heard it changed something.
      this.#show()
      this.#question(now, true)
    })
    keep.addEventListener('click', () => this.#shut())
    this.#ask?.remove()
    this.#ask = make('div', 'ask', question, more, why, sure, keep)
    this.#yes = sure
    for (const list of this.#lists()) list.hidden = true
    this.#panel.append(this.#ask)
    setWords(keep, [no ? this.#theirs(no) : 'Keep it'])
    const reason = this.getAttribute('again')
    if (again) setWords(why, [reason ? this.#theirs(reason) : 'Something changed. Look again before you answer.'])
    this.#waits = Infinity
    // The second frame comes after the browser painted the first one.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (this.#yes === sure) this.#waits = performance.now() + slip
      }),
    )
    keep.focus({ preventScroll: true })
    this.#layout.changed()
  }

  #sentNothing = () => this.warn('sent nothing, because the action went away or changed after the question.')

  /** The form of the app sends it, as after a press on the line. `asked=yes` is only in the data of this one sending. */
  #sendIt(line: HTMLButtonElement): void {
    if (!['submit', 'image'].includes(line.type))
      return this.warn('asks for a button that sends no form. Leave out its type.')
    const add = ({ formData }: FormDataEvent) => {
      // A script of the app can send another action of this form while it hears `submit`.
      if (!line.name || formData.getAll(line.name).includes(line.value)) formData.set('asked', 'yes')
    }
    const form = line.form!
    addTo.call(form, 'formdata', add as EventListener)
    try {
      formParts.requestSubmit.call(form, line)
    } finally {
      removeFrom.call(form, 'formdata', add as EventListener)
    }
  }
}
