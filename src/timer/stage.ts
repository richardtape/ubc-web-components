// The looks "clock" and "line" of ubc-timer on a stage: which layout they have, and what their styles must know.
import type { Desk, Stage } from './desk.ts'
import { controls } from './parts.ts'

/** Makes what one timer does on a stage. */
export function makeStage(timer: HTMLElement, desk: Pick<Desk, 'host' | 'parts'>): Stage {
  const { host, parts } = desk
  return {
    /** The stage gives the timer its place, so the styles do the rest.
     * The states `placed`, `tall`, `across`, `alone` and `half` are only for the styles, and not for a page: they can change. */
    choose(isOnStage) {
      const isPlaced = isOnStage && timer.slot === 'timer' && !host.isOn('sentence')
      // A tall part fills its place, so it shows how large the place is. `alone` waits until that is known: it has a padding, and Firefox can
      // keep the container sizes of a padding that was there for a moment.
      host.setStates({ placed: isPlaced, tall: isPlaced, across: false, half: false })
      if (!isPlaced) return host.setStates({ alone: false })
      // A clock beside a question is at most 64% of the window wide, and a line at most 50% high. With no question it is larger than both,
      // also with a line below it or a side. In a small window it is only as high as its words, and never alone.
      const isAlone =
        getComputedStyle(timer).containerType === 'size' &&
        timer.clientWidth > 0.7 * innerWidth &&
        timer.clientHeight > 0.55 * innerHeight
      const isTall = isAlone || host.isOn('clock') || host.isOn('large')
      host.setStates({ tall: isTall, across: !isTall, alone: isAlone, half: isTall && !isAlone && host.isOn('line') })
      // A width in em is the same at each size.
      if (isTall && host.isOn('up') && parts.words.offsetWidth)
        parts.strip.style.setProperty(
          '--_ubc-wide',
          String(parts.words.offsetWidth / parseFloat(getComputedStyle(parts.words).fontSize)),
        )
    },
    tellStyles(share) {
      const hasControl = timer.querySelector(controls) !== null
      parts.strip.classList.toggle('still', hasControl) // a button must not move away from a person who goes to it
      parts.strip.classList.toggle('far', !hasControl && share >= 0.5)
      for (const [name, value] of Object.entries({
        share,
        count: parts.figures.textContent.length,
        letters: parts.words.textContent.length,
      }))
        parts.strip.style.setProperty(`--_ubc-${name}`, String(value))
    },
  }
}
