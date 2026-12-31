import { UbcElement, type Setting } from '../base.ts'
import { makeAsk } from '../menu/ask.ts'
import type { Desk, Host } from '../menu/desk.ts'
import { explainClosed, orderLists } from '../menu/lines.ts'
import { pageStyles } from '../menu/looks.ts'
import { makeOpening } from '../menu/open.ts'
import { makeParts } from '../menu/parts.ts'
import { near, pressable } from '../menu/read.ts'
import { makeSlips } from '../menu/slips.ts'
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

  /** The parts. src/menu/desk.ts says what each one owns. */
  #desk = this.#makeDesk()
  /** An app can write new lines, or a new `<details>`, at any time. */
  #changes = new MutationObserver(() => this.changed())

  constructor() {
    super()
    this.shadowRoot.append(document.createElement('slot'))
    // It hears a press before the scripts of the app do. So no script deletes something before the question.
    this.addEventListener('click', (event) => this.#press(event), true)
    this.addEventListener('keydown', (event) => this.#desk.opening.onKey(event))
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#changes.observe(this, { childList: true, subtree: true, attributeFilter: ['disabled'] })
  }

  disconnectedCallback(): void {
    this.#changes.disconnect()
    this.#desk.opening.shut()
  }

  protected render(): void {
    const { parts, ask } = this.#desk
    parts.refresh()
    if (!parts.button) return
    addSheet(this, pageStyles)
    parts.writeWords()
    explainClosed(parts.panel)
    if (parts.panel.querySelector('a[data-asks]'))
      this.warn('asks only for a button, and not for a link with data-asks.')
    orderLists(this, parts.panel, ask.isAsking)
    this.#changes.takeRecords() // these changes are ours
  }

  #press(event: MouseEvent): void {
    const { parts, opening, ask } = this.#desk
    const pressed = near<HTMLButtonElement>(this, event.target as Element, pressable)
    if (!pressed) return
    if (pressed === parts.button) {
      if (event.detail > 1) return
      return opening.isOpen ? opening.shut() : opening.show()
    }
    // Only the button that was pressed says if it asks. The app can have written it a moment ago, and nothing has read it yet.
    const asks = pressed.matches('[data-asks]:not(a)')
    if (asks || pressed.ariaDisabled === 'true') {
      event.preventDefault()
      event.stopPropagation()
      if (pressed.ariaDisabled !== 'true') ask.choose(pressed)
    } else if (parts.panel?.contains(pressed) && near(this, pressed, 'ul, ol, .ubc-menu-close')) opening.shut() // before the app hears it, so the app can move the focus
  }

  #makeDesk(): Desk {
    // Each part reads another part only when it works, and all of them are here by then.
    const desk = { host: this.#makeHost() } as Desk
    desk.parts = makeParts(this, desk)
    desk.opening = makeOpening(this, desk)
    desk.ask = makeAsk(this, desk)
    desk.slips = makeSlips(this)
    return desk
  }

  /** What the parts need of the element. The event of the element goes from here. */
  #makeHost(): Host {
    return {
      warn: (text) => this.warn(text),
      draw: () => this.render(),
      tellAsk: (detail) => this.send<MenuAsk>('ubc-menu-ask', detail),
    }
  }
}
