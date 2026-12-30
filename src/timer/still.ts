// Keeps the page under ubc-timer in its place while the timer changes, and what has the focus in sight.
import type { Desk, FocusBelow, Still } from './desk.ts'
import { extra } from './room.ts'

/** Makes what keeps the page under one timer still. */
export function makeStill(timer: HTMLElement, desk: Pick<Desk, 'parts'>): Still {
  const { strip, below, controls } = desk.parts

  /** Where the timer ends in the window, when the page scrolled past it. */
  function endAbove(): number | undefined {
    const { bottom } = below.getBoundingClientRect()
    return bottom < Math.max(0, strip.getBoundingClientRect().bottom) ? bottom : undefined
  }

  /** The part of the page with the focus, when it is not wholly under the strip, and how far below the strip it starts. */
  function focusBelow(): FocusBelow | undefined {
    const part = document.activeElement
    if (!part || part === document.body || timer.contains(part) || part.closest('dialog[open]')) return undefined
    const bottom = Math.max(0, strip.getBoundingClientRect().bottom)
    const box = part.getBoundingClientRect()
    return box.bottom > bottom ? { part, distance: box.top - bottom, stripBottom: bottom } : undefined
  }

  /** The page scrolls by as much as the strip came over the part with the focus, and by no more than the strip grew: the rest is
   * the person, who scrolls. The browser would do this only when the focus moves. In a tall field, the line that a person writes in
   * stays in sight too. */
  function uncover({ part, distance, stripBottom }: FocusBelow): void {
    if (part !== document.activeElement) return
    const [box, now] = [part.getBoundingClientRect(), strip.getBoundingClientRect()]
    if (box.right <= now.left || box.left >= now.right) return
    const hidden = Math.min(Math.min(distance, extra) - (box.top - now.bottom), now.bottom - stripBottom)
    if (hidden > 0) scrollBy({ top: -hidden, behavior: 'instant' })
  }

  return {
    read: (isChange, hasPlace) => ({
      y: scrollY,
      focus: isChange ? focusBelow() : undefined,
      // Before the first drawing the strip has no place yet, so its end says nothing. The page has the same height as before the script.
      end: isChange && hasPlace ? endAbove() : undefined,
      isInStrip: strip.classList.contains('stays') && strip.contains(controls),
    }),
    settle({ focus, end, isInStrip, y }, stays, isClock) {
      // A browser can move the page itself when something in it grows, and it does that after this frame.
      if (stays && focus) requestAnimationFrame(() => uncover(focus))
      // The page stays in its place. Safari does nothing for this. Chrome does, but with a clock it goes wrong: the parts change places, the
      // height stays the same, and Chrome scrolled the page to its top. Firefox does when the timer is in sight: it follows each measure above, and
      // did not always come back, so a button with the focus went under the strip.
      const moved = end === undefined ? y - scrollY : below.getBoundingClientRect().bottom - end
      if (moved && (isClock || end === undefined || !CSS.supports('overflow-anchor', 'auto')))
        scrollBy({ top: moved, behavior: 'instant' })
      // The buttons left the strip that stays, under a person who is on one. A person who scrolls does not cause this.
      if (isInStrip && !strip.contains(controls))
        timer.querySelector(':focus')?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    },
  }
}
