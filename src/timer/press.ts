// Presses that were not meant for the button for more time.
// In the last minute the button can come under a finger that goes to a question. So for a moment, a press counts only where
// the button was. A keyboard and a screen reader have no such place: a click without a pointer, or on the button with the focus, always counts.

/** How long a press can be a mistake, in ms. */
const moment = 500

/** What the element needs to stop a press that was not meant. */
export type Presses = {
  /** After a drawing: the button was at `before`, and `now` is where it is. */
  compare(before: DOMRect, now: DOMRect): void
  /** Hears the presses in the timer, until the signal. */
  listen(signal: AbortSignal): void
}

/** Makes the watch over the presses in one timer. Only the element uses it, so it is not on the desk. */
export function makePresses(timer: HTMLElement): Presses {
  /** The button for more time went up or down: where it was, and when it went. */
  let wasAt: DOMRect
  let movedAt = -Infinity
  /** When a press began that was meant for what was here before the button came. */
  let strayAt = -Infinity

  function onDown({ clientY: y, target }: PointerEvent): void {
    const isStray =
      performance.now() - movedAt < moment &&
      (y < wasAt.top || y > wasAt.bottom) &&
      (target as Element).closest('[data-ubc-more]:not(:focus)')
    strayAt = isStray ? performance.now() : -Infinity
  }

  function onClick(event: MouseEvent): void {
    if (!event.detail || performance.now() - strayAt > moment) return
    strayAt = -Infinity
    event.preventDefault()
    event.stopImmediatePropagation()
  }

  return {
    compare(before, now) {
      if (!before.height || Math.abs(now.top - before.top) <= 8) return
      wasAt = before
      movedAt = performance.now()
    },
    listen(signal) {
      timer.addEventListener('pointerdown', onDown, { signal, capture: true })
      timer.addEventListener(
        'pointerup',
        () => {
          if (strayAt > 0) strayAt = performance.now()
        },
        { signal, capture: true },
      ) // a slow hand holds it longer
      timer.addEventListener(
        'pointercancel',
        () => {
          strayAt = -Infinity
        },
        { signal },
      ) // it became a scroll, so no click comes
      timer.addEventListener('click', onClick, { signal, capture: true })
    },
  }
}
