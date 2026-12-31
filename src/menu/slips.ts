// A second press never deletes. This part knows from when a press on yes counts, and stops the presses that are a slip.
import type { Slips } from './desk.ts'
import { near, pressable } from './read.ts'

/** A press on yes that begins this soon after the question shows can be the second press of a double press, in ms. A finger gives no other sign. */
const slip = 500
/** And this soon after a press that did not count, it can be the next one of the same hurry. */
const calm = 300

class SlipsOfMenu implements Slips {
  #menu: HTMLElement
  #yes: HTMLElement | undefined
  /** From this time on, a press on yes counts. Before the browser painted the question, it is never. */
  #waits = Infinity
  /** The start of the last press. A page that was busy hears a press late, but the time in the event is true. */
  #down: PointerEvent | undefined

  constructor(menu: HTMLElement) {
    this.#menu = menu
  }

  onDown(event: PointerEvent): void {
    if (event.isPrimary) this.#down = event // not a second finger
  }

  stops(event: MouseEvent): boolean {
    const isSlip = this.#isSlip(event)
    if (event.type === 'mousedown' && event.detail > 1) event.preventDefault() // it takes no focus away from the question
    if (isSlip) {
      // the question can be smaller than the list, so the second press of a double press can be on the page too
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    return isSlip
  }

  #isSlip(event: MouseEvent): boolean {
    const path = event.composedPath()
    const isInside = path.includes(this.#menu)
    // Quick presses can be right on a part of a layout that only scrolls. A layout can also say that a press is its own.
    let isSlip =
      event.detail > 1 &&
      !this.#down?.defaultPrevented &&
      (!isInside || !!near(this.#menu, path[0] as Element, pressable))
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
    return isSlip
  }

  guard(yes: HTMLElement): void {
    yes.dataset.waits = '' // it looks paler. It is not disabled, because a key or a switch counts at once
    this.#yes = yes
    this.#waits = Infinity
    // The second frame comes after the browser painted the first one.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (this.#yes === yes) this.#waits = performance.now() + slip
      }),
    )
  }

  look(): void {
    if (performance.now() >= this.#waits) this.#yes?.removeAttribute('data-waits')
  }

  forget(): void {
    this.#yes = undefined
  }
}

/** Makes what stops a second press for one ubc-menu. */
export const makeSlips = (menu: HTMLElement): Slips => new SlipsOfMenu(menu)
