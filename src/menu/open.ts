// What happens while the menu is open: it opens, hears the keys and the presses, and closes.
import type { Desk, Opening } from './desk.ts'
import { control, focusedAround, pressable } from './read.ts'

/** The menu that is open. A page has one at most, so all menus share this. */
let current: OpeningOfMenu | undefined

class OpeningOfMenu implements Opening {
  #menu: HTMLElement
  #desk: Pick<Desk, 'parts' | 'ask' | 'slips'>
  /** It ends what an open menu listens to. A closed menu has none, so 200 of them listen to nothing outside themselves. */
  #open: AbortController | undefined
  /** The parts around the menu when it opened. When its row goes, the focus goes to the nearest one that is still there. */
  #around: HTMLElement[] = []

  constructor(menu: HTMLElement, desk: Desk) {
    this.#menu = menu
    this.#desk = desk
  }

  get isOpen(): boolean {
    return !!this.#open
  }

  #isHere = () => this.#menu.contains(focusedAround(this.#menu))

  show(): void {
    const { parts } = this.#desk
    if (this.#open || !parts.button) return
    if (current) current.shut(false)
    current = this
    this.#open = new AbortController()
    const { signal } = this.#open
    parts.writeHead()
    this.#around = []
    for (let part = this.#menu.parentElement; part && part !== document.body; part = part.parentElement)
      this.#around.push(part)
    parts.button.ariaExpanded = 'true'
    parts.button.focus({ preventScroll: true }) // Safari gives a button no focus from a press, and then the keys do nothing
    parts.panel.hidden = false
    parts.layout.open()
    this.#listen(signal)
    this.#watch(signal)
  }

  /** What an open menu hears in the whole window, before the page does. */
  #listen(signal: AbortSignal): void {
    const options = { signal, capture: true }
    addEventListener('pointerdown', (event) => this.#desk.slips.onDown(event), options)
    for (const type of ['mousedown', 'click'] as const)
      addEventListener(type, (event) => this.#anywhere(event), options)
    addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || event.isComposing) return
        // Not for a dialog of the app around it.
        event.preventDefault()
        event.stopPropagation()
        this.shut()
      },
      options,
    )
    // Tab went on to the next thing, and a panel over the page could cover that. A press does not close it here: see #anywhere.
    addEventListener(
      'keyup',
      (event) => {
        if (event.key === 'Tab' && !this.#isHere() && this.#desk.parts.panel.matches(':popover-open')) this.shut()
      },
      options,
    )
  }

  /** The row of the menu can go behind a filter, or become a block. No event says so. */
  #watch(signal: AbortSignal): void {
    const { parts, slips } = this.#desk
    const blocks = this.#menu.closest('[data-ubc-stacked]')
    const look = () => {
      if (signal.aborted) return
      slips.look()
      if (parts.button!.checkVisibility() && this.#menu.closest('[data-ubc-stacked]') === blocks)
        requestAnimationFrame(look)
      else this.shut()
    }
    requestAnimationFrame(look)
  }

  shut(takeFocus = true): void {
    if (!this.#open) return
    const { parts, ask } = this.#desk
    this.#open.abort()
    this.#open = undefined
    current = undefined
    parts.button!.ariaExpanded = 'false'
    parts.layout.close()
    parts.panel.hidden = true
    ask.forget()
    if (takeFocus) this.#giveFocus()
  }

  /** The focus goes to the button, when nothing else has it. */
  #giveFocus(): void {
    const { parts } = this.#desk
    /** Nothing has the focus, or a part of this element that nobody sees any more. */
    const isLost = () =>
      document.activeElement === document.body || (this.#isHere() && !focusedAround(this.#menu)!.checkVisibility())
    if (isLost()) parts.button!.focus({ preventScroll: true })
    // The button can be out of the page now, or hidden. The app may be about to put it back, or to move the focus itself.
    queueMicrotask(() => {
      for (const part of [parts.button!, ...this.#around]) {
        if (!isLost()) return
        if (!part.isConnected || !part.checkVisibility()) continue
        if (part !== parts.button && !part.hasAttribute('tabindex')) {
          part.tabIndex = -1
          part.addEventListener('blur', () => part.removeAttribute('tabindex'), { once: true })
        }
        part.focus({ preventScroll: true })
      }
    })
  }

  /** Any press in the window while the menu is open. */
  #anywhere(event: MouseEvent): void {
    if (this.#desk.slips.stops(event)) return
    const path = event.composedPath()
    if (event.type !== 'click' || path.includes(this.#menu)) return
    const isControl = !!(path[0] as Element).closest?.(control)
    this.shut(!isControl)
    if (!isControl) this.#desk.parts.button!.focus({ preventScroll: true }) // ubc-app around it can have the focus from this press
  }

  onKey(event: KeyboardEvent): void {
    if (event.key === 'Enter' && event.repeat) return event.preventDefault() // a key that is held is one press
    if (!this.#open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const { panel } = this.#desk.parts
    const lines = [...panel.querySelectorAll<HTMLElement>(`li > :is(${pressable}), .ubc-menu-ask button`)].filter(
      (line) => line.checkVisibility(),
    )
    const at = lines.indexOf(focusedAround(this.#menu)!)
    const to = { ArrowDown: at + 1, ArrowUp: at < 0 ? -1 : at - 1, Home: 0, End: -1 }[event.key]
    if (to === undefined) return
    event.preventDefault()
    lines.at(to % lines.length)?.focus()
  }
}

/** Makes what opens and closes one ubc-menu. */
export const makeOpening = (menu: HTMLElement, desk: Desk): Opening => new OpeningOfMenu(menu, desk)
