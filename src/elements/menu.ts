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
  about: string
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
    /* The size and the place of the <summary> in theme.css, so the page does not jump when the script comes. */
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
    border-color: transparent;
    color: var(--ubc-color-action);
  }
  :is(td, th) .ubc-menu-button { margin-block: calc(-1 * min(0.625rem, var(--ubc-table-cell-padding, 0.75rem))) }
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
  .ubc-menu-ask { display: grid; gap: 0.625rem; padding: 0.625rem }
  .ubc-menu-ask > * { margin: 0 }
  .ubc-menu-ask > p:first-child { font-weight: 650 }
`
const pageStyles = sharedStyles + Object.values(layouts).map(({ styles }) => styles).join('')

/** The menu that is open. A page has one at most. */
let current: UbcMenu | undefined

/** A press this soon after the question came is the second press of a double press, in ms. A finger gives no other sign. */
const slip = 500
const control = 'a, button, input, select, textarea, summary, label, [tabindex], [contenteditable]'

function make<K extends keyof HTMLElementTagNameMap>(tag: K, name: string, ...inside: Node[]): HTMLElementTagNameMap[K] {
  const part = document.createElement(tag)
  if (name) part.className = `ubc-menu-${name}`
  part.append(...inside)
  return part
}

/**
 * A button that opens a short list of actions about one thing.
 * @element ubc-menu
 * @attr {string} about - The name of the thing. The button is then "Actions for Ice core data" for a screen reader.
 * @attr {'sheet' | 'card' | 'strip'} layout - How the actions show. The default is "sheet".
 * @attr {'dots'} button - Three dots in place of the word.
 * @attr {string} close - The word of the Close button of "sheet". The default is "Close".
 * @fires {CustomEvent<MenuAsk>} ubc-menu-ask - A person chose a dangerous action. After `preventDefault()` the element does not ask, and `event.detail.go()` sends the action.
 * @slot - A `<details>` with a `<summary>` and a list of links and buttons, in a form.
 */
export class UbcMenu extends UbcElement {
  static tag = 'ubc-menu'
  static observedAttributes = ['about', 'layout', 'button', 'close']
  static styles = `:host { display: block }`
  declare about: Setting
  declare layout: Setting
  declare button: Setting
  declare close: Setting

  #button: HTMLButtonElement | undefined
  #panel!: HTMLElement
  #list!: HTMLElement
  /** The name of the thing and a Close button, for a layout that shows them. It is made at the first opening. */
  #head: HTMLElement | undefined
  #ask: HTMLElement | undefined
  #layout!: ReturnType<Layout>
  /** It ends what an open menu listens to. A closed menu has none, so 200 of them listen to nothing outside themselves. */
  #open: AbortController | undefined
  #askedAt = -slip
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
    if (details || this.#panel?.parentNode !== this || this.#panel.dataset.layout !== layout) this.#build(details, layout)
    if (!this.#button) return
    addSheet(this, pageStyles)

    const about = this.getAttribute('about') ?? ''
    if (!about.trim()) this.warn('needs about="…", the name of the thing. Without it, all menus sound the same.')
    const [word, voice] = this.#button.children as unknown as [HTMLElement, HTMLElement]
    if (!word.childElementCount && !word.textContent.trim()) setWords(word, ['Actions'])
    setWords(voice, about.trim() && !this.#button.ariaLabel ? [' for ', this.#theirs(about)] : [])
    this.#panel.ariaLabel = this.#button.ariaLabel ?? this.#button.textContent
    if (this.#head) this.#writeHead()

    for (const line of this.#list.querySelectorAll<HTMLButtonElement>('button[disabled]')) {
      // A disabled button takes no focus, so a person with a keyboard would never meet the reason. It becomes a part of the name.
      line.disabled = false
      line.ariaDisabled = 'true'
      const why = line.parentElement!.querySelector(':scope > small')
      if (why) line.append(' ', why)
    }
    if (this.#list.querySelector('a[data-asks]')) this.warn('asks only for a button, and not for a link with data-asks.')
    const lines = [...this.#list.children]
    const last = lines.filter((line) => line.querySelector('button[data-asks]'))
    if (last.some((line, i) => line !== lines.at(i - last.length))) this.#list.append(...last)
    this.#changes.takeRecords() // these changes are ours
  }

  /** Makes the button and the panel from `<details>`. Without it, this element is a clone, or has a new layout: then the old parts give the words and the list. */
  #build(details: HTMLDetailsElement | null, layout: string): void {
    this.#shut()
    const list = (details ?? this).querySelector<HTMLElement>('ul, ol')
    if (!list) {
      if (document.readyState !== 'loading') this.warn('needs a <details> with a <summary> and a <ul> of links and buttons.')
      return
    }
    const summary = details?.querySelector('summary')
    const old = this.querySelector<HTMLButtonElement>(':scope > .ubc-menu-button')
    const focused = this.#focused()
    const hadFocus = details?.contains(focused)
    let button = old
    if (details || !button) {
      button = make('button', '', make('span', 'word', ...summary?.childNodes ?? []), Object.assign(make('span', ''), { className: 'voice' }))
      for (const { name, value } of summary?.attributes ?? []) button.setAttribute(name, value)
      button.type = 'button'
      button.classList.add('quiet', 'ubc-menu-button')
    }
    button.ariaExpanded = 'false'
    list.hidden = false
    list.role = 'list' // Safari forgets it, because the list has no marks
    const panel = make(layout === 'sheet' ? 'dialog' : 'div', 'panel', list)
    panel.dataset.layout = layout
    panel.hidden = true
    if (layout !== 'sheet') panel.role = 'group'
    for (const part of this.querySelectorAll(':scope > :is(details, .ubc-menu-button, .ubc-menu-panel)')) if (part !== button) part.remove()
    if (button !== old) this.append(button)
    button.after(panel)
    this.#head = undefined
    this.#button = button
    this.#panel = panel
    this.#list = list
    const self = this
    this.#layout = layouts[layout]!.layout({ host: this, button, panel, get about() { return self.getAttribute('about') ?? '' }, close: () => this.#shut() })
    if (details?.open) this.#show() // the person opened it before the script came
    if (hadFocus) (focused === summary ? button : focused)?.focus({ preventScroll: true })
  }

  /** The part of this page, or of the shadow root around the element, that has the focus. */
  #focused = () => (this.getRootNode() as Document | ShadowRoot).activeElement as HTMLElement | null
  #isHere = () => this.contains(this.#focused())

  /** Words of the app have the language of the page around the element. The part itself says "en" after its first drawing. */
  #theirs = (words: string): Theirs => ({ theirs: words, lang: languageOf(this) })

  #writeHead(): void {
    if (!this.#head) {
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
    this.#askedAt = -slip
    this.#writeHead()
    this.#around = []
    for (let part = this.parentElement; part && part !== document.body; part = part.parentElement) this.#around.push(part)
    this.#button.ariaExpanded = 'true'
    this.#button.focus({ preventScroll: true }) // Safari gives a button no focus from a press, and then the keys do nothing
    this.#panel.hidden = false
    this.#layout.open()

    const options = { signal, capture: true }
    for (const type of ['mousedown', 'click'] as const) addEventListener(type, (event) => this.#anywhere(event), options)
    addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || event.isComposing) return
      // Not for a dialog of the app around it.
      event.preventDefault()
      event.stopPropagation()
      this.#shut()
    }, options)
    // Tab went on to the next thing, and a panel over the page could cover that. A press does not close it here: see #anywhere.
    addEventListener('keyup', (event) => {
      if (event.key === 'Tab' && !this.#isHere() && this.#panel.matches(':popover-open')) this.#shut()
    }, options)
    // The row of the menu can go behind a filter, or become a block. No event says so.
    const blocks = this.closest('[data-ubc-stacked]')
    const look = () => {
      if (signal.aborted) return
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
    this.#ask = undefined
    this.#list.hidden = false
    if (!takeFocus) return
    /** Nothing has the focus, or a part of this element that nobody sees any more. */
    const isLost = () => document.activeElement === document.body || (this.#isHere() && !(this.#button!.matches(':focus') && this.#button!.checkVisibility()))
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

  /** Any press in the window while the menu is open. */
  #anywhere(event: MouseEvent): void {
    const isInside = event.composedPath().includes(this)
    // The second press of a double press is not an answer to a question that nobody has read. The question can be smaller
    // than the list, so that press can be on the page too. A keyboard has the detail 0, and it goes to "Keep it".
    if (event.detail && (performance.now() - this.#askedAt < slip || (event.detail > 1 && isInside))) {
      event.preventDefault()
      event.stopImmediatePropagation()
    } else if (event.type === 'click' && !isInside) this.#shut(!(event.composedPath()[0] as Element).closest?.(control))
  }

  #press(event: MouseEvent): void {
    const pressed = (event.target as Element).closest<HTMLElement>('a, button')
    if (!pressed || !this.#button) return
    if (pressed === this.#button) {
      if (event.detail > 1) return
      return this.#open ? this.#shut() : this.#show()
    }
    if (pressed.matches('.ubc-menu-close')) return this.#shut()
    if (!this.#list.contains(pressed)) return
    const asks = pressed.matches('button[data-asks]')
    if (asks || pressed.ariaDisabled === 'true') {
      event.preventDefault()
      event.stopPropagation()
      if (pressed.ariaDisabled !== 'true') this.#choose(pressed as HTMLButtonElement)
    } else this.#shut() // before the app hears it, so the app can move the focus
  }

  #key(event: KeyboardEvent): void {
    if (event.key === 'Enter' && event.repeat) return event.preventDefault() // a key that is held is one press
    if (!this.#open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const lines = [...this.#panel.querySelectorAll<HTMLElement>('li > :is(a, button), .ubc-menu-ask button')].filter((line) => line.checkVisibility())
    const at = lines.indexOf(this.#focused()!)
    const to = { ArrowDown: at + 1, ArrowUp: at < 0 ? -1 : at - 1, Home: 0, End: -1 }[event.key]
    if (to === undefined) return
    event.preventDefault()
    lines.at(to % lines.length)?.focus()
  }

  /** A dangerous action. The app can ask in its own dialog, or the element asks here. */
  #choose(line: HTMLButtonElement): void {
    const about = this.getAttribute('about') ?? ''
    /** What the person answers about. An app can use the same parts for another thing while the question shows. */
    const thing = () => JSON.stringify([this.getAttribute('about'), line.value, line.dataset.asks, line.getAttribute('formaction'), line.form?.getAttribute('action')])
    const before = thing()
    let isSent = false
    const go = () => {
      this.#shut()
      if (isSent || !line.form?.isConnected || thing() !== before) return
      isSent = true
      this.#sendIt(line, line.form)
    }
    if (!line.form) this.warn('has no form around it, so a yes sends nothing.')
    // A dialog of the app gives the focus back to what had it. The line is hidden then, and the button is not.
    if (this.#open) this.#button!.focus({ preventScroll: true })
    if (!this.send<MenuAsk>('ubc-menu-ask', { action: line.value, about, go })) return this.#shut()
    if (isSent) return
    this.#show()

    const { asks, note, yes, no } = line.dataset
    const words = [...line.childNodes].filter((part) => part.nodeName !== 'SMALL').map((part) => part.textContent).join('').trim()
    const [question, more, sure, keep] = [make('p', ''), make('p', ''), make('button', ''), make('button', '')]
    // Only one menu asks at a time, so one id is enough.
    question.id = 'ubc-menu-asks'
    question.textContent = asks || `${words}?`
    more.id = 'ubc-menu-note'
    more.textContent = note ?? ''
    more.hidden = !note
    sure.type = keep.type = 'button'
    sure.className = 'danger'
    sure.textContent = yes || words
    keep.className = 'quiet'
    keep.setAttribute('aria-describedby', note ? 'ubc-menu-asks ubc-menu-note' : 'ubc-menu-asks')
    sure.addEventListener('click', go)
    keep.addEventListener('click', () => this.#shut())
    this.#ask?.remove()
    this.#ask = make('div', 'ask', question, more, sure, keep)
    this.#list.hidden = true
    this.#panel.append(this.#ask)
    setWords(keep, [no ? this.#theirs(no) : 'Keep it'])
    this.#askedAt = performance.now()
    keep.focus({ preventScroll: true })
    this.#layout.changed()
  }

  /** The form of the app sends it, as after a press on the line. `asked=yes` is only in the data of this one sending. */
  #sendIt(line: HTMLButtonElement, form: HTMLFormElement): void {
    if (line.type !== 'submit') return this.warn('asks for a button that sends no form. Leave out its type.')
    const add = ({ formData }: FormDataEvent) => {
      // A script of the app can send another action of this form while it hears `submit`.
      if (!line.name || formData.getAll(line.name).includes(line.value)) formData.set('asked', 'yes')
    }
    form.addEventListener('formdata', add)
    try {
      form.requestSubmit(line)
    } finally {
      form.removeEventListener('formdata', add)
    }
  }
}
